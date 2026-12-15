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

namespace backend.Tests.Integration.ArtistResourceRental.Reservation;

public class ReservationNoteIntegrationTests
    : IClassFixture<ReservationIntegrationFixture>
{
    private readonly ReservationIntegrationFixture _fixture;

    private const string BaseUrl = "/api/v1/reservations";

    public ReservationNoteIntegrationTests(
        ReservationIntegrationFixture fixture)
    {
        _fixture = fixture;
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

    private static AddReservationNoteRequestDTO CreateRequest(
        string? note)
    {
        return new AddReservationNoteRequestDTO
        {
            Note = note
        };
    }

    private static async Task<string?> ReadErrorCode(
        HttpResponseMessage response)
    {
        var body = await response.Content
            .ReadFromJsonAsync<JsonElement>();

        return body.GetProperty("code").GetString();
    }

    private async Task<string?> GetSavedNote(uint reservationId)
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var reservation = await context.Reservations
            .AsNoTracking()
            .SingleAsync(reservation =>
                reservation.reservationId ==
                new ReservationId(reservationId));

        return reservation.note;
    }

    private async Task RestoreNote(
        uint reservationId,
        string? note)
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var reservation = await context.Reservations
            .SingleAsync(reservation =>
                reservation.reservationId ==
                new ReservationId(reservationId));

        reservation.note = note;

        await context.SaveChangesAsync();
    }

    [Theory]
    [InlineData("Artist")]
    [InlineData("Owner")]
    public async Task AddNote_ValidRequest_PersistsNote(string role)
    {
        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var artistId = await GetArtistId();
        var reservationId = _fixture.BedReservationId;
        var originalNote = await GetSavedNote(reservationId);

        try
        {
            var response = await client.PutAsJsonAsync(
                $"{BaseUrl}/{artistId}/{reservationId}/note",
                CreateRequest("New reservation note"));

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);

            var result = await response.Content
                .ReadFromJsonAsync<ReservationResponseDTO>();

            Assert.NotNull(result);
            Assert.Equal(reservationId, result.ReservationId);
            Assert.Equal(_fixture.BedId, result.ResourceId);
            Assert.Equal(ResourceType.Bed, result.ResourceType);
            Assert.Equal(ReservationStatus.Active, result.Status);

            Assert.Equal(
                "New reservation note",
                await GetSavedNote(reservationId));
        }
        finally
        {
            await RestoreNote(reservationId, originalNote);
        }
    }

    [Fact]
    public async Task Owner_CanAddNoteToAnotherArtistsReservation()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var artistId = await GetArtistId("test-other-artist");
        var reservationId = _fixture.OtherArtistReservationId;
        var originalNote = await GetSavedNote(reservationId);

        try
        {
            var response = await client.PutAsJsonAsync(
                $"{BaseUrl}/{artistId}/{reservationId}/note",
                CreateRequest("Owner added this note"));

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);

            Assert.Equal(
                "Owner added this note",
                await GetSavedNote(reservationId));
        }
        finally
        {
            await RestoreNote(reservationId, originalNote);
        }
    }

    [Theory]
    [InlineData(1)]
    [InlineData(299)]
    [InlineData(300)]
    public async Task AddNote_ValidLength_IsAccepted(int length)
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var reservationId = _fixture.BedReservationId;
        var originalNote = await GetSavedNote(reservationId);
        var note = new string('a', length);

        try
        {
            var response = await client.PutAsJsonAsync(
                $"{BaseUrl}/{artistId}/{reservationId}/note",
                CreateRequest(note));

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);

            Assert.Equal(
                note,
                await GetSavedNote(reservationId));
        }
        finally
        {
            await RestoreNote(reservationId, originalNote);
        }
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\t")]
    public async Task AddNote_EmptyNote_Returns400(string? note)
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var reservationId = _fixture.BedReservationId;
        var originalNote = await GetSavedNote(reservationId);

        var response = await client.PutAsJsonAsync(
            $"{BaseUrl}/{artistId}/{reservationId}/note",
            CreateRequest(note));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        Assert.Equal(
            "Note cannot be empty",
            await ReadErrorCode(response));

        Assert.Equal(
            originalNote,
            await GetSavedNote(reservationId));
    }

    [Theory]
    [InlineData(301)]
    [InlineData(500)]
    public async Task AddNote_TooLong_Returns400(int length)
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var reservationId = _fixture.BedReservationId;
        var originalNote = await GetSavedNote(reservationId);

        var response = await client.PutAsJsonAsync(
            $"{BaseUrl}/{artistId}/{reservationId}/note",
            CreateRequest(new string('a', length)));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        Assert.Equal(
            "Note can't exceed 300 characters",
            await ReadErrorCode(response));

        Assert.Equal(
            originalNote,
            await GetSavedNote(reservationId));
    }

    [Fact]
    public async Task Artist_CannotAddNoteUsingAnotherArtistsId()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var otherArtistId =
            await GetArtistId("test-other-artist");

        var reservationId = _fixture.OtherArtistReservationId;
        var originalNote = await GetSavedNote(reservationId);

        var response = await client.PutAsJsonAsync(
            $"{BaseUrl}/{otherArtistId}/{reservationId}/note",
            CreateRequest("Unauthorized note"));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);

        Assert.Equal(
            "ARTIST_ACCESS_DENIED",
            await ReadErrorCode(response));

        Assert.Equal(
            originalNote,
            await GetSavedNote(reservationId));
    }

    [Theory]
    [InlineData("Artist")]
    [InlineData("Owner")]
    public async Task AddNote_ArtistDoesNotOwnReservation_Returns403(
        string role)
    {
        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var artistId = await GetArtistId();
        var reservationId = _fixture.OtherArtistReservationId;
        var originalNote = await GetSavedNote(reservationId);

        var response = await client.PutAsJsonAsync(
            $"{BaseUrl}/{artistId}/{reservationId}/note",
            CreateRequest("Wrong artist"));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);

        Assert.Equal(
            "Not the same artist",
            await ReadErrorCode(response));

        Assert.Equal(
            originalNote,
            await GetSavedNote(reservationId));
    }

    [Fact]
    public async Task Client_CannotAddReservationNote()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Client");

        var artistId = await GetArtistId();
        var reservationId = _fixture.BedReservationId;

        var response = await client.PutAsJsonAsync(
            $"{BaseUrl}/{artistId}/{reservationId}/note",
            CreateRequest("Client note"));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task AnonymousUser_CannotAddReservationNote()
    {
        using var client =
            _fixture.Factory.CreateRoleClient();

        var artistId = await GetArtistId();
        var reservationId = _fixture.BedReservationId;

        var response = await client.PutAsJsonAsync(
            $"{BaseUrl}/{artistId}/{reservationId}/note",
            CreateRequest("Anonymous note"));

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    [Theory]
    [InlineData("Artist")]
    [InlineData("Owner")]
    public async Task AddNote_UnknownReservation_Returns404(string role)
    {
        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var artistId = await GetArtistId();

        var response = await client.PutAsJsonAsync(
            $"{BaseUrl}/{artistId}/{uint.MaxValue}/note",
            CreateRequest("Reservation does not exist"));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);

        Assert.Equal(
            "RESERVATION_NOT_FOUND",
            await ReadErrorCode(response));
    }

    [Theory]
    [InlineData("Artist")]
    [InlineData("Owner")]
    public async Task AddNote_UnknownArtist_Returns404(string role)
    {
        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var reservationId = _fixture.BedReservationId;

        var response = await client.PutAsJsonAsync(
            $"{BaseUrl}/{uint.MaxValue}/{reservationId}/note",
            CreateRequest("Unknown artist"));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);

        Assert.Equal(
            "ARTIST_NOT_FOUND",
            await ReadErrorCode(response));
    }

    [Fact]
    public async Task AddNote_Replacement_PreservesOtherReservationProperties()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var artistId = await GetArtistId();
        var reservationId = _fixture.BedReservationId;

        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var original = await context.Reservations
            .AsNoTracking()
            .SingleAsync(reservation =>
                reservation.reservationId ==
                new ReservationId(reservationId));

        try
        {
            var response = await client.PutAsJsonAsync(
                $"{BaseUrl}/{artistId}/{reservationId}/note",
                CreateRequest("Updated note"));

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);

            var updated = await context.Reservations
                .AsNoTracking()
                .SingleAsync(reservation =>
                    reservation.reservationId ==
                    new ReservationId(reservationId));

            Assert.Equal("Updated note", updated.note);

            Assert.Equal(original.artistId, updated.artistId);
            Assert.Equal(original.resourceId, updated.resourceId);
            Assert.Equal(original.status, updated.status);

            Assert.Equal(
                original.reservationDateTime,
                updated.reservationDateTime);

            Assert.Equal(
                original.endDateTime,
                updated.endDateTime);
        }
        finally
        {
            await RestoreNote(reservationId, original.note);
        }
    }
}