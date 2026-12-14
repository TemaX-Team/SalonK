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
using ReservationModel = backend.Models.ArtistResourceRental.Reservation.Reservation;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;

namespace backend.Tests.Integration.ArtistResourceRental.Reservation;



public class ReservationCreationIntegrationTests
    : IClassFixture<ReservationIntegrationFixture>
{
    private static readonly string[] ExpectedConflictCodes =
    {
        "NO_AVAILABLE_RESOURCES",
        "RESERVATION_CONFLICT"
    };
    private readonly ReservationIntegrationFixture _fixture;

    private const string BaseUrl = "/api/v1/reservations";

    public ReservationCreationIntegrationTests(
        ReservationIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    private static DateTimeOffset FutureStart()
    {
        return new DateTimeOffset(
            DateTime.UtcNow.Date.AddDays(7).AddHours(15),
            TimeSpan.Zero);
    }

    private static CreateReservationRequestDTO CreateRequest(
        ResourceType type,
        DateTimeOffset start,
        int duration = 60)
    {
        return new CreateReservationRequestDTO
        {
            StartTime = start,
            DurationMinutes = duration,
            ResourceType = type
        };
    }

    private async Task<uint> GetArtistId(
        string authUserId = "test-artist")
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var artist = await context.Artists.SingleAsync(
            artist => artist.AuthUserId == authUserId);

        return artist.ArtistId.Value;
    }

    private async Task DeleteReservationsAt(
        DateTimeOffset start)
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        await context.Reservations
            .Where(reservation =>
                reservation.reservationDateTime == start)
            .ExecuteDeleteAsync();
    }

    private static async Task<string?> ReadErrorCode(
        HttpResponseMessage response)
    {
        var body = await response.Content
            .ReadFromJsonAsync<JsonElement>();

        return body.GetProperty("code").GetString();
    }

    [Theory]
    [InlineData(ResourceType.Chair)]
    [InlineData(ResourceType.Bed)]
    public async Task Artist_CanCreateReservation(
        ResourceType resourceType)
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var start = FutureStart();

        try
        {
            var response = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(resourceType, start));

            Assert.Equal(
                HttpStatusCode.Created,
                response.StatusCode);

            var result = await response.Content
                .ReadFromJsonAsync<ReservationResponseDTO>();

            Assert.NotNull(result);
            Assert.True(result.ReservationId > 0);
            Assert.Equal(resourceType, result.ResourceType);
            Assert.Equal(start, result.StartTime);
            Assert.Equal(start.AddHours(1), result.EndTime);
            Assert.Equal(ReservationStatus.Active, result.Status);

            Assert.Equal(
                "RESERVATION_CREATED",
                result.Message);

            var expectedResourceId =
                resourceType == ResourceType.Chair
                    ? _fixture.ChairId
                    : _fixture.BedId;

            Assert.Equal(
                expectedResourceId,
                result.ResourceId);

            using var scope =
                _fixture.Factory.Services.CreateScope();

            var context = scope.ServiceProvider
                .GetRequiredService<SalonKDbContext>();

            var saved = await context.Reservations
                .AsNoTracking()
                .SingleAsync(reservation =>
                    reservation.reservationId ==
                    new ReservationId(result.ReservationId));

            Assert.Equal(artistId, saved.artistId.Value);
            Assert.Equal(expectedResourceId, saved.resourceId.Value);
            Assert.Equal(start, saved.reservationDateTime);
            Assert.Equal(start.AddHours(1), saved.endDateTime);
            Assert.Equal(ReservationStatus.Active, saved.status);
        }
        finally
        {
            await DeleteReservationsAt(start);
        }
    }

    [Fact]
    public async Task Owner_CanCreateReservationForAnotherArtist()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var artistId = await GetArtistId("test-other-artist");
        var start = FutureStart();

        try
        {
            var response = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(ResourceType.Chair, start));

            Assert.Equal(
                HttpStatusCode.Created,
                response.StatusCode);

            var result = await response.Content
                .ReadFromJsonAsync<ReservationResponseDTO>();

            Assert.NotNull(result);

            using var scope =
                _fixture.Factory.Services.CreateScope();

            var context = scope.ServiceProvider
                .GetRequiredService<SalonKDbContext>();

            var saved = await context.Reservations
                .AsNoTracking()
                .SingleAsync(reservation =>
                    reservation.reservationId ==
                    new ReservationId(result.ReservationId));

            Assert.Equal(artistId, saved.artistId.Value);
            Assert.Equal(start, saved.reservationDateTime);
        }
        finally
        {
            await DeleteReservationsAt(start);
        }
    }

    [Theory]
    [InlineData(15)]
    [InlineData(30)]
    [InlineData(90)]
    [InlineData(120)]
    public async Task CreateReservation_ValidDuration_CalculatesEndTime(
        int duration)
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var start = FutureStart();

        try
        {
            var response = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(
                    ResourceType.Chair,
                    start,
                    duration));

            Assert.Equal(
                HttpStatusCode.Created,
                response.StatusCode);

            var result = await response.Content
                .ReadFromJsonAsync<ReservationResponseDTO>();

            Assert.NotNull(result);

            Assert.Equal(
                start.AddMinutes(duration),
                result.EndTime);
        }
        finally
        {
            await DeleteReservationsAt(start);
        }
    }

    [Fact]
    public async Task CreateReservation_OccupiedResource_ReturnsConflict()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var start = FutureStart();

        try
        {
            var request = CreateRequest(
                ResourceType.Chair, start);

            var firstResponse = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}", request);

            Assert.Equal(
                HttpStatusCode.Created,
                firstResponse.StatusCode);

            var secondResponse = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}", request);

            Assert.Equal(
                HttpStatusCode.Conflict,
                secondResponse.StatusCode);

            Assert.Equal(
                "NO_AVAILABLE_RESOURCES",
                await ReadErrorCode(secondResponse));

            using var scope =
                _fixture.Factory.Services.CreateScope();

            var context = scope.ServiceProvider
                .GetRequiredService<SalonKDbContext>();

            var count = await context.Reservations
                .CountAsync(reservation =>
                    reservation.reservationDateTime == start);

            Assert.Equal(1, count);
        }
        finally
        {
            await DeleteReservationsAt(start);
        }
    }

    [Fact]
    public async Task CreateReservation_AdjacentReservations_AreAllowed()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var start = FutureStart();
        var nextStart = start.AddHours(1);

        try
        {
            var firstResponse = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(ResourceType.Chair, start));

            var secondResponse = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(ResourceType.Chair, nextStart));

            Assert.Equal(
                HttpStatusCode.Created,
                firstResponse.StatusCode);

            Assert.Equal(
                HttpStatusCode.Created,
                secondResponse.StatusCode);
        }
        finally
        {
            await DeleteReservationsAt(start);
            await DeleteReservationsAt(nextStart);
        }
    }

    [Fact]
    public async Task CreateReservation_DifferentResourceTypes_CanOverlap()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var start = FutureStart();

        try
        {
            var chairResponse = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(ResourceType.Chair, start));

            var bedResponse = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(ResourceType.Bed, start));

            Assert.Equal(
                HttpStatusCode.Created,
                chairResponse.StatusCode);

            Assert.Equal(
                HttpStatusCode.Created,
                bedResponse.StatusCode);

            var chair = await chairResponse.Content
                .ReadFromJsonAsync<ReservationResponseDTO>();

            var bed = await bedResponse.Content
                .ReadFromJsonAsync<ReservationResponseDTO>();

            Assert.NotNull(chair);
            Assert.NotNull(bed);

            Assert.NotEqual(
                chair.ResourceId,
                bed.ResourceId);
        }
        finally
        {
            await DeleteReservationsAt(start);
        }
    }

    [Fact]
    public async Task CreateReservation_UnavailableResource_ReturnsConflict()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var start = FutureStart();

        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var chair = await context.Resources.SingleAsync(
            resource => resource.resourceId ==
                new ResourceId(_fixture.ChairId));

        var originalStatus = chair.availabilityStatus;

        chair.availabilityStatus =
            ResourceAvailabilityStatus.Unavailable;

        await context.SaveChangesAsync();

        try
        {
            var response = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(ResourceType.Chair, start));

            Assert.Equal(
                HttpStatusCode.Conflict,
                response.StatusCode);

            Assert.Equal(
                "NO_AVAILABLE_RESOURCES",
                await ReadErrorCode(response));
        }
        finally
        {
            chair.availabilityStatus = originalStatus;
            await context.SaveChangesAsync();

            await DeleteReservationsAt(start);
        }
    }

    [Fact]
    public async Task CreateReservation_AlternativeResource_IsSelected()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var start = FutureStart();

        using var scope = _fixture.Factory.Services.CreateScope();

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

        var occupiedReservation = new ReservationModel(
            new backend.Models.ArtistResourceRental.Artist
                .ArtistId(artistId),
            new ResourceId(_fixture.ChairId),
            start,
            start.AddHours(1));

        context.Reservations.Add(occupiedReservation);
        await context.SaveChangesAsync();

        try
        {
            var response = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(ResourceType.Chair, start));

            Assert.Equal(
                HttpStatusCode.Created,
                response.StatusCode);

            var result = await response.Content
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
        }
    }

    [Fact]
    public async Task Artist_CannotCreateReservationForAnotherArtist()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var otherArtistId = await GetArtistId("test-other-artist");
        var start = FutureStart();

        try
        {
            var response = await client.PostAsJsonAsync(
                $"{BaseUrl}/{otherArtistId}",
                CreateRequest(ResourceType.Chair, start));

            Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);

            Assert.Equal(
                "ARTIST_ACCESS_DENIED",
                await ReadErrorCode(response));
        }
        finally
        {
            await DeleteReservationsAt(start);
        }
    }

    [Fact]
    public async Task Client_CannotCreateReservation()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Client");

        var artistId = await GetArtistId();
        var start = FutureStart();

        try
        {
            var response = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(ResourceType.Chair, start));

            Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        }
        finally
        {
            await DeleteReservationsAt(start);
        }
    }

    [Fact]
    public async Task AnonymousUser_CannotCreateReservation()
    {
        using var client =
            _fixture.Factory.CreateRoleClient();

        var artistId = await GetArtistId();
        var start = FutureStart();

        try
        {
            var response = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(ResourceType.Chair, start));

            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }
        finally
        {
            await DeleteReservationsAt(start);
        }
    }

    [Theory]
    [InlineData("Owner")]
    [InlineData("Artist")]
    public async Task CreateReservation_UnknownArtist_Returns404(
        string role)
    {
        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var start = FutureStart();

        try
        {
            var response = await client.PostAsJsonAsync(
                $"{BaseUrl}/{uint.MaxValue}",
                CreateRequest(ResourceType.Chair, start));

            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);

            Assert.Equal(
                "ARTIST_NOT_FOUND",
                await ReadErrorCode(response));
        }
        finally
        {
            await DeleteReservationsAt(start);
        }
    }

    [Theory]
    [InlineData("Artist")]
    [InlineData("Owner")]
    public async Task CreateReservation_UnauthorizedArtist_Returns403(
        string role)
    {
        using var client =
            _fixture.Factory.CreateRoleClient(role);

        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var artist = await context.Artists.SingleAsync(
            artist => artist.AuthUserId == "test-artist");

        var originalAuthorization = artist.IsAuthorized;
        var start = FutureStart();

        artist.IsAuthorized = false;

        await context.SaveChangesAsync();

        try
        {
            var response = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artist.ArtistId.Value}",
                CreateRequest(ResourceType.Chair, start));

            Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);

            Assert.Equal(
                "ARTIST_NOT_AUTHORIZED",
                await ReadErrorCode(response));
        }
        finally
        {
            artist.IsAuthorized = originalAuthorization;

            await context.SaveChangesAsync();
            await DeleteReservationsAt(start);
        }
    }

    [Theory]
    [InlineData(ResourceType.Chair)]
    [InlineData(ResourceType.Bed)]
    public async Task CreateReservation_AppointmentOccupiesResource_ReturnsConflict(
    ResourceType resourceType)
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var start = FutureStart();

        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var appointment = await context.Appointments.SingleAsync(
            appointment => appointment.AppointmentId ==
                new backend.Models.AppointmentBooking.Appointments
                    .AppointmentId(_fixture.BothAppointmentId));

        var originalStart = appointment.AppointmentStartTime;

        appointment.AppointmentStartTime = start;

        await context.SaveChangesAsync();

        try
        {
            var response = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(resourceType, start));

            Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);

            Assert.Equal(
                "NO_AVAILABLE_RESOURCES",
                await ReadErrorCode(response));
        }
        finally
        {
            appointment.AppointmentStartTime = originalStart;

            await context.SaveChangesAsync();
            await DeleteReservationsAt(start);
        }
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task CreateReservation_InactiveAppointment_DoesNotBlockResource(
        bool cancelled)
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var start = FutureStart();

        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var appointmentId = cancelled
            ? _fixture.CancelledAppointmentId
            : _fixture.NoShowAppointmentId;

        var appointment = await context.Appointments.SingleAsync(
            appointment => appointment.AppointmentId ==
                new backend.Models.AppointmentBooking.Appointments
                    .AppointmentId(appointmentId));

        var originalStart = appointment.AppointmentStartTime;

        appointment.AppointmentStartTime = start;

        await context.SaveChangesAsync();

        try
        {
            var response = await client.PostAsJsonAsync(
                $"{BaseUrl}/{artistId}",
                CreateRequest(ResourceType.Chair, start));

            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        }
        finally
        {
            appointment.AppointmentStartTime = originalStart;

            await context.SaveChangesAsync();
            await DeleteReservationsAt(start);
        }
    }

    [Fact]
    public async Task CreateReservation_ConcurrentRequests_PreventsDoubleBooking()
    {
        using var firstClient =
            _fixture.Factory.CreateRoleClient("Artist");

        using var secondClient =
            _fixture.Factory.CreateRoleClient("Owner");

        var firstArtistId = await GetArtistId();
        var secondArtistId = await GetArtistId("test-other-artist");

        var start = FutureStart();

        try
        {
            var responses = await Task.WhenAll(
                firstClient.PostAsJsonAsync(
                    $"{BaseUrl}/{firstArtistId}",
                    CreateRequest(ResourceType.Chair, start)),

                secondClient.PostAsJsonAsync(
                    $"{BaseUrl}/{secondArtistId}",
                    CreateRequest(ResourceType.Chair, start))
            );

            Assert.Single(responses, response =>
                response.StatusCode == HttpStatusCode.Created);

            var conflict = Assert.Single(responses, response =>
                response.StatusCode == HttpStatusCode.Conflict);

            var code = await ReadErrorCode(conflict);

            Assert.Contains(code, ExpectedConflictCodes);

            using var scope =
                _fixture.Factory.Services.CreateScope();

            var context = scope.ServiceProvider
                .GetRequiredService<SalonKDbContext>();

            var reservations = await context.Reservations
                .AsNoTracking()
                .Where(reservation =>
                    reservation.reservationDateTime == start &&
                    reservation.resourceId ==
                        new ResourceId(_fixture.ChairId))
                .ToListAsync();

            Assert.Single(reservations);
        }
        finally
        {
            await DeleteReservationsAt(start);
        }
    }
}