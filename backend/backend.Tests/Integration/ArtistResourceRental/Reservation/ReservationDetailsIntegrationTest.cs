
using System.Net;
using System.Net.Http.Json;
using backend.DTOs.ArtistResourceRental.Reservation;

namespace backend.Tests.Integration.Reservations;

public class ReservationDetailsIntegrationTests
    : IClassFixture<ReservationIntegrationFixture>
{
    private readonly ReservationIntegrationFixture _fixture;

    private const string BaseUrl =
        "/api/v1/reservations";

    public ReservationDetailsIntegrationTests(
        ReservationIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task Artist_CanViewOwnReservationDetails()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var response = await client.GetAsync(
            $"{BaseUrl}/{_fixture.BedReservationId}");

        Assert.Equal(
            HttpStatusCode.OK,
            response.StatusCode);

        var details = await response.Content
            .ReadFromJsonAsync<ReservationDetailsDTO>();

        Assert.NotNull(details);

        Assert.Equal(
            _fixture.BedReservationId,
            details.ReservationId);

        Assert.Equal(
            _fixture.BedId,
            details.ResourceId);

        Assert.Equal("Bed", details.ResourceType);
        Assert.Equal("Active", details.Status);
        Assert.Equal("Test reservation note", details.Note);

        Assert.Equal(
            new DateTime(
                2026, 12, 15, 14, 0, 0,
                DateTimeKind.Utc),
            details.StartTime);

        Assert.Equal(
            new DateTime(
                2026, 12, 15, 15, 0, 0,
                DateTimeKind.Utc),
            details.EndTime);
        Assert.Equal("Test Artist", details.ArtistName);
    }

    [Fact]
    public async Task Artist_CannotViewAnotherArtistsReservation()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var response = await client.GetAsync(
            $"{BaseUrl}/{_fixture.OtherArtistReservationId}");

        Assert.Equal(
            HttpStatusCode.NotFound,
            response.StatusCode);

        var body = await response.Content.ReadAsStringAsync();

        Assert.DoesNotContain(
            "Private reservation note",
            body);
    }

    [Fact]
    public async Task NonexistentReservation_ReturnsNotFound()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        var response = await client.GetAsync(
            $"{BaseUrl}/{uint.MaxValue}");

        Assert.Equal(
            HttpStatusCode.NotFound,
            response.StatusCode);
    }

    [Theory]
    [InlineData("Client")]
    public async Task UnauthorizedRole_CannotViewReservationDetails(
        string role)
    {
        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var response = await client.GetAsync(
            $"{BaseUrl}/{_fixture.BedReservationId}");

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);
    }

    [Fact]
    public async Task AnonymousUser_CannotViewReservationDetails()
    {
        using var client =
            _fixture.Factory.CreateRoleClient();

        var response = await client.GetAsync(
            $"{BaseUrl}/{_fixture.BedReservationId}");

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }


    [Fact]
    public async Task Owner_CanViewAllArtistReservationDetails()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var reservations = new[]
        {
        (
            Id: _fixture.BedReservationId,
            ArtistName: "Test Artist"
        ),
        (
            Id: _fixture.OtherArtistReservationId,
            ArtistName: "Other Artist"
        )
    };

        foreach (var reservation in reservations)
        {
            var response = await client.GetAsync(
                $"{BaseUrl}/{reservation.Id}");

            Assert.Equal(
                HttpStatusCode.OK,
                response.StatusCode);

            var details = await response.Content
                .ReadFromJsonAsync<ReservationDetailsDTO>();

            Assert.NotNull(details);

            Assert.Equal(
                reservation.Id,
                details.ReservationId);

            Assert.Equal(
                reservation.ArtistName,
                details.ArtistName);
        }
    }

}
