using System.Net;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text.Encodings.Web;
using backend.DTOs.Gallery;
using backend.Services.Gallery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace backend.Tests.Integration.Gallery;

[Collection(SalonKApiCollection.Name)]
public class GalleryAuthorizationTests
{
    private readonly SalonKApiFactory _factory;

    public GalleryAuthorizationTests(
        SalonKApiFactory factory)
    {
        _factory = factory;
    }

    private HttpClient CreateClient(string? role)
    {
        var application = _factory.WithWebHostBuilder(
            builder =>
            {
                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<IGalleryService>();

                    services.AddScoped<
                        IGalleryService,
                        FakeGalleryService>();

                    services
                        .AddAuthentication(options =>
                        {
                            options.DefaultScheme =
                                "GalleryTest";

                            options.DefaultAuthenticateScheme =
                                "GalleryTest";

                            options.DefaultChallengeScheme =
                                "GalleryTest";

                            options.DefaultForbidScheme =
                                "GalleryTest";
                        })
                        .AddScheme<
                            AuthenticationSchemeOptions,
                            GalleryTestAuthenticationHandler>(
                            "GalleryTest",
                            _ => { });
                });
            });

        var client = application.CreateClient();

        if (role is not null)
        {
            client.DefaultRequestHeaders.Add(
                "X-Test-Role",
                role);
        }

        return client;
    }

    private static MultipartFormDataContent CreateImage()
    {
        var bytes = Convert.FromBase64String(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=");

        var file = new ByteArrayContent(bytes);

        file.Headers.ContentType =
            new MediaTypeHeaderValue("image/png");

        var content = new MultipartFormDataContent();

        content.Add(
            file,
            "file",
            "test-gallery.png");

        content.Add(
            new StringContent("Authorization test"),
            "description");

        return content;
    }

    [Theory]
    [InlineData("Owner")]
    [InlineData("Artist")]
    [InlineData("Client")]
    [InlineData(null)]
    public async Task GetGallery_AllowsEveryone(
        string? role)
    {
        using var client = CreateClient(role);

        var response = await client.GetAsync(
            "/api/gallery");

        Assert.Equal(
            HttpStatusCode.OK,
            response.StatusCode);
    }

    [Theory]
    [InlineData("Owner", HttpStatusCode.Created)]
    [InlineData("Artist", HttpStatusCode.Forbidden)]
    [InlineData("Client", HttpStatusCode.Forbidden)]
    [InlineData(null, HttpStatusCode.Unauthorized)]
    public async Task Upload_EnforcesOwnerOnlyAccess(
        string? role,
        HttpStatusCode expectedStatus)
    {
        using var client = CreateClient(role);

        using var content = CreateImage();

        var response = await client.PostAsync(
            "/api/gallery",
            content);

        Assert.Equal(
            expectedStatus,
            response.StatusCode);
    }

    [Theory]
    [InlineData("Owner", HttpStatusCode.NoContent)]
    [InlineData("Artist", HttpStatusCode.Forbidden)]
    [InlineData("Client", HttpStatusCode.Forbidden)]
    [InlineData(null, HttpStatusCode.Unauthorized)]
    public async Task Delete_EnforcesOwnerOnlyAccess(
        string? role,
        HttpStatusCode expectedStatus)
    {
        using var client = CreateClient(role);

        const uint imageId = 1u;

        var response = await client.DeleteAsync(
            $"/api/gallery/{imageId}");

        Assert.Equal(
            expectedStatus,
            response.StatusCode);
    }

    [Fact]
    public async Task Delete_AcceptsFullUnsignedIntegerRange()
    {
        using var client = CreateClient("Owner");

        var response = await client.DeleteAsync(
            $"/api/gallery/{uint.MaxValue}");

        Assert.Equal(
            HttpStatusCode.NoContent,
            response.StatusCode);
    }

    public sealed class GalleryTestAuthenticationHandler
        : AuthenticationHandler<AuthenticationSchemeOptions>
    {
        public GalleryTestAuthenticationHandler(
            IOptionsMonitor<AuthenticationSchemeOptions> options,
            ILoggerFactory logger,
            UrlEncoder encoder)
            : base(options, logger, encoder)
        {
        }

        protected override Task<AuthenticateResult>
            HandleAuthenticateAsync()
        {
            if (!Request.Headers.TryGetValue(
                    "X-Test-Role",
                    out var roleHeader))
            {
                return Task.FromResult(
                    AuthenticateResult.NoResult());
            }

            var role = roleHeader.ToString();

            var userId =
                $"auth0|gallery-test-{role.ToLowerInvariant()}";

            var claims = new[]
            {
                new Claim(
                    ClaimTypes.NameIdentifier,
                    userId),

                new Claim("sub", userId),

                new Claim(
                    ClaimTypes.Name,
                    $"Test {role}"),

                new Claim(
                    ClaimTypes.Role,
                    role),

                new Claim(
                    "https://salonk.app/roles",
                    role)
            };

            var identity = new ClaimsIdentity(
                claims,
                Scheme.Name);

            var principal = new ClaimsPrincipal(
                identity);

            var ticket = new AuthenticationTicket(
                principal,
                Scheme.Name);

            return Task.FromResult(
                AuthenticateResult.Success(ticket));
        }
    }

    private sealed class FakeGalleryService
        : IGalleryService
    {
        public Task<List<GalleryImageResponse>>
            GetAllAsync()
        {
            return Task.FromResult(
                new List<GalleryImageResponse>());
        }

        public Task<GalleryImageResponse> UploadAsync(
            Stream stream,
            string fileName,
            string? description,
            string authUserId)
        {
            var response = new GalleryImageResponse(
                1u,
                "https://example.com/test-gallery.png",
                description,
                DateTime.UtcNow);

            return Task.FromResult(response);
        }

        public Task<bool> DeleteAsync(
            uint id,
            string authUserId,
            bool isOwner)
        {
            return Task.FromResult(true);
        }
    }
}