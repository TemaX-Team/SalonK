using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

public class AuthenticationTests
    : IClassFixture<AuthTestFactory>
{
    private readonly AuthTestFactory _factory;
    private readonly HttpClient _client;

    private const string PublicEndpoint = "/api/test/public";
    private const string PrivateEndpoint = "/api/test/private";

    public AuthenticationTests(AuthTestFactory factory)
    {
        _factory = factory;

        _client = factory.CreateClient(
            new WebApplicationFactoryClientOptions
            {
                AllowAutoRedirect = false
            });
    }

    private async Task<HttpResponseMessage> SendTokenAsync(
        string token)
    {
        using var request = new HttpRequestMessage(
            HttpMethod.Get,
            PrivateEndpoint);

        request.Headers.Authorization =
            new AuthenticationHeaderValue("Bearer", token);

        return await _client.SendAsync(request);
    }

    // TEST 1: Public endpoint is accessible without authentication

    [Fact]
    public async Task PublicEndpoint_NoToken_ReturnsOk()
    {
        var response = await _client.GetAsync(PublicEndpoint);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    // TEST 2: Private endpoint requires authentication

    [Fact]
    public async Task PrivateEndpoint_NoToken_ReturnsUnauthorized()
    {
        var response = await _client.GetAsync(PrivateEndpoint);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    // TEST 3: Valid token grants access

    [Fact]
    public async Task PrivateEndpoint_ValidToken_ReturnsOk()
    {
        var token = _factory.GenerateToken();

        var response = await SendTokenAsync(token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    // TEST 4: Malformed tokens are rejected

    [Fact]
    public async Task PrivateEndpoint_MalformedToken_ReturnsUnauthorized()
    {
        var response = await SendTokenAsync("invalid-token");

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    // TEST 5: Expired tokens are rejected

    [Fact]
    public async Task PrivateEndpoint_ExpiredToken_ReturnsUnauthorized()
    {
        var token = _factory.GenerateToken(expired: true);

        var response = await SendTokenAsync(token);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    // TEST 6: Tokens intended for another API are rejected

    [Fact]
    public async Task PrivateEndpoint_WrongAudience_ReturnsUnauthorized()
    {
        var token = _factory.GenerateToken(
            audience: "https://another-api");

        var response = await SendTokenAsync(token);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    // TEST 7: Tokens from an untrusted issuer are rejected

    [Fact]
    public async Task PrivateEndpoint_WrongIssuer_ReturnsUnauthorized()
    {
        var token = _factory.GenerateToken(
            issuer: "https://untrusted.example.com/");

        var response = await SendTokenAsync(token);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    // TEST 8: Invalid signatures are rejected

    [Fact]
    public async Task PrivateEndpoint_InvalidSignature_ReturnsUnauthorized()
    {
        var token = _factory.GenerateToken(
            invalidSignature: true);

        var response = await SendTokenAsync(token);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    // TEST 9: Unsigned tokens are rejected

    [Fact]
    public async Task PrivateEndpoint_UnsignedToken_ReturnsUnauthorized()
    {
        var token = _factory.GenerateToken(unsigned: true);

        var response = await SendTokenAsync(token);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    // TEST 10: Authenticated user identity is extracted correctly

    [Fact]
    public async Task PrivateEndpoint_ValidToken_ReturnsCorrectSubject()
    {
        var token = _factory.GenerateToken();

        var response = await SendTokenAsync(token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var content = await response.Content.ReadAsStringAsync();

        using var json = JsonDocument.Parse(content);

        Assert.True(
            json.RootElement
                .GetProperty("isAuthenticated")
                .GetBoolean());

        Assert.Equal(
            AuthTestFactory.Subject,
            json.RootElement
                .GetProperty("subject")
                .GetString());
    }
}