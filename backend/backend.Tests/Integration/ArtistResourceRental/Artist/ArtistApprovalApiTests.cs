using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Data;
using backend.Tests.Integration.Reservations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// SLK-64 Authorize artist, against a real database. X-Test-Role: Artist signs in as
/// "test-artist" (approved in the fixture); tests that make it pending put it back.
/// </summary>
public class ArtistApprovalApiTests(ReservationIntegrationFixture fixture)
    : IClassFixture<ReservationIntegrationFixture>
{
    private const string SchedulePath =
        "/api/v1/reservations/schedule?start=2030-01-07T00:00:00Z&end=2030-01-08T00:00:00Z";

    // AC1: a pending artist cannot see anything, but can still check their own status.
    [Fact]
    public async Task PendingArtist_CannotSeeOrReserveAnything_ButCanCheckTheirStatus()
    {
        await SetApprovedAsync(false);
        try
        {
            using var artist = fixture.Factory.CreateRoleClient(Roles.Artist);

            await AssertNotAuthorizedAsync(await artist.GetAsync(SchedulePath));
            await AssertNotAuthorizedAsync(await artist.GetAsync($"/api/v1/reservations/{fixture.ChairReservationId}"));
            await AssertNotAuthorizedAsync(await artist.PostAsJsonAsync($"/api/v1/reservations/{await ArtistIdAsync()}", new { }));
            await AssertNotAuthorizedAsync(await artist.GetAsync("/api/v1/artists/me"));
        }
        finally
        {
            await SetApprovedAsync(true);
        }
    }

    // AC3 + AC4: the owner approves -> the artist can see the resources; removes it -> blocked again.
    [Fact]
    public async Task OwnerApproves_ArtistCanSeeResources_OwnerRemovesApproval_BlockedAgain()
    {
        await SetApprovedAsync(false);
        try
        {
            using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);
            using var artist = fixture.Factory.CreateRoleClient(Roles.Artist);
            var url = $"/api/v1/artists/{await ArtistIdAsync()}/authorization";

            var approved = await owner.PutAsJsonAsync(url, new { isAuthorized = true });

            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
            Assert.True((await ReadAsync(approved)).GetProperty("isAuthorized").GetBoolean());
            Assert.Equal(HttpStatusCode.OK, (await artist.GetAsync(SchedulePath)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await artist.GetAsync("/api/v1/artists/me")).StatusCode);

            var removed = await owner.PutAsJsonAsync(url, new { isAuthorized = false });

            Assert.Equal(HttpStatusCode.OK, removed.StatusCode);
            Assert.False((await ReadAsync(removed)).GetProperty("isAuthorized").GetBoolean());
            await AssertNotAuthorizedAsync(await artist.GetAsync(SchedulePath));
        }
        finally
        {
            await SetApprovedAsync(true);
        }
    }

    // AC3: the owner sees every artist that registered, with their status.
    [Fact]
    public async Task OwnerList_ShowsWhetherEachArtistIsApproved()
    {
        await SetApprovedAsync(false);
        try
        {
            using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);

            var artistId = (await ArtistIdAsync()).ToString();

            var list = await ReadAsync(await owner.GetAsync("/api/v1/artists"));
            var entry = list.EnumerateArray()
                .Single(a => a.GetProperty("artistId").GetString() == artistId);

            Assert.False(entry.GetProperty("isAuthorized").GetBoolean());
        }
        finally
        {
            await SetApprovedAsync(true);
        }
    }

    // AC2: an artist (even approved) cannot see the appointments schedule.
    [Fact]
    public async Task ApprovedArtist_CannotSeeTheAppointmentsSchedule()
    {
        using var artist = fixture.Factory.CreateRoleClient(Roles.Artist);

        var response = await artist.GetAsync("/api/v1/schedule?date=2030-01-08&view=day");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Authorization_UnknownArtist_Returns404()
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await owner.PutAsJsonAsync("/api/v1/artists/999999/authorization", new { isAuthorized = true });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("ARTIST_PROFILE_NOT_FOUND", (await ReadAsync(response)).GetProperty("code").GetString());
    }

    [Fact]
    public async Task Authorization_WithoutAValue_Returns400()
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await owner.PutAsJsonAsync($"/api/v1/artists/{await ArtistIdAsync()}/authorization", new { });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Theory]
    [InlineData(Roles.Artist)]
    [InlineData(Roles.Client)]
    public async Task OnlyTheOwnerCanApprove(string role)
    {
        using var http = fixture.Factory.CreateRoleClient(role);

        var response = await http.PutAsJsonAsync($"/api/v1/artists/{await ArtistIdAsync()}/authorization", new { isAuthorized = false });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.True(await IsApprovedAsync());
    }

    [Fact]
    public async Task SignedOut_CannotApprove()
    {
        using var http = fixture.Factory.CreateRoleClient();

        var response = await http.PutAsJsonAsync($"/api/v1/artists/{await ArtistIdAsync()}/authorization", new { isAuthorized = false });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private async Task<uint> ArtistIdAsync()
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        var artist = await db.Artists.AsNoTracking().SingleAsync(a => a.AuthUserId == "test-artist");
        return artist.ArtistId.Value;
    }

    private async Task<bool> IsApprovedAsync()
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        return (await db.Artists.AsNoTracking().SingleAsync(a => a.AuthUserId == "test-artist")).IsAuthorized;
    }

    private async Task SetApprovedAsync(bool approved)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        var artist = await db.Artists.SingleAsync(a => a.AuthUserId == "test-artist");
        artist.IsAuthorized = approved;
        await db.SaveChangesAsync();
    }

    private static async Task AssertNotAuthorizedAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal("ARTIST_NOT_AUTHORIZED", (await ReadAsync(response)).GetProperty("code").GetString());
    }

    private static async Task<JsonElement> ReadAsync(HttpResponseMessage response)
    {
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.Clone();
    }
}
