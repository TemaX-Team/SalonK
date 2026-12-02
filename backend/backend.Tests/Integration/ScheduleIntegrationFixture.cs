
using backend.Data;
using backend.Models.Appointments;
using backend.Models.Clients;
using backend.Models.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace backend.Tests.Integration;

public class ScheduleIntegrationFixture : IAsyncLifetime
{
    private readonly string _databaseName =
        $"salonk_test_{Guid.NewGuid():N}";

    private string _adminConnectionString = string.Empty;

    private bool _databaseCreated;

    public ScheduleWebApplicationFactory Factory
        { get; private set; } = null!;

    public uint AppointmentId { get; private set; }

    public uint CancelledAppointmentId { get; private set; }

    public ClientId ClientId { get; private set; }

    public ServiceId ServiceId { get; private set; }

    public async Task InitializeAsync()
    {
        var connectionString =
            Environment.GetEnvironmentVariable(
                "SALONK_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException(
                "SALONK_TEST_CONNECTION_STRING is required.");

        var adminBuilder =
            new NpgsqlConnectionStringBuilder(
                connectionString)
            {
                Database = "postgres",
                Pooling = false
            };

        _adminConnectionString =
            adminBuilder.ConnectionString;

        await using (var connection =
            new NpgsqlConnection(_adminConnectionString))
        {
            await connection.OpenAsync();

            await using var command =
                connection.CreateCommand();

            command.CommandText =
                $"CREATE DATABASE \"{_databaseName}\"";

            await command.ExecuteNonQueryAsync();

            _databaseCreated = true;
        }

        var testBuilder =
            new NpgsqlConnectionStringBuilder(
                connectionString)
            {
                Database = _databaseName,
                Pooling = false
            };

        Factory = new ScheduleWebApplicationFactory(
            testBuilder.ConnectionString);

        using var scope =
            Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        await context.Database.MigrateAsync();

        await SeedAsync(context);
    }

    private async Task SeedAsync(
        SalonKDbContext context)
    {
        var client = new Client
        {
            FullName = "Integration Test Client",
            Email = "integration@example.com",
            PhoneNumber = "514-555-0100"
        };

        var service = new Service
        {
            NameFr = "Maquillage",
            NameEn = "Makeup",
            Duration = new ServiceDuration(60),
            Price = new ServicePrice(85),
            Active = true
        };

        var confirmed = new Appointment
        {
            Client = client,

            AppointmentStartTime = new DateTimeOffset(
                2026, 12, 1, 14, 0, 0,
                TimeSpan.Zero),

            Duration = 60,

            Status = AppointmentStatus.Paid,
            TotalPrice = 85,
            Notes = "Integration test appointment",

            Services = new List<Service>
            {
                service
            }
        };

        var cancelled = new Appointment
        {
            Client = client,

            AppointmentStartTime = new DateTimeOffset(
                2026, 12, 1, 18, 0, 0,
                TimeSpan.Zero),

            Duration = 60,

            Status = AppointmentStatus.Cancelled,
            TotalPrice = 85,

            Services = new List<Service>
            {
                service
            }
        };

        context.Clients.Add(client);
        context.Services.Add(service);

        context.Appointments.AddRange(
            confirmed,
            cancelled);

        await context.SaveChangesAsync();

        AppointmentId = confirmed.AppointmentId.Value;
        CancelledAppointmentId = cancelled.AppointmentId.Value;
        ClientId = client.ClientId;
        ServiceId = service.ServiceId;
    }

    public async Task DisposeAsync()
    {
        if (Factory is not null)
        {
            await Factory.DisposeAsync();
        }

        if (!_databaseCreated)
        {
            return;
        }

        await using var connection =
            new NpgsqlConnection(
                _adminConnectionString);

        await connection.OpenAsync();

        await using var command =
            connection.CreateCommand();

        command.CommandText =
            $"DROP DATABASE IF EXISTS " +
            $"\"{_databaseName}\" WITH (FORCE)";

        await command.ExecuteNonQueryAsync();
    }
}
