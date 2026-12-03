using System.Net;
using System.Text.Json;

namespace backend.Tests.Integration;

/// <summary>
/// US-12.1 Browse Services against ServiceController (Table 4-4):
/// GET /api/services and GET /api/services/{serviceId}.
/// </summary>
[Collection(SalonKApiCollection.Name)]
public class ServiceEndpointsTests(SalonKApiFactory factory)
{
    // I1: each service displays its name, description and price (plus duration for details).
    [Fact]
    public async Task GetAllServices_ReturnsEachServiceWithItsFields()
    {
        var saved = await factory.ReplaceCatalogAsync(
            TestServices.Active("Pose de cils", "Extensions classiques", 90, 120.00m),
            TestServices.Active("Maquillage", "Maquillage complet", 60, 45.50m));
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/services");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var items = await ReadArrayAsync(response);
        Assert.Equal(2, items.Count);

        var makeup = items.Single(i => i.GetProperty("name").GetString() == "Maquillage");
        Assert.Equal(saved[1].ServiceId.Value, makeup.GetProperty("serviceId").GetUInt32());
        Assert.Equal("Maquillage complet", makeup.GetProperty("description").GetString());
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

        var response = await client.GetAsync("/api/services");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var names = (await ReadArrayAsync(response)).Select(i => i.GetProperty("name").GetString());
        Assert.Equal(["Maquillage"], names);
    }

    // I3: an empty catalogue is a valid, empty response.
    [Fact]
    public async Task GetAllServices_WhenCatalogueIsEmpty_ReturnsEmptyArray()
    {
        await factory.ReplaceCatalogAsync();
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/services");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty(await ReadArrayAsync(response));
    }

    // I4: clients can select a service to view more details.
    [Fact]
    public async Task GetServiceDetails_ForActiveService_ReturnsItsDetails()
    {
        var saved = await factory.ReplaceCatalogAsync(
            TestServices.Active("Rehaussement de cils", "Lash lift et teinture", 75, 85.00m));
        var id = saved[0].ServiceId.Value;
        var client = factory.CreateClient();

        var response = await client.GetAsync($"/api/services/{id}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var item = await ReadObjectAsync(response);
        Assert.Equal(id, item.GetProperty("serviceId").GetUInt32());
        Assert.Equal("Rehaussement de cils", item.GetProperty("name").GetString());
        Assert.Equal("Lash lift et teinture", item.GetProperty("description").GetString());
        Assert.Equal(85.00m, item.GetProperty("price").GetDecimal());
        Assert.Equal(75, item.GetProperty("duration").GetInt32());
    }

    // I5: unavailable services cannot be booked -> details are not offered (decision D5).
    [Fact]
    public async Task GetServiceDetails_ForInactiveService_ReturnsNotFound()
    {
        var saved = await factory.ReplaceCatalogAsync(TestServices.Inactive("Ancien service"));
        var client = factory.CreateClient();

        var response = await client.GetAsync($"/api/services/{saved[0].ServiceId.Value}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    // I6: unknown identifiers are not found.
    [Fact]
    public async Task GetServiceDetails_ForUnknownService_ReturnsNotFound()
    {
        await factory.ReplaceCatalogAsync(TestServices.Active("Maquillage"));
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/services/999999");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    // I7: browsing is public (Table 4-1: Anonymous Visitor -> Public Website; decision D6).
    [Fact]
    public async Task BrowsingEndpoints_DoNotRequireAuthentication()
    {
        var saved = await factory.ReplaceCatalogAsync(TestServices.Active("Maquillage"));
        var client = factory.CreateClient();
        Assert.Null(client.DefaultRequestHeaders.Authorization);

        var list = await client.GetAsync("/api/services");
        var details = await client.GetAsync($"/api/services/{saved[0].ServiceId.Value}");

        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        Assert.Equal(HttpStatusCode.OK, details.StatusCode);
    }

    // I9a: the separately hosted frontend (Figure 4-6: Cloudflare Pages) may call the API.
    [Fact]
    public async Task GetAllServices_FromConfiguredFrontendOrigin_AllowsCrossOriginRead()
    {
        await factory.ReplaceCatalogAsync(TestServices.Active("Maquillage"));
        var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/services");
        request.Headers.Add("Origin", SalonKApiFactory.AllowedOrigin);

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.TryGetValues("Access-Control-Allow-Origin", out var values));
        Assert.Equal(SalonKApiFactory.AllowedOrigin, values!.Single());
    }

    // I9b: other origins are not granted cross-origin access.
    [Fact]
    public async Task GetAllServices_FromUnknownOrigin_DoesNotAllowCrossOriginRead()
    {
        await factory.ReplaceCatalogAsync(TestServices.Active("Maquillage"));
        var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/services");
        request.Headers.Add("Origin", "https://evil.example");

        var response = await client.SendAsync(request);

        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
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
