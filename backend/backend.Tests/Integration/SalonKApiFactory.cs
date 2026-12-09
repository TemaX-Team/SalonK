using backend.Data;
using backend.Models.AppointmentBooking.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace backend.Tests.Integration;

/// <summary>
/// Hosts the real API against its own throwaway PostgreSQL database
/// (Figure 4-5 / section 7.2.3: PostgreSQL through Entity Framework Core).
/// Like the schedule tests, the server comes from SALONK_TEST_CONNECTION_STRING,
/// which CI provides (.github/workflows/dotnet.yml).
/// </summary>
public sealed class SalonKApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    
    private string _testConnectionString = string.Empty;
    private TestDatabase? _testDatabase;

    
    public async Task InitializeAsync()
    {
        _testDatabase = await TestPostgres.CreateDatabaseAsync();
        _testConnectionString = _testDatabase.ConnectionString;

        using var scope = Services.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        await db.Database.MigrateAsync();

    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:DefaultConnection", _testConnectionString);
        builder.UseSetting("EnableLocalOwnerPreview", "false");
        builder.UseSetting("SeedDevelopmentData", "false");
    }

    /// <summary>Empties the services table and stores the given services.</summary>
    public async Task<IReadOnlyList<Service>> ReplaceCatalogAsync(params Service[] services)
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();

        await db.Database.ExecuteSqlRawAsync(
            "TRUNCATE TABLE \"Services\", \"Appointments\", \"Clients\" RESTART IDENTITY CASCADE");
        db.Services.AddRange(services);
        await db.SaveChangesAsync();

        return services;
    }

    async Task IAsyncLifetime.DisposeAsync()
        {
            await base.DisposeAsync();

            if (_testDatabase is not null)
                await _testDatabase.DisposeAsync();
        }
}

[CollectionDefinition(Name)]
public sealed class SalonKApiCollection : ICollectionFixture<SalonKApiFactory>
{
    public const string Name = "SalonK API";
}
