using backend.Data;
using backend.Models.Services;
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
    private readonly string _databaseName = $"salonk_test_{Guid.NewGuid():N}";
    private string _adminConnectionString = string.Empty;
    private string _testConnectionString = string.Empty;
    private bool _databaseCreated;

    public async Task InitializeAsync()
    {
        var connectionString =
            Environment.GetEnvironmentVariable("SALONK_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException("SALONK_TEST_CONNECTION_STRING is required.");

        _adminConnectionString = new NpgsqlConnectionStringBuilder(connectionString)
        {
            Database = "postgres",
            Pooling = false,
        }.ConnectionString;

        _testConnectionString = new NpgsqlConnectionStringBuilder(connectionString)
        {
            Database = _databaseName,
            Pooling = false,
        }.ConnectionString;

        await ExecuteAdminAsync($"CREATE DATABASE \"{_databaseName}\"");
        _databaseCreated = true;

        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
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

        if (_databaseCreated)
        {
            await ExecuteAdminAsync($"DROP DATABASE IF EXISTS \"{_databaseName}\" WITH (FORCE)");
        }
    }

    private async Task ExecuteAdminAsync(string sql)
    {
        await using var connection = new NpgsqlConnection(_adminConnectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = sql;
        await command.ExecuteNonQueryAsync();
    }
}

[CollectionDefinition(Name)]
public sealed class SalonKApiCollection : ICollectionFixture<SalonKApiFactory>
{
    public const string Name = "SalonK API";
}
