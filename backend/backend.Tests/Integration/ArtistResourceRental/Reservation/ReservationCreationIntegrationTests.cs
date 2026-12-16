
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Data;
using backend.DTOs.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using backend.Tests.Integration.Reservations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration.ArtistResourceRental.Resource;

public class ResourceCreationIntegrationTests
    : IClassFixture<ReservationIntegrationFixture>
{
    private readonly ReservationIntegrationFixture _fixture;

    private const string BaseUrl = "/api/v1/resource";

    public ResourceCreationIntegrationTests(
        ReservationIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    private async Task<uint> CreateResourceAsync(
        ResourceType type)
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await client.PostAsJsonAsync(
            BaseUrl,
            new
            {
                resourceType = (int)type
            });

        Assert.Equal(
            HttpStatusCode.Created,
            response.StatusCode);

        var body = await response.Content
            .ReadFromJsonAsync<JsonElement>();

        return body.GetProperty("resourceId").GetUInt32();
    }

    private async Task<int> CountResourcesAsync()
    {
        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        return await context.Resources.CountAsync();
    }

    [Theory]
    [InlineData(ResourceType.Chair)]
    [InlineData(ResourceType.Bed)]
    public async Task Owner_CanCreateResource(
        ResourceType type)
    {
        var id = await CreateResourceAsync(type);

        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var resource = await context.Resources
            .AsNoTracking()
            .SingleOrDefaultAsync(r =>
                r.resourceId == new ResourceId(id));

        Assert.NotNull(resource);
        Assert.True(id > 0);
        Assert.Equal(type, resource.resourceType);

        Assert.Equal(
            ResourceAvailabilityStatus.Available,
            resource.availabilityStatus);
    }

    [Theory]
    [InlineData("Artist")]
    [InlineData("Client")]
    public async Task UnauthorizedRole_CannotCreateResource(
        string role)
    {
        var countBefore = await CountResourcesAsync();

        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var response = await client.PostAsJsonAsync(
            BaseUrl,
            new
            {
                resourceType = 0
            });

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);

        Assert.Equal(
            countBefore,
            await CountResourcesAsync());
    }

    [Fact]
    public async Task AnonymousUser_CannotCreateResource()
    {
        var countBefore = await CountResourcesAsync();

        using var client =
            _fixture.Factory.CreateRoleClient();

        var response = await client.PostAsJsonAsync(
            BaseUrl,
            new
            {
                resourceType = 0
            });

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);

        Assert.Equal(
            countBefore,
            await CountResourcesAsync());
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(2)]
    [InlineData(99)]
    public async Task Owner_InvalidResourceType_ReturnsBadRequest(
        int resourceType)
    {
        var countBefore = await CountResourcesAsync();

        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await client.PostAsJsonAsync(
            BaseUrl,
            new
            {
                resourceType
            });

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);

        Assert.Equal(
            countBefore,
            await CountResourcesAsync());
    }

    [Fact]
    public async Task Owner_MissingResourceType_ReturnsBadRequest()
    {
        var countBefore = await CountResourcesAsync();

        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await client.PostAsJsonAsync(
            BaseUrl,
            new { });

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);

        Assert.Equal(
            countBefore,
            await CountResourcesAsync());
    }

    [Fact]
    public async Task Owner_CanCreateMultipleResourcesOfSameType()
    {
        var firstId = await CreateResourceAsync(
            ResourceType.Chair);

        var secondId = await CreateResourceAsync(
            ResourceType.Chair);

        Assert.NotEqual(firstId, secondId);

        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var resources = await context.Resources
            .AsNoTracking()
            .Where(r =>
                r.resourceId == new ResourceId(firstId) ||
                r.resourceId == new ResourceId(secondId))
            .ToListAsync();

        Assert.Equal(2, resources.Count);

        Assert.All(resources, resource =>
        {
            Assert.Equal(
                ResourceType.Chair,
                resource.resourceType);

            Assert.Equal(
                ResourceAvailabilityStatus.Available,
                resource.availabilityStatus);
        });
    }

    [Fact]
    public async Task NewResource_DoesNotChangeExistingAvailability()
    {
        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var before = await context.Resources
            .AsNoTracking()
            .ToListAsync();

        var newId = await CreateResourceAsync(
            ResourceType.Bed);

        var after = await context.Resources
            .AsNoTracking()
            .ToListAsync();

        Assert.Equal(before.Count + 1, after.Count);

        foreach (var existing in before)
        {
            var current = Assert.Single(
                after,
                r => r.resourceId == existing.resourceId);

            Assert.Equal(
                existing.resourceType,
                current.resourceType);

            Assert.Equal(
                existing.availabilityStatus,
                current.availabilityStatus);
        }

        var created = Assert.Single(
            after,
            r => r.resourceId == new ResourceId(newId));

        Assert.Equal(
            ResourceAvailabilityStatus.Available,
            created.availabilityStatus);
    }

    [Theory]
    [InlineData("Owner")]
    [InlineData("Artist")]
    public async Task NewResource_AppearsInReservationSchedule(
        string role)
    {
        var id = await CreateResourceAsync(
            ResourceType.Chair);

        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var response = await client.GetAsync(
            "/api/v1/reservations/schedule" +
            "?start=2026-12-15T09:00:00Z" +
            "&end=2026-12-15T23:00:00Z");

        Assert.Equal(
            HttpStatusCode.OK,
            response.StatusCode);

        var schedule = await response.Content
            .ReadFromJsonAsync<List<ResourceScheduleDTO>>(
                new JsonSerializerOptions(
                    JsonSerializerDefaults.Web)
                {
                    Converters =
                    {
                        new System.Text.Json.Serialization
                            .JsonStringEnumConverter()
                    }
                });

        Assert.NotNull(schedule);

        var resource = Assert.Single(
            schedule,
            r => r.ResourceId == id);

        Assert.Equal(
            ResourceType.Chair,
            resource.ResourceType);

        Assert.Equal(
            ResourceAvailabilityStatus.Available,
            resource.AvailabilityStatus);

        Assert.Empty(resource.Occupancies);
    }

    [Fact]
    public async Task NewResource_CanBeMarkedUnavailableIndependently()
    {
        var firstId = await CreateResourceAsync(
            ResourceType.Bed);

        var secondId = await CreateResourceAsync(
            ResourceType.Bed);

        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await client.PatchAsJsonAsync(
            $"{BaseUrl}/{firstId}/availability",
            new
            {
                availabilityStatus = 1
            });

        Assert.Equal(
            HttpStatusCode.NoContent,
            response.StatusCode);

        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var first = await context.Resources
            .AsNoTracking()
            .SingleAsync(r =>
                r.resourceId == new ResourceId(firstId));

        var second = await context.Resources
            .AsNoTracking()
            .SingleAsync(r =>
                r.resourceId == new ResourceId(secondId));

        Assert.Equal(
            ResourceAvailabilityStatus.Unavailable,
            first.availabilityStatus);

        Assert.Equal(
            ResourceAvailabilityStatus.Available,
            second.availabilityStatus);
    }

    [Fact]
    public async Task NewResources_CanBeReservedAtSameTime()
    {
        var firstId = await CreateResourceAsync(
            ResourceType.Chair);

        var secondId = await CreateResourceAsync(
            ResourceType.Chair);

        uint artistId;
        uint otherArtistId;

        using (var scope =
            _fixture.Factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider
                .GetRequiredService<SalonKDbContext>();

            var artists = await context.Artists
                .AsNoTracking()
                .ToListAsync();

            artistId = artists.Single(a =>
                a.AuthUserId == "test-artist")
                .ArtistId.Value;

            otherArtistId = artists.Single(a =>
                a.AuthUserId == "test-other-artist")
                .ArtistId.Value;
        }

        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var start = new DateTimeOffset(
            DateTime.UtcNow.Date.AddDays(7).AddHours(14),
            TimeSpan.Zero);

        var request = new
        {
            startTime = start,
            durationMinutes = 60,
            resourceType = 0
        };

        var responses = new List<JsonElement>();
        var reservationIds = new List<uint>();

        try
        {
            var firstResponse = await client.PostAsJsonAsync(
                $"/api/v1/reservations/{artistId}",
                request);

            Assert.True(
                firstResponse.IsSuccessStatusCode,
                await firstResponse.Content.ReadAsStringAsync());

            var first = await firstResponse.Content
                .ReadFromJsonAsync<JsonElement>();

            responses.Add(first);

            reservationIds.Add(
                first.GetProperty("reservationId").GetUInt32());

            using (var scope =
                _fixture.Factory.Services.CreateScope())
            {
                var context = scope.ServiceProvider
                    .GetRequiredService<SalonKDbContext>();

                var availableChairs = await context.Resources
                    .AsNoTracking()
                    .CountAsync(r =>
                        r.resourceType == ResourceType.Chair &&
                        r.availabilityStatus ==
                            ResourceAvailabilityStatus.Available);

                for (var index = 1;
                    index < availableChairs;
                    index++)
                {
                    var response = await client.PostAsJsonAsync(
                        $"/api/v1/reservations/{otherArtistId}",
                        request);

                    Assert.True(
                        response.IsSuccessStatusCode,
                        await response.Content.ReadAsStringAsync());

                    var body = await response.Content
                        .ReadFromJsonAsync<JsonElement>();

                    responses.Add(body);

                    reservationIds.Add(
                        body.GetProperty("reservationId")
                            .GetUInt32());
                }
            }

            var reservedResourceIds = responses
                .Select(r =>
                    r.GetProperty("resourceId").GetUInt32())
                .ToList();

            Assert.Contains(firstId, reservedResourceIds);
            Assert.Contains(secondId, reservedResourceIds);

            Assert.Equal(
                reservedResourceIds.Count,
                reservedResourceIds.Distinct().Count());
        }
        finally
        {
            using var scope =
                _fixture.Factory.Services.CreateScope();

            var context = scope.ServiceProvider
                .GetRequiredService<SalonKDbContext>();

            var reservations = await context.Reservations
                .ToListAsync();

            context.Reservations.RemoveRange(
                reservations.Where(r =>
                    reservationIds.Contains(
                        r.reservationId.Value)));

            await context.SaveChangesAsync();
        }
    }
}
