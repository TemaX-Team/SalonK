using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// Fill out waiver over HTTP: the client's actions of /api/v1/waivers (required,
/// signed, pending). The signed-in client sees the waivers their selected services
/// require, signs them, and finds the signed waivers on their profile. A signed waiver
/// is for one template version: it is reused for later bookings until the owner saves
/// a new version. X-Test-Role: Client signs in as "test-client".
/// </summary>
public class SignedWaiverApiTests(ScheduleIntegrationFixture fixture)
    : IClassFixture<ScheduleIntegrationFixture>, IAsyncLifetime
{
    private const string WaiversPath = "/api/v1/waivers";
    private const string ServicesPath = "/api/v1/services";

    private static readonly TimeZoneInfo Salon = TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

    public async Task InitializeAsync()
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();

        var client = await context.Clients.FirstAsync(c => c.ClientId == fixture.ClientId);
        client.AuthUserId = "test-client";
        await context.SaveChangesAsync();
    }

    public Task DisposeAsync() => Task.CompletedTask;

    private string BookUrl => $"/api/v1/clients/{fixture.ClientId.Value}/appointments";

    [Fact]
    public async Task Client_SignsTheRequiredWaiver_ThenBooks_AndTheNextBookingNeedsNoNewSignedWaiver()
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);
        var (waiverId, serviceId) = await AddServiceWithWaiverAsync(owner, "Volume russe");
        using var http = fixture.Factory.CreateRoleClient(Roles.Client);

        // 1. The waivers the selected service requires, not signed yet.
        var required = await RequiredAsync(http, serviceId);
        var waiver = Assert.Single(required);
        Assert.Equal(waiverId, waiver.GetProperty("waiverId").GetUInt32());
        Assert.Equal(1, waiver.GetProperty("versionNumber").GetInt32());
        Assert.Equal("Volume russe", waiver.GetProperty("titleFr").GetString());
        Assert.Equal("Volume russe (EN)", waiver.GetProperty("titleEn").GetString());
        Assert.False(waiver.GetProperty("signed").GetBoolean());
        var version = waiver.GetProperty("versionNumber").GetInt32();

        // 2. Booking before signing is refused.
        var refused = await http.PostAsJsonAsync(BookUrl, Booking(serviceId, NextTuesdayAt(10, weeksAhead: 1)));
        await AssertCodeAsync(refused, HttpStatusCode.BadRequest, "WAIVERS_NOT_SIGNED");

        // 3. Sign it.
        var signed = await http.PostAsJsonAsync($"{WaiversPath}/signed", Sign(waiverId, version));
        Assert.Equal(HttpStatusCode.Created, signed.StatusCode);
        var signedWaiver = await ReadAsync(signed);
        Assert.Equal(version, signedWaiver.GetProperty("templateVersion").GetInt32());
        Assert.Equal("Integration Test Client", signedWaiver.GetProperty("signature").GetString());
        Assert.Equal("fr", signedWaiver.GetProperty("language").GetString());

        // 4. Now it shows as signed, and booking works.
        Assert.True(Assert.Single(await RequiredAsync(http, serviceId)).GetProperty("signed").GetBoolean());
        var booked = await http.PostAsJsonAsync(BookUrl, Booking(serviceId, NextTuesdayAt(10, weeksAhead: 1)));
        Assert.Equal(HttpStatusCode.Created, booked.StatusCode);

        // 5. Another appointment later: the same signature is reused.
        var again = await http.PostAsJsonAsync(BookUrl, Booking(serviceId, NextTuesdayAt(10, weeksAhead: 2)));
        Assert.Equal(HttpStatusCode.Created, again.StatusCode);

        // 6. It is saved to the client's profile.
        var mine = await SignedWaiversAsync(http);
        var saved = Assert.Single(mine, s => s.GetProperty("waiverId").GetUInt32() == waiverId);
        Assert.Equal("Volume russe v1", saved.GetProperty("bodyFr").GetString());
        Assert.Equal(1, saved.GetProperty("templateVersion").GetInt32());
    }

    [Fact]
    public async Task Owner_SavesANewVersion_TheClientMustSignAgain_AndTheOldSignedWaiverStaysOnTheirProfile()
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);
        var (waiverId, serviceId) = await AddServiceWithWaiverAsync(owner, "Rehaussement");
        using var http = fixture.Factory.CreateRoleClient(Roles.Client);
        var v1 = Assert.Single(await RequiredAsync(http, serviceId)).GetProperty("versionNumber").GetInt32();
        Assert.Equal(HttpStatusCode.Created, (await http.PostAsJsonAsync($"{WaiversPath}/signed", Sign(waiverId, v1))).StatusCode);

        var edit = await owner.PostAsJsonAsync($"{WaiversPath}/{waiverId}/versions", WaiverRequest("Rehaussement", "Rehaussement v2"));
        Assert.Equal(HttpStatusCode.Created, edit.StatusCode);

        var required = Assert.Single(await RequiredAsync(http, serviceId));
        Assert.Equal(2, required.GetProperty("versionNumber").GetInt32());
        Assert.False(required.GetProperty("signed").GetBoolean());
        var v2 = required.GetProperty("versionNumber").GetInt32();

        // Still on the page with version 1: refused, they must read version 2.
        var outdated = await http.PostAsJsonAsync($"{WaiversPath}/signed", Sign(waiverId, v1));
        await AssertCodeAsync(outdated, HttpStatusCode.Conflict, "WAIVER_VERSION_OUTDATED");

        var refused = await http.PostAsJsonAsync(BookUrl, Booking(serviceId, NextTuesdayAt(13, weeksAhead: 3)));
        await AssertCodeAsync(refused, HttpStatusCode.BadRequest, "WAIVERS_NOT_SIGNED");

        Assert.Equal(HttpStatusCode.Created, (await http.PostAsJsonAsync($"{WaiversPath}/signed", Sign(waiverId, v2))).StatusCode);
        Assert.Equal(
            HttpStatusCode.Created,
            (await http.PostAsJsonAsync(BookUrl, Booking(serviceId, NextTuesdayAt(13, weeksAhead: 3)))).StatusCode);

        var versions = (await SignedWaiversAsync(http))
            .Where(s => s.GetProperty("waiverId").GetUInt32() == waiverId)
            .Select(s => s.GetProperty("templateVersion").GetInt32());
        Assert.Equal([2, 1], versions);
    }

    [Fact]
    public async Task SigningTwice_Returns200AndKeepsOneSignedWaiver()
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);
        var (waiverId, serviceId) = await AddServiceWithWaiverAsync(owner, "Double clic");
        using var http = fixture.Factory.CreateRoleClient(Roles.Client);
        var version = Assert.Single(await RequiredAsync(http, serviceId)).GetProperty("versionNumber").GetInt32();

        var first = await http.PostAsJsonAsync($"{WaiversPath}/signed", Sign(waiverId, version));
        var second = await http.PostAsJsonAsync($"{WaiversPath}/signed", Sign(waiverId, version));

        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        Assert.Single(await SignedWaiversAsync(http), s => s.GetProperty("waiverId").GetUInt32() == waiverId);
    }

    // A fast double-click sends both at once: one signs, the others get that signature.
    [Fact]
    public async Task SigningSeveralTimesAtOnce_Returns201Once_AndKeepsOneSignedWaiver()
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);
        var (waiverId, serviceId) = await AddServiceWithWaiverAsync(owner, "Clic simultané");
        using var http = fixture.Factory.CreateRoleClient(Roles.Client);
        var version = Assert.Single(await RequiredAsync(http, serviceId)).GetProperty("versionNumber").GetInt32();

        var responses = await Task.WhenAll(
            Enumerable.Range(0, 4).Select(_ => http.PostAsJsonAsync($"{WaiversPath}/signed", Sign(waiverId, version))));

        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.Created);
        Assert.All(responses, r => Assert.Contains(r.StatusCode, new[] { HttpStatusCode.Created, HttpStatusCode.OK }));
        Assert.Single(await SignedWaiversAsync(http), s => s.GetProperty("waiverId").GetUInt32() == waiverId);
    }

    [Fact]
    public async Task MissingInformation_Returns400_AndNothingIsSigned()
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);
        var (waiverId, serviceId) = await AddServiceWithWaiverAsync(owner, "Incomplet");
        using var http = fixture.Factory.CreateRoleClient(Roles.Client);
        var version = Assert.Single(await RequiredAsync(http, serviceId)).GetProperty("versionNumber").GetInt32();

        var response = await http.PostAsJsonAsync($"{WaiversPath}/signed", new
        {
            waiverId,
            templateVersion = version,
            signature = "  ",
            agreed = false,
            language = "es",
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await ReadAsync(response)).GetProperty("errors");
        Assert.True(errors.TryGetProperty("Signature", out _));
        Assert.True(errors.TryGetProperty("Agreed", out _));
        Assert.True(errors.TryGetProperty("Language", out _));
        Assert.False(Assert.Single(await RequiredAsync(http, serviceId)).GetProperty("signed").GetBoolean());
    }

    [Fact]
    public async Task UnknownWaiver_Returns404()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Client);

        var response = await http.PostAsJsonAsync($"{WaiversPath}/signed", Sign(999999, 999999));

        await AssertCodeAsync(response, HttpStatusCode.NotFound, "WAIVER_NOT_FOUND");
    }

    [Fact]
    public async Task Required_WithoutServicesOrWithAnUnknownService_Returns400()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Client);

        await AssertCodeAsync(await http.GetAsync($"{WaiversPath}/required"), HttpStatusCode.BadRequest, "SERVICES_REQUIRED");
        await AssertCodeAsync(
            await http.GetAsync($"{WaiversPath}/required?serviceIds=999999"),
            HttpStatusCode.BadRequest,
            "SERVICE_NOT_FOUND");
    }

    // The owner books by phone; the client signs later from their profile.
    [Fact]
    public async Task Owner_BooksForTheClient_WithoutTheWaiverSigned()
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);
        var (_, serviceId) = await AddServiceWithWaiverAsync(owner, "Par téléphone");

        var response = await owner.PostAsJsonAsync(BookUrl, Booking(serviceId, NextTuesdayAt(15, weeksAhead: 4)));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    // The client then finds that waiver on their profile, signs it, and it leaves the list.
    [Fact]
    public async Task Client_SeesTheWaiverTheOwnersBookingNeeds_AndSignsItFromTheirProfile()
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);
        var (waiverId, serviceId) = await AddServiceWithWaiverAsync(owner, "À signer au profil");
        var start = NextTuesdayAt(16, weeksAhead: 5);
        Assert.Equal(
            HttpStatusCode.Created,
            (await owner.PostAsJsonAsync(BookUrl, Booking(serviceId, start))).StatusCode);

        using var http = fixture.Factory.CreateRoleClient(Roles.Client);
        var pending = Assert.Single(await PendingAsync(http), w => w.GetProperty("waiverId").GetUInt32() == waiverId);
        Assert.Equal(1, pending.GetProperty("versionNumber").GetInt32());
        Assert.Equal("À signer au profil v1", pending.GetProperty("bodyFr").GetString());
        Assert.Equal(start, pending.GetProperty("neededBy").GetDateTimeOffset());

        var version = pending.GetProperty("versionNumber").GetInt32();
        Assert.Equal(
            HttpStatusCode.Created,
            (await http.PostAsJsonAsync($"{WaiversPath}/signed", Sign(waiverId, version))).StatusCode);

        Assert.DoesNotContain(await PendingAsync(http), w => w.GetProperty("waiverId").GetUInt32() == waiverId);
    }

    [Fact]
    public async Task Anonymous_Returns401()
    {
        using var http = fixture.Factory.CreateRoleClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await http.GetAsync($"{WaiversPath}/required?serviceIds=1")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await http.GetAsync($"{WaiversPath}/signed")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await http.GetAsync($"{WaiversPath}/pending")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await http.PostAsJsonAsync($"{WaiversPath}/signed", Sign(1, 1))).StatusCode);
    }

    // Only the client signs their own waivers: not the owner, not an artist.
    [Theory]
    [InlineData(Roles.Owner)]
    [InlineData(Roles.Artist)]
    public async Task OwnerAndArtist_Return403(string role)
    {
        using var http = fixture.Factory.CreateRoleClient(role);

        Assert.Equal(HttpStatusCode.Forbidden, (await http.GetAsync($"{WaiversPath}/required?serviceIds=1")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await http.GetAsync($"{WaiversPath}/signed")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await http.GetAsync($"{WaiversPath}/pending")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await http.PostAsJsonAsync($"{WaiversPath}/signed", Sign(1, 1))).StatusCode);
    }

    private static object WaiverRequest(string title, string bodyFr) => new
    {
        titleFr = title,
        titleEn = title + " (EN)",
        bodyFr,
        bodyEn = bodyFr + " (EN)",
    };

    private static object Sign(uint waiverId, int templateVersion) => new
    {
        waiverId,
        templateVersion,
        signature = "Integration Test Client",
        agreed = true,
        language = "fr",
    };

    private static object Booking(uint serviceId, DateTimeOffset start) => new
    {
        serviceIds = new[] { serviceId.ToString() },
        startTime = start,
    };

    /// <summary>The owner adds a waiver (version 1) and a service that requires it.</summary>
    private static async Task<(uint WaiverId, uint ServiceId)> AddServiceWithWaiverAsync(HttpClient owner, string title)
    {
        var waiver = await owner.PostAsJsonAsync(WaiversPath, WaiverRequest(title, $"{title} v1"));
        Assert.Equal(HttpStatusCode.Created, waiver.StatusCode);
        var waiverId = (await ReadAsync(waiver)).GetProperty("waiverId").GetUInt32();

        var service = await owner.PostAsJsonAsync(ServicesPath, new
        {
            nameFr = title,
            nameEn = title + " (EN)",
            duration = 60,
            price = 100m,
            resourcesNeeded = Array.Empty<int>(),
            waiverIds = new[] { waiverId },
        });
        Assert.Equal(HttpStatusCode.Created, service.StatusCode);

        return (waiverId, (await ReadAsync(service)).GetProperty("serviceId").GetUInt32());
    }

    private static async Task<List<JsonElement>> RequiredAsync(HttpClient http, uint serviceId)
    {
        var response = await http.GetAsync($"{WaiversPath}/required?serviceIds={serviceId}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await ReadAsync(response)).EnumerateArray().ToList();
    }

    private static async Task<List<JsonElement>> SignedWaiversAsync(HttpClient http)
    {
        var response = await http.GetAsync($"{WaiversPath}/signed");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await ReadAsync(response)).EnumerateArray().ToList();
    }

    private static async Task<List<JsonElement>> PendingAsync(HttpClient http)
    {
        var response = await http.GetAsync($"{WaiversPath}/pending");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await ReadAsync(response)).EnumerateArray().ToList();
    }

    /// <summary>A Tuesday at least <paramref name="weeksAhead"/> weeks away, at the given salon time.</summary>
    private static DateTimeOffset NextTuesdayAt(int hour, int weeksAhead)
    {
        var date = DateTime.UtcNow.Date.AddDays(7 * weeksAhead);
        while (date.DayOfWeek != DayOfWeek.Tuesday)
        {
            date = date.AddDays(1);
        }

        var local = DateTime.SpecifyKind(date.AddHours(hour), DateTimeKind.Unspecified);
        return new DateTimeOffset(local, Salon.GetUtcOffset(local));
    }

    private static async Task AssertCodeAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal(code, (await ReadAsync(response)).GetProperty("code").GetString());
    }

    private static async Task<JsonElement> ReadAsync(HttpResponseMessage response) =>
        JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement.Clone();
}
