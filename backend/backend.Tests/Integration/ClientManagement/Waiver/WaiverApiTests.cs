using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace backend.Tests.Integration;

/// <summary>
/// The Owner's waivers over HTTP: /api/v1/waivers. Only the Owner may read or
/// add waivers. Editing saves the next version and the history keeps every
/// earlier one unchanged. Uses the test authentication scheme (X-Test-Role).
/// </summary>
public class WaiverApiTests(ScheduleIntegrationFixture fixture)
    : IClassFixture<ScheduleIntegrationFixture>
{
    private const string WaiversPath = "/api/v1/waivers";

    private static object Request(string titleFr, string bodyFr = "Je comprends les risques.") => new
    {
        titleFr,
        titleEn = titleFr + " (EN)",
        bodyFr,
        bodyEn = bodyFr + " (EN)",
    };

    [Fact]
    public async Task Owner_AddsWaiver_Returns201WithVersionOneAndLocation()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await http.PostAsJsonAsync(WaiversPath, Request("Extensions de cils"));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await ReadAsync(response);
        var id = body.GetProperty("waiverId").GetUInt32();
        Assert.NotEqual(0u, id);
        // The route is built from the controller name ([controller]s), so its case may differ.
        Assert.EndsWith($"{WaiversPath}/{id}", response.Headers.Location?.ToString(), StringComparison.OrdinalIgnoreCase);
        Assert.Equal(1, body.GetProperty("versionNumber").GetInt32());
        Assert.Equal("Extensions de cils", body.GetProperty("titleFr").GetString());
        Assert.Equal("Je comprends les risques. (EN)", body.GetProperty("bodyEn").GetString());
        Assert.True(body.GetProperty("active").GetBoolean());

        var list = await ReadAsync(await http.GetAsync(WaiversPath));
        Assert.Contains(list.EnumerateArray(), w => w.GetProperty("waiverId").GetUInt32() == id);
    }

    [Fact]
    public async Task Owner_EditsWaiver_SavesVersionTwoAndKeepsVersionOneInTheHistory()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);
        var id = await AddAsync(http, "Teinture des sourcils", "Texte original");

        var edit = await http.PostAsJsonAsync($"{WaiversPath}/{id}/versions", Request("Teinture des sourcils", "Texte modifié"));

        Assert.Equal(HttpStatusCode.Created, edit.StatusCode);
        var current = await ReadAsync(edit);
        Assert.Equal(2, current.GetProperty("versionNumber").GetInt32());
        Assert.Equal("Texte modifié", current.GetProperty("bodyFr").GetString());

        var history = (await ReadAsync(await http.GetAsync($"{WaiversPath}/{id}/versions"))).EnumerateArray().ToList();
        Assert.Equal([2, 1], history.Select(v => v.GetProperty("versionNumber").GetInt32()));
        Assert.Equal("Texte original", history[1].GetProperty("bodyFr").GetString());

        var waiver = await ReadAsync(await http.GetAsync($"{WaiversPath}/{id}"));
        Assert.Equal(2, waiver.GetProperty("versionNumber").GetInt32());
    }

    [Fact]
    public async Task Owner_SavesTheSameText_Returns400AndAddsNoVersion()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);
        var id = await AddAsync(http, "Épilation", "Même texte");

        var edit = await http.PostAsJsonAsync($"{WaiversPath}/{id}/versions", Request("Épilation", "Même texte"));

        Assert.Equal(HttpStatusCode.BadRequest, edit.StatusCode);
        var history = await ReadAsync(await http.GetAsync($"{WaiversPath}/{id}/versions"));
        Assert.Single(history.EnumerateArray());
    }

    [Fact]
    public async Task Owner_UnknownWaiver_Returns404()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);

        Assert.Equal(HttpStatusCode.NotFound, (await http.GetAsync($"{WaiversPath}/999999")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await http.GetAsync($"{WaiversPath}/999999/versions")).StatusCode);
        Assert.Equal(
            HttpStatusCode.NotFound,
            (await http.PostAsJsonAsync($"{WaiversPath}/999999/versions", Request("Inconnue"))).StatusCode);
    }

    [Fact]
    public async Task Owner_InvalidWaiver_Returns400()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await http.PostAsJsonAsync(WaiversPath, new { titleFr = "Sans texte", titleEn = "", bodyFr = "", bodyEn = "Text" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await ReadAsync(response)).GetProperty("errors");
        Assert.True(errors.TryGetProperty("TitleEn", out _));
        Assert.True(errors.TryGetProperty("BodyFr", out _));
    }

    [Fact]
    public async Task Anonymous_Returns401()
    {
        using var http = fixture.Factory.CreateRoleClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await http.GetAsync(WaiversPath)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await http.PostAsJsonAsync(WaiversPath, Request("Anonyme"))).StatusCode);
    }

    // PR review: clients and artists can read waivers, but not add or edit them.
    [Theory]
    [InlineData(Roles.Client)]
    [InlineData(Roles.Artist)]
    public async Task ClientAndArtist_ReadWaivers_ButCannotAddOrEditThem(string role)
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);
        var id = await AddAsync(owner, $"Lecture {role}", "Texte");
        using var http = fixture.Factory.CreateRoleClient(role);

        Assert.Equal(HttpStatusCode.OK, (await http.GetAsync(WaiversPath)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await http.GetAsync($"{WaiversPath}/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await http.GetAsync($"{WaiversPath}/{id}/versions")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await http.PostAsJsonAsync(WaiversPath, Request($"Interdit {role}"))).StatusCode);
        Assert.Equal(
            HttpStatusCode.Forbidden,
            (await http.PostAsJsonAsync($"{WaiversPath}/{id}/versions", Request($"Lecture {role}", "Modifié"))).StatusCode);

        var history = await ReadAsync(await owner.GetAsync($"{WaiversPath}/{id}/versions"));
        Assert.Single(history.EnumerateArray());
        var all = await ReadAsync(await owner.GetAsync(WaiversPath));
        Assert.DoesNotContain(all.EnumerateArray(), w => w.GetProperty("titleFr").GetString() == $"Interdit {role}");
    }

    private static async Task<uint> AddAsync(HttpClient http, string titleFr, string bodyFr)
    {
        var response = await http.PostAsJsonAsync(WaiversPath, Request(titleFr, bodyFr));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ReadAsync(response)).GetProperty("waiverId").GetUInt32();
    }

    private static async Task<JsonElement> ReadAsync(HttpResponseMessage response)
    {
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.Clone();
    }
}
