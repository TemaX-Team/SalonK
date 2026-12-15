using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Data;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Resource;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// Add Service: POST /api/v1/services. Only the Owner may add a service; browsing
/// the catalogue stays public. Uses the test authentication scheme (X-Test-Role).
/// </summary>
public class CreateServiceApiTests(ScheduleIntegrationFixture fixture)
    : IClassFixture<ScheduleIntegrationFixture>
{
    private const string ServicesPath = "/api/v1/services";

    private static object ValidRequest(string nameFr = "Pose de cils") => new
    {
        nameFr,
        nameEn = "Lash extensions",
        descriptionFr = "Extensions classiques",
        descriptionEn = "Classic extensions",
        duration = 90,
        price = 120.50m,
        resourcesNeeded = new[] { (int)ResourceType.Bed },
    };

    [Fact]
    public async Task Owner_CreatesService_Returns201WithLocationAndBody()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await http.PostAsJsonAsync(ServicesPath, ValidRequest());

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await ReadObjectAsync(response);
        var id = body.GetProperty("serviceId").GetUInt32();
        Assert.NotEqual(0u, id);
        Assert.EndsWith($"{ServicesPath}/{id}", response.Headers.Location?.ToString());
        Assert.Equal("Pose de cils", body.GetProperty("nameFr").GetString());
        Assert.Equal("Lash extensions", body.GetProperty("nameEn").GetString());
        Assert.Equal("Extensions classiques", body.GetProperty("descriptionFr").GetString());
        Assert.Equal("Classic extensions", body.GetProperty("descriptionEn").GetString());
        Assert.Equal(90, body.GetProperty("duration").GetInt32());
        Assert.Equal(120.50m, body.GetProperty("price").GetDecimal());
    }

    [Fact]
    public async Task Owner_CreatesService_IsStoredActiveAndShownInTheCatalogue()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await http.PostAsJsonAsync(ServicesPath, ValidRequest("Rehaussement de cils"));
        var id = (await ReadObjectAsync(response)).GetProperty("serviceId").GetUInt32();

        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        var stored = await db.Services.AsNoTracking().SingleAsync(s => s.ServiceId == new ServiceId(id));
        Assert.True(stored.Active);
        Assert.Equal([ResourceType.Bed], stored.resourceNeeded);

        using var anonymous = fixture.Factory.CreateRoleClient();
        var details = await anonymous.GetAsync($"{ServicesPath}/{id}");
        Assert.Equal(HttpStatusCode.OK, details.StatusCode);
    }

    [Fact]
    public async Task Anonymous_CannotCreateService_Returns401()
    {
        using var http = fixture.Factory.CreateRoleClient();

        var response = await http.PostAsJsonAsync(ServicesPath, ValidRequest("Anonyme"));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False(await ServiceExistsAsync("Anonyme"));
    }

    [Theory]
    [InlineData(Roles.Client)]
    [InlineData(Roles.Artist)]
    public async Task NonOwner_CannotCreateService_Returns403(string role)
    {
        using var http = fixture.Factory.CreateRoleClient(role);

        var response = await http.PostAsJsonAsync(ServicesPath, ValidRequest($"Interdit {role}"));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.False(await ServiceExistsAsync($"Interdit {role}"));
    }

    [Fact]
    public async Task Owner_InvalidService_Returns400AndStoresNothing()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await http.PostAsJsonAsync(ServicesPath, new
        {
            nameFr = "Invalide",
            nameEn = "",
            duration = 0,
            price = -5m,
            resourcesNeeded = new[] { 99 },
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await ReadObjectAsync(response)).GetProperty("errors");
        Assert.True(errors.TryGetProperty("NameEn", out _));
        Assert.True(errors.TryGetProperty("Duration", out _));
        Assert.True(errors.TryGetProperty("Price", out _));
        Assert.False(await ServiceExistsAsync("Invalide"));
    }

    // Assign waiver to service: the new service requires the chosen waivers, and the
    // public catalogue says which ones (titles of their current version).
    [Fact]
    public async Task Owner_CreatesServiceWithWaivers_TheyAreSavedAndShownInTheCatalogue()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);
        var waiverId = await AddWaiverAsync(http, "Colle à cils");

        var response = await http.PostAsJsonAsync(ServicesPath, new
        {
            nameFr = "Volume russe",
            nameEn = "Russian volume",
            duration = 120,
            price = 150m,
            resourcesNeeded = Array.Empty<int>(),
            waiverIds = new[] { waiverId, waiverId },
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var id = (await ReadObjectAsync(response)).GetProperty("serviceId").GetUInt32();

        using var anonymous = fixture.Factory.CreateRoleClient();
        var details = await ReadObjectAsync(await anonymous.GetAsync($"{ServicesPath}/{id}"));
        var waiver = Assert.Single(details.GetProperty("waivers").EnumerateArray());
        Assert.Equal(waiverId, waiver.GetProperty("waiverId").GetUInt32());
        Assert.Equal("Colle à cils", waiver.GetProperty("titleFr").GetString());
        Assert.Equal("Colle à cils (EN)", waiver.GetProperty("titleEn").GetString());
    }

    [Fact]
    public async Task Owner_CreatesServiceWithUnknownWaiver_Returns400AndStoresNothing()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await http.PostAsJsonAsync(ServicesPath, new
        {
            nameFr = "Décharge inconnue",
            nameEn = "Unknown waiver",
            duration = 60,
            price = 40m,
            waiverIds = new[] { 999999 },
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.True((await ReadObjectAsync(response)).GetProperty("errors").TryGetProperty("WaiverIds", out _));
        Assert.False(await ServiceExistsAsync("Décharge inconnue"));
    }

    [Fact]
    public async Task Browsing_StillDoesNotRequireAuthentication()
    {
        using var http = fixture.Factory.CreateRoleClient();

        var list = await http.GetAsync(ServicesPath);
        var details = await http.GetAsync($"{ServicesPath}/{fixture.ServiceId.Value}");

        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        Assert.Equal(HttpStatusCode.OK, details.StatusCode);
    }

    private static async Task<uint> AddWaiverAsync(HttpClient http, string titleFr)
    {
        var response = await http.PostAsJsonAsync("/api/v1/waivers", new
        {
            titleFr,
            titleEn = titleFr + " (EN)",
            bodyFr = "Je comprends les risques.",
            bodyEn = "I understand the risks.",
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ReadObjectAsync(response)).GetProperty("waiverId").GetUInt32();
    }

    private async Task<bool> ServiceExistsAsync(string nameFr)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        return await db.Services.AnyAsync(s => s.NameFr == nameFr);
    }

    private static async Task<JsonElement> ReadObjectAsync(HttpResponseMessage response)
    {
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.Clone();
    }
}
