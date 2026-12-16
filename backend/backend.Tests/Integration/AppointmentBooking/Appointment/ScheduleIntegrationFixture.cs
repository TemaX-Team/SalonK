
using backend.Data;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ClientManagement;
using backend.Models.AppointmentBooking.Services;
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

    private TestDatabase? _testDatabase;

    public async Task InitializeAsync()
    {
        _testDatabase = await TestPostgres.CreateDatabaseAsync();

        Factory = new ScheduleWebApplicationFactory(
            _testDatabase.ConnectionString
        );

        using var scope = Factory.Services.CreateScope();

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

        // SLK-64: the test Artist login ("test-artist") needs an approved account,
        // otherwise the approval gate answers 403 before the endpoint's own checks run.
        context.Artists.Add(new Artist
        {
            Name = "Test Artist",
            Email = "schedule-test-artist@salonk.test",
            PhoneNumber = "5145551234",
            IsAuthorized = true,
            AuthUserId = "test-artist"
        });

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
        await Factory.DisposeAsync();

    if (_testDatabase is not null)
        await _testDatabase.DisposeAsync();
}
}
