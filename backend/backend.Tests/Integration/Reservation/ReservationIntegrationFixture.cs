
using backend.Data;
using backend.Models.Appointments;
using backend.Models.Clients;
using backend.Models.Reservations.Artists;
using backend.Models.Reservations.Reservation;
using backend.Models.Reservations.Resources;
using backend.Models.Schedule;
using backend.Models.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using ReservationModel =
    backend.Models.Reservations.Reservation.Reservation;

namespace backend.Tests.Integration.Reservations;

public class ReservationIntegrationFixture : IAsyncLifetime
{
    private readonly string _databaseName =
        $"salonk_reservation_test_{Guid.NewGuid():N}";

    private string _adminConnectionString = string.Empty;
    private bool _databaseCreated;

    public ScheduleWebApplicationFactory Factory { get; private set; }
        = null!;

    public uint ChairId { get; private set; }
    public uint BedId { get; private set; }

    public uint ChairAppointmentId { get; private set; }
    public uint BothAppointmentId { get; private set; }
    public uint CancelledAppointmentId { get; private set; }
    public uint NoShowAppointmentId { get; private set; }

    public uint BedReservationId { get; private set; }
    public uint ChairReservationId { get; private set; }
    public uint CancelledReservationId { get; private set; }

    public async Task InitializeAsync()
    {
        var connectionString =
            Environment.GetEnvironmentVariable(
                "SALONK_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException(
                "SALONK_TEST_CONNECTION_STRING is required.");

        var adminBuilder = new NpgsqlConnectionStringBuilder(
            connectionString)
        {
            Database = "postgres",
            Pooling = false
        };

        _adminConnectionString = adminBuilder.ConnectionString;

        await using (var connection =
            new NpgsqlConnection(_adminConnectionString))
        {
            await connection.OpenAsync();

            await using var command = connection.CreateCommand();
            command.CommandText =
                $"CREATE DATABASE \"{_databaseName}\"";

            await command.ExecuteNonQueryAsync();
            _databaseCreated = true;
        }

        var testBuilder = new NpgsqlConnectionStringBuilder(
            connectionString)
        {
            Database = _databaseName,
            Pooling = false
        };

        Factory = new ScheduleWebApplicationFactory(
            testBuilder.ConnectionString);

        using var scope = Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        await context.Database.MigrateAsync();
        await SeedAsync(context);
    }

    private async Task SeedAsync(SalonKDbContext context)
    {
        var chair = new Resource
        {
            resourceType = ResourceType.Chair,
            availabilityStatus =
                ResourceAvailabilityStatus.Available
        };

        var bed = new Resource
        {
            resourceType = ResourceType.Bed,
            availabilityStatus =
                ResourceAvailabilityStatus.Available
        };

        var artist = new Artist
        {
            Name = "Test Artist",
            Email = "reservation-test@salonk.test",
            PhoneNumber = "5145551234",
            IsAuthorized = true
        };

        var client = new Client
        {
            FullName = "Test Client",
            Email = "reservation-client@salonk.test",
            PhoneNumber = "5145555678"
        };

        var chairService = new Service
        {
            NameFr = "Maquillage",
            NameEn = "Makeup",
            Duration = new ServiceDuration(60),
            Price = new ServicePrice(85),
            resourceNeeded = new List<ResourceType>
            {
                ResourceType.Chair
            }
        };

        var combinedService = new Service
        {
            NameFr = "Soin combiné",
            NameEn = "Combined Treatment",
            Duration = new ServiceDuration(60),
            Price = new ServicePrice(120),
            resourceNeeded = new List<ResourceType>
            {
                ResourceType.Chair,
                ResourceType.Bed
            }
        };

        DateTimeOffset At(int hour) =>
            new(2026, 12, 15, hour, 0, 0, TimeSpan.Zero);

        var chairAppointment = new Appointment
        {
            Client = client,
            Services = new List<Service> { chairService },
            Resources = new List<Resource> { chair },
            AppointmentStartTime = At(14),
            Duration = 60,
            Status = AppointmentStatus.Paid,
            TotalPrice = 85
        };

        var bothAppointment = new Appointment
        {
            Client = client,
            Services = new List<Service> { combinedService },
            Resources = new List<Resource> { chair, bed },
            AppointmentStartTime = At(16),
            Duration = 60,
            Status = AppointmentStatus.Booked,
            TotalPrice = 120
        };

        var cancelledAppointment = new Appointment
        {
            Client = client,
            Services = new List<Service> { chairService },
            Resources = new List<Resource> { chair },
            AppointmentStartTime = At(18),
            Duration = 60,
            Status = AppointmentStatus.Cancelled,
            TotalPrice = 85
        };

        var noShowAppointment = new Appointment
        {
            Client = client,
            Services = new List<Service> { chairService },
            Resources = new List<Resource> { chair },
            AppointmentStartTime = At(19),
            Duration = 60,
            Status = AppointmentStatus.NoShow,
            TotalPrice = 85
        };

        context.Resources.AddRange(chair, bed);
        context.Artists.Add(artist);
        context.Clients.Add(client);
        context.Services.AddRange(chairService, combinedService);

        context.Appointments.AddRange(
            chairAppointment,
            bothAppointment,
            cancelledAppointment,
            noShowAppointment);

        context.BlockedPeriods.Add(new BlockedPeriod
        {
            StartDate = new DateOnly(2026, 12, 15),
            EndDate = new DateOnly(2026, 12, 15),
            Reason = "Owner unavailable"
        });

        await context.SaveChangesAsync();

        var bedReservation = new ReservationModel
        {
            artistId = artist.ArtistId,
            resourceId = bed.resourceId,
            reservationDateTime = At(14).UtcDateTime,
            endDateTime = At(15).UtcDateTime,
            status = ReservationStatus.Active
        };

        var chairReservation = new ReservationModel
        {
            artistId = artist.ArtistId,
            resourceId = chair.resourceId,
            reservationDateTime = At(15).UtcDateTime,
            endDateTime = At(16).UtcDateTime,
            status = ReservationStatus.Active
        };

        var cancelledReservation = new ReservationModel
        {
            artistId = artist.ArtistId,
            resourceId = bed.resourceId,
            reservationDateTime = At(17).UtcDateTime,
            endDateTime = At(18).UtcDateTime,
            status = ReservationStatus.Cancelled
        };

        context.Reservations.AddRange(
            bedReservation,
            chairReservation,
            cancelledReservation);

        await context.SaveChangesAsync();

        ChairId = chair.resourceId.Value;
        BedId = bed.resourceId.Value;

        ChairAppointmentId = chairAppointment.AppointmentId.Value;
        BothAppointmentId = bothAppointment.AppointmentId.Value;
        CancelledAppointmentId =
            cancelledAppointment.AppointmentId.Value;
        NoShowAppointmentId = noShowAppointment.AppointmentId.Value;

        BedReservationId = bedReservation.reservationId.Value;
        ChairReservationId = chairReservation.reservationId.Value;
        CancelledReservationId =
            cancelledReservation.reservationId.Value;
    }

    public async Task DisposeAsync()
    {
        if (Factory is not null)
            await Factory.DisposeAsync();

        if (!_databaseCreated)
            return;

        await using var connection =
            new NpgsqlConnection(_adminConnectionString);

        await connection.OpenAsync();

        await using var command = connection.CreateCommand();

        command.CommandText =
            $"DROP DATABASE IF EXISTS \"{_databaseName}\" WITH (FORCE)";

        await command.ExecuteNonQueryAsync();
    }
}
