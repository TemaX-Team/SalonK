using backend.Data;
using backend.Domain;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Testcontainers.PostgreSql;

namespace backend.Tests.Integration;

/// <summary>
/// Hosts the real API against a throwaway PostgreSQL container
/// (Figure 4-5 / section 7.2.3: PostgreSQL through Entity Framework Core).
/// Requires Docker to be running.
/// </summary>
public sealed class SalonKApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    public const string AllowedOrigin = "http://localhost:3000";

    private readonly PostgreSqlContainer _database =
        new PostgreSqlBuilder("postgres:17-alpine").Build();

    public async Task InitializeAsync()
    {
        await _database.StartAsync();

        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        await db.Database.MigrateAsync();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:SalonK", _database.GetConnectionString());
        builder.UseSetting("Cors:AllowedOrigins:0", AllowedOrigin);
    }

    /// <summary>Empties the services table and stores the given services.</summary>
    public async Task<IReadOnlyList<Service>> ReplaceCatalogAsync(params Service[] services)
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();

        await db.Database.ExecuteSqlRawAsync("TRUNCATE TABLE services RESTART IDENTITY");
        db.Services.AddRange(services);
        await db.SaveChangesAsync();

        return services;
    }

    async Task IAsyncLifetime.DisposeAsync()
    {
        await _database.DisposeAsync();
        await base.DisposeAsync();
    }
}

[CollectionDefinition(Name)]
public sealed class SalonKApiCollection : ICollectionFixture<SalonKApiFactory>
{
    public const string Name = "SalonK API";
}
