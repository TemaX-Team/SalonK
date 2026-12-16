using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Data;
using backend.DTOs.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using backend.Tests.Integration.Reservations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;

namespace backend.Tests.Integration.ArtistResourceRental.Resource;

public class ResourceAvailabilityIntegrationTests
    : IClassFixture<ReservationIntegrationFixture>
{
    private readonly ReservationIntegrationFixture _fixture;

    private const string BaseUrl = "/api/v1/resource";

    public ResourceAvailabilityIntegrationTests(
        ReservationIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    private static Task<HttpResponseMessage> UpdateAvailability(
        HttpClient client,
        uint resourceId,
        ResourceAvailabilityStatus status)
    {
        return client.PatchAsJsonAsync(
            $"{BaseUrl}/{resourceId}/availability",
            new
            {
                availabilityStatus = (int)status
            });
    }

    private async Task<ResourceAvailabilityStatus> GetStatus(
        uint resourceId)
    {
        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var resource = await context.Resources
            .AsNoTracking()
            .SingleAsync(r =>
                r.resourceId == new ResourceId(resourceId));

        return resource.availabilityStatus;
    }

    private async Task SetStatus(
        uint resourceId,
        ResourceAvailabilityStatus status)
    {
        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var resource = await context.Resources.SingleAsync(
            r => r.resourceId == new ResourceId(resourceId));

        resource.availabilityStatus = status;

        await context.SaveChangesAsync();
    }

    private async Task<uint> GetArtistId()
    {
        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var artist = await context.Artists.SingleAsync(
            a => a.AuthUserId == "test-artist");

        return artist.ArtistId.Value;
    }

    private static DateTimeOffset FutureStart()
    {
        return new DateTimeOffset(
            DateTime.UtcNow.Date.AddDays(14).AddHours(15),
            TimeSpan.Zero);
    }

    private async Task DeleteReservationsAt(
        DateTimeOffset start)
    {
        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        await context.Reservations
            .Where(r => r.reservationDateTime == start)
            .ExecuteDeleteAsync();
    }

    [Theory]
    [InlineData(
        ResourceAvailabilityStatus.Available,
        ResourceAvailabilityStatus.Unavailable)]
    [InlineData(
        ResourceAvailabilityStatus.Unavailable,
        ResourceAvailabilityStatus.Available)]
    public async Task Owner_CanChangeResourceAvailability(
        ResourceAvailabilityStatus initialStatus,
        ResourceAvailabilityStatus newStatus)
    {
        using var owner =
            _fixture.Factory.CreateRoleClient("Owner");

        var resourceId = _fixture.ChairId;
        var original = await GetStatus(resourceId);

        try
        {
            await SetStatus(resourceId, initialStatus);

            using var response = await UpdateAvailability(
                owner, resourceId, newStatus);

            Assert.Equal(
                HttpStatusCode.NoContent,
                response.StatusCode);

            Assert.Equal(
                newStatus,
                await GetStatus(resourceId));
        }
        finally
        {
            await SetStatus(resourceId, original);
        }
    }

    [Theory]
    [InlineData("Artist")]
    [InlineData("Client")]
    public async Task NonOwner_CannotChangeAvailability(
        string role)
    {
        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var original = await GetStatus(_fixture.ChairId);

        var requestedStatus =
            original == ResourceAvailabilityStatus.Available
                ? ResourceAvailabilityStatus.Unavailable
                : ResourceAvailabilityStatus.Available;

        try
        {
            using var response = await UpdateAvailability(
                client,
                _fixture.ChairId,
                requestedStatus);

            Assert.Equal(
                HttpStatusCode.Forbidden,
                response.StatusCode);

            Assert.Equal(
                original,
                await GetStatus(_fixture.ChairId));
        }
        finally
        {
            await SetStatus(_fixture.ChairId, original);
        }
    }

    [Fact]
    public async Task AnonymousUser_CannotChangeAvailability()
    {
        using var client =
            _fixture.Factory.CreateRoleClient();

        var original = await GetStatus(_fixture.ChairId);

        var requestedStatus =
            original == ResourceAvailabilityStatus.Available
                ? ResourceAvailabilityStatus.Unavailable
                : ResourceAvailabilityStatus.Available;

        try
        {
            using var response = await UpdateAvailability(
                client,
                _fixture.ChairId,
                requestedStatus);

            Assert.Equal(
                HttpStatusCode.Unauthorized,
                response.StatusCode);

            Assert.Equal(
                original,
                await GetStatus(_fixture.ChairId));
        }
        finally
        {
            await SetStatus(_fixture.ChairId, original);
        }
    }

    [Fact]
    public async Task Owner_UnknownResource_Returns404()
    {
        using var owner =
            _fixture.Factory.CreateRoleClient("Owner");

        using var response = await UpdateAvailability(
            owner,
            999999u,
            ResourceAvailabilityStatus.Unavailable);

        Assert.Equal(
            HttpStatusCode.NotFound,
            response.StatusCode);

        var body = await response.Content
            .ReadFromJsonAsync<JsonElement>();

        Assert.Equal(
            "RESOURCE_NOT_FOUND",
            body.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Owner_InvalidAvailability_Returns400()
    {
        using var owner =
            _fixture.Factory.CreateRoleClient("Owner");

        var original = await GetStatus(_fixture.ChairId);

        try
        {
            using var response = await owner.PatchAsJsonAsync(
                $"{BaseUrl}/{_fixture.ChairId}/availability",
                new { availabilityStatus = 99 });

            Assert.Equal(
                HttpStatusCode.BadRequest,
                response.StatusCode);

            Assert.Equal(
                original,
                await GetStatus(_fixture.ChairId));
        }
        finally
        {
            await SetStatus(_fixture.ChairId, original);
        }
    }

    [Fact]
    public async Task Owner_MissingAvailability_Returns400()
    {
        using var owner =
            _fixture.Factory.CreateRoleClient("Owner");

        var original = await GetStatus(_fixture.ChairId);

        try
        {
            using var response = await owner.PatchAsJsonAsync(
                $"{BaseUrl}/{_fixture.ChairId}/availability",
                new Dictionary<string, object>());

            Assert.Equal(
                HttpStatusCode.BadRequest,
                response.StatusCode);

            Assert.Equal(
                original,
                await GetStatus(_fixture.ChairId));
        }
        finally
        {
            await SetStatus(_fixture.ChairId, original);
        }
    }

    [Fact]
    public async Task DisabledResource_CannotBeReserved_UntilReenabled()
    {
        using var owner =
            _fixture.Factory.CreateRoleClient("Owner");

        using var artist =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var start = FutureStart();

        var original = await GetStatus(_fixture.ChairId);

        var request = new CreateReservationRequestDTO
        {
            StartTime = start,
            DurationMinutes = 60,
            ResourceType = ResourceType.Chair
        };

        try
        {
            using var disableResponse =
                await UpdateAvailability(
                    owner,
                    _fixture.ChairId,
                    ResourceAvailabilityStatus.Unavailable);

            Assert.Equal(
                HttpStatusCode.NoContent,
                disableResponse.StatusCode);

            using var rejectedReservation =
                await artist.PostAsJsonAsync(
                    $"/api/v1/reservations/{artistId}",
                    request);

            Assert.Equal(
                HttpStatusCode.Conflict,
                rejectedReservation.StatusCode);

            var error = await rejectedReservation.Content
                .ReadFromJsonAsync<JsonElement>();

            Assert.Equal(
                "NO_AVAILABLE_RESOURCES",
                error.GetProperty("code").GetString());

            using var enableResponse =
                await UpdateAvailability(
                    owner,
                    _fixture.ChairId,
                    ResourceAvailabilityStatus.Available);

            Assert.Equal(
                HttpStatusCode.NoContent,
                enableResponse.StatusCode);

            using var acceptedReservation =
                await artist.PostAsJsonAsync(
                    $"/api/v1/reservations/{artistId}",
                    request);

            Assert.Equal(
                HttpStatusCode.Created,
                acceptedReservation.StatusCode);

            var result = await acceptedReservation.Content
                .ReadFromJsonAsync<ReservationResponseDTO>();

            Assert.NotNull(result);

            Assert.Equal(
                _fixture.ChairId,
                result.ResourceId);
        }
        finally
        {
            await DeleteReservationsAt(start);
            await SetStatus(_fixture.ChairId, original);
        }
    }

    [Fact]
    public async Task DisabledChair_DoesNotPreventOtherChairReservations()
    {
        using var owner =
            _fixture.Factory.CreateRoleClient("Owner");

        using var artist =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var start = FutureStart();

        var originalChairStatus =
            await GetStatus(_fixture.ChairId);

        var originalBedStatus =
            await GetStatus(_fixture.BedId);

        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var alternative = new ResourceModel
        {
            resourceType = ResourceType.Chair,
            availabilityStatus =
                ResourceAvailabilityStatus.Available
        };

        context.Resources.Add(alternative);

        await context.SaveChangesAsync();

        try
        {
            using var response = await UpdateAvailability(
                owner,
                _fixture.ChairId,
                ResourceAvailabilityStatus.Unavailable);

            Assert.Equal(
                HttpStatusCode.NoContent,
                response.StatusCode);

            Assert.Equal(
                ResourceAvailabilityStatus.Available,
                await GetStatus(alternative.resourceId.Value));

            Assert.Equal(
                originalBedStatus,
                await GetStatus(_fixture.BedId));

            using var reservation =
                await artist.PostAsJsonAsync(
                    $"/api/v1/reservations/{artistId}",
                    new CreateReservationRequestDTO
                    {
                        StartTime = start,
                        DurationMinutes = 60,
                        ResourceType = ResourceType.Chair
                    });

            Assert.Equal(
                HttpStatusCode.Created,
                reservation.StatusCode);

            var result = await reservation.Content
                .ReadFromJsonAsync<ReservationResponseDTO>();

            Assert.NotNull(result);

            Assert.Equal(
                alternative.resourceId.Value,
                result.ResourceId);
        }
        finally
        {
            await DeleteReservationsAt(start);

            context.ChangeTracker.Clear();

            context.Resources.Remove(alternative);
            await context.SaveChangesAsync();

            await SetStatus(
                _fixture.ChairId,
                originalChairStatus);
        }
    }

    [Fact]
    public async Task Schedule_ReturnsUpdatedAvailability()
    {
        using var owner =
            _fixture.Factory.CreateRoleClient("Owner");

        using var artist =
            _fixture.Factory.CreateRoleClient("Artist");

        var original = await GetStatus(_fixture.ChairId);

        try
        {
            using var response = await UpdateAvailability(
                owner,
                _fixture.ChairId,
                ResourceAvailabilityStatus.Unavailable);

            Assert.Equal(
                HttpStatusCode.NoContent,
                response.StatusCode);

            using var scheduleResponse = await artist.GetAsync(
                "/api/v1/reservations/schedule" +
                "?start=2026-12-15T00:00:00Z" +
                "&end=2026-12-16T00:00:00Z");

            Assert.Equal(
                HttpStatusCode.OK,
                scheduleResponse.StatusCode);

            var resources = await scheduleResponse.Content
                .ReadFromJsonAsync<List<ResourceScheduleDTO>>();

            Assert.NotNull(resources);

            var chair = Assert.Single(
                resources.Where(r =>
                    r.ResourceId == _fixture.ChairId));

            Assert.Equal(
                ResourceAvailabilityStatus.Unavailable,
                chair.AvailabilityStatus);

            Assert.Contains(
                chair.Occupancies,
                occupancy =>
                    occupancy.Source == "Reservation" &&
                    occupancy.ReferenceId ==
                        _fixture.ChairReservationId);
        }
        finally
        {
            await SetStatus(_fixture.ChairId, original);
        }
    }

    [Fact]
    public async Task DisablingResource_PreservesExistingReservation()
    {
        using var owner =
            _fixture.Factory.CreateRoleClient("Owner");

        var original = await GetStatus(_fixture.ChairId);

        try
        {
            using var response = await UpdateAvailability(
                owner,
                _fixture.ChairId,
                ResourceAvailabilityStatus.Unavailable);

            Assert.Equal(
                HttpStatusCode.NoContent,
                response.StatusCode);

            using var scope =
                _fixture.Factory.Services.CreateScope();

            var context = scope.ServiceProvider
                .GetRequiredService<SalonKDbContext>();

            var reservation = await context.Reservations
                .AsNoTracking()
                .SingleAsync(r =>
                    r.reservationId ==
                        new ReservationId(
                            _fixture.ChairReservationId));

            Assert.Equal(
                ReservationStatus.Active,
                reservation.status);

            Assert.Equal(
                _fixture.ChairId,
                reservation.resourceId.Value);
        }
        finally
        {
            await SetStatus(_fixture.ChairId, original);
        }
    }
}