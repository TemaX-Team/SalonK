
using backend.Tests.Integration.Authentication;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

public class ScheduleWebApplicationFactory
    : WebApplicationFactory<Program>
{
    private readonly string _connectionString;

    public ScheduleWebApplicationFactory(
        string connectionString)
    {
        _connectionString = connectionString;
    }

    protected override void ConfigureWebHost(
        IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.UseSetting(
            "ConnectionStrings:DefaultConnection",
            _connectionString);

        builder.UseSetting(
            "EnableLocalOwnerPreview",
            "false");

        builder.UseSetting(
            "SeedDevelopmentData",
            "false");

        builder.ConfigureTestServices(services =>
        {
            services.AddAuthentication(options =>
            {
                options.DefaultScheme =
                    TestAuthenticationHandler.SchemeName;

                options.DefaultAuthenticateScheme =
                    TestAuthenticationHandler.SchemeName;

                options.DefaultChallengeScheme =
                    TestAuthenticationHandler.SchemeName;

                options.DefaultForbidScheme =
                    TestAuthenticationHandler.SchemeName;
            })
            .AddScheme<
                AuthenticationSchemeOptions,
                TestAuthenticationHandler>(
                    TestAuthenticationHandler.SchemeName,
                    options => { });
        });
    }

    public HttpClient CreateRoleClient(
        string? role = null)
    {
        var client = CreateClient(
            new WebApplicationFactoryClientOptions
            {
                BaseAddress =
                    new Uri("https://localhost"),

                AllowAutoRedirect = false
            });

        if (!string.IsNullOrWhiteSpace(role))
        {
            client.DefaultRequestHeaders.Add(
                "X-Test-Role",
                role);
        }

        return client;
    }
}
