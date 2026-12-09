
using Npgsql;
using Testcontainers.PostgreSql;

namespace backend.Tests.Integration;

public static class TestPostgres
{
    private static readonly Lazy<Task<PostgreSqlContainer>> Container =
        new(StartContainerAsync);

    private static async Task<PostgreSqlContainer> StartContainerAsync()
    {
        var container = new PostgreSqlBuilder()
            .WithImage("postgres:16-alpine")
            .WithDatabase("postgres")
            .WithUsername("salonk")
            .WithPassword("salonk_test_password")
            .Build();

        await container.StartAsync();

        return container;
    }

    public static async Task<string> GetConnectionStringAsync()
    {
        var container = await Container.Value;
        return container.GetConnectionString();
    }

    public static async Task<TestDatabase> CreateDatabaseAsync()
    {
        var baseConnectionString = await GetConnectionStringAsync();
        var name = $"salonk_test_{Guid.NewGuid():N}";

        var builder = new NpgsqlConnectionStringBuilder(baseConnectionString)
        {
            Database = "postgres",
            Pooling = false
        };

        var adminConnectionString = builder.ConnectionString;

        await using (var connection = new NpgsqlConnection(adminConnectionString))
        {
            await connection.OpenAsync();

            await using var command = connection.CreateCommand();
            command.CommandText = $"CREATE DATABASE \"{name}\"";
            await command.ExecuteNonQueryAsync();
        }

        builder.Database = name;

        return new TestDatabase(
            name,
            builder.ConnectionString,
            adminConnectionString
        );
    }
}

public sealed class TestDatabase : IAsyncDisposable
{
    public string Name { get; }
    public string ConnectionString { get; }

    private readonly string _adminConnectionString;

    public TestDatabase(
        string name,
        string connectionString,
        string adminConnectionString)
    {
        Name = name;
        ConnectionString = connectionString;
        _adminConnectionString = adminConnectionString;
    }

    public async ValueTask DisposeAsync()
    {
        await using var connection =
            new NpgsqlConnection(_adminConnectionString);

        await connection.OpenAsync();

        await using var command = connection.CreateCommand();
        command.CommandText =
            $"DROP DATABASE IF EXISTS \"{Name}\" WITH (FORCE)";

        await command.ExecuteNonQueryAsync();
    }
}
