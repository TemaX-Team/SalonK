using System.Net;
using System.Text.Json;

namespace backend.Tests.Integration;

/// <summary>
/// US-12.1 Browse Services against ServiceController (Table 4-4), served under the
/// team's versioned prefix (Routing/ApiRoutes.cs, approved departure):
/// GET /api/v1/services and GET /api/v1/services/{serviceId}.
/// Names and descriptions are returned in French and English (approved bilingual
/// departure from Figure 5-11) so the page can follow the FR/EN toggle (US-12.5).
/// </summary>
[Collection(SalonKApiCollection.Name)]
public class ServiceEndpointsTests(SalonKApiFactory factory)
{
    private const string ServicesPath = "/api/v1/services";

    // I1: each service displays its name, description and price (plus duration), in both languages.
    [Fact]
    public async Task GetAllServices_ReturnsEachServiceWithItsBilingualFields()
    {
        var saved = await factory.ReplaceCatalogAsync(
            TestServices.Active("Pose de cils", "Lash extensions", "Extensions classiques", "Classic extensions", 90, 120.00m),
            TestServices.Active("Maquillage", "Makeup", "Maquillage complet", "Full makeup", 60, 45.50m));
        var client = factory.CreateClient();

        var response = await client.GetAsync(ServicesPath);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var items = await ReadArrayAsync(response);
        Assert.Equal(2, items.Count);

        var makeup = items.Single(i => i.GetProperty("nameFr").GetString() == "Maquillage");
        Assert.Equal(saved[1].ServiceId.Value, makeup.GetProperty("serviceId").GetUInt32());
        Assert.Equal("Makeup", makeup.GetProperty("nameEn").GetString());
        Assert.Equal("Maquillage complet", makeup.GetProperty("descriptionFr").GetString());
        Assert.Equal("Full makeup", makeup.GetProperty("descriptionEn").GetString());
        Assert.Equal(45.50m, makeup.GetProperty("price").GetDecimal());
        Assert.Equal(60, makeup.GetProperty("duration").GetInt32());
    }

    // I2: only available (active) services are listed; unavailable ones cannot be chosen.
    [Fact]
    public async Task GetAllServices_ExcludesInactiveServices()
    {
        await factory.ReplaceCatalogAsync(
            TestServices.Active("Maquillage"),
            TestServices.Inactive("Ancien service"));
        var client = factory.CreateClient();

        var response = await client.GetAsync(ServicesPath);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var names = (await ReadArrayAsync(response)).Select(i => i.GetProperty("nameFr").GetString());
        Assert.Equal(["Maquillage"], names);
    }

    // I3: an empty catalogue is a valid, empty response.
    [Fact]
    public async Task GetAllServices_WhenCatalogueIsEmpty_ReturnsEmptyArray()
    {
        await factory.ReplaceCatalogAsync();
        var client = factory.CreateClient();

        var response = await client.GetAsync(ServicesPath);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty(await ReadArrayAsync(response));
    }

    // I4: clients can select a service to view more details.
    [Fact]
    public async Task GetServiceDetails_ForActiveService_ReturnsItsBilingualDetails()
    {
        var saved = await factory.ReplaceCatalogAsync(
            TestServices.Active("Rehaussement de cils", "Lash lift", "Lash lift et teinture", "Lash lift and tint", 75, 85.00m));
        var id = saved[0].ServiceId.Value;
        var client = factory.CreateClient();

        var response = await client.GetAsync($"{ServicesPath}/{id}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var item = await ReadObjectAsync(response);
        Assert.Equal(id, item.GetProperty("serviceId").GetUInt32());
        Assert.Equal("Rehaussement de cils", item.GetProperty("nameFr").GetString());
        Assert.Equal("Lash lift", item.GetProperty("nameEn").GetString());
        Assert.Equal("Lash lift et teinture", item.GetProperty("descriptionFr").GetString());
        Assert.Equal("Lash lift and tint", item.GetProperty("descriptionEn").GetString());
        Assert.Equal(85.00m, item.GetProperty("price").GetDecimal());
        Assert.Equal(75, item.GetProperty("duration").GetInt32());
    }

    // I11: descriptions are optional in the shared model; a missing one is returned as null.
    [Fact]
    public async Task GetServiceDetails_WithoutDescriptions_ReturnsNullDescriptions()
    {
        var saved = await factory.ReplaceCatalogAsync(
            TestServices.Active("Manucure", "Manicure", descriptionFr: null, descriptionEn: null));
        var client = factory.CreateClient();

        var response = await client.GetAsync($"{ServicesPath}/{saved[0].ServiceId.Value}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var item = await ReadObjectAsync(response);
        Assert.Equal(JsonValueKind.Null, item.GetProperty("descriptionFr").ValueKind);
        Assert.Equal(JsonValueKind.Null, item.GetProperty("descriptionEn").ValueKind);
    }

    // I5: unavailable services cannot be booked -> details are not offered (decision D5).
    [Fact]
    public async Task GetServiceDetails_ForInactiveService_ReturnsNotFound()
    {
        var saved = await factory.ReplaceCatalogAsync(TestServices.Inactive("Ancien service"));
        var client = factory.CreateClient();

        var response = await client.GetAsync($"{ServicesPath}/{saved[0].ServiceId.Value}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    // I6: unknown identifiers are not found.
    [Fact]
    public async Task GetServiceDetails_ForUnknownService_ReturnsNotFound()
    {
        await factory.ReplaceCatalogAsync(TestServices.Active("Maquillage"));
        var client = factory.CreateClient();

        var response = await client.GetAsync($"{ServicesPath}/999999");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    // I7: browsing is public (Table 4-1: Anonymous Visitor -> Public Website; decision D6).
    [Fact]
    public async Task BrowsingEndpoints_DoNotRequireAuthentication()
    {
        var saved = await factory.ReplaceCatalogAsync(TestServices.Active("Maquillage"));
        var client = factory.CreateClient();
        Assert.Null(client.DefaultRequestHeaders.Authorization);

        var list = await client.GetAsync(ServicesPath);
        var details = await client.GetAsync($"{ServicesPath}/{saved[0].ServiceId.Value}");

        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        Assert.Equal(HttpStatusCode.OK, details.StatusCode);
    }

    private static async Task<List<JsonElement>> ReadArrayAsync(HttpResponseMessage response)
    {
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(JsonValueKind.Array, document.RootElement.ValueKind);
        return document.RootElement.EnumerateArray().Select(e => e.Clone()).ToList();
    }

    private static async Task<JsonElement> ReadObjectAsync(HttpResponseMessage response)
    {
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(JsonValueKind.Object, document.RootElement.ValueKind);
        return document.RootElement.Clone();
    }
}
