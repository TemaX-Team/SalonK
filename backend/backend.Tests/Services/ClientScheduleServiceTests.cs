using System.Security.Claims;
using backend.DTOs.Clients;
using backend.DTOs.Schedule;
using backend.Models.Appointments;
using backend.Models.Artists;
using backend.Models.Clients;
using backend.Models.Reservations;
using backend.Models.Resources;
using backend.Models.Schedule;
using backend.Models.Services;
using backend.Services.Clients;
using backend.Tests.TestDoubles;

namespace backend.Tests.Services;

/// <summary>SLK-39: the salon schedule as a client sees it.</summary>
public class ClientScheduleServiceTests
{
    private static readonly TimeSpan Est = TimeSpan.FromHours(-5);

    // Tuesday 8 December 2026, salon time.
    private static readonly DateOnly Tuesday = new(2026, 12, 8);

    private readonly TestClientRepository _clients = new();
    private readonly TestScheduleRepository _schedule = new();
    private readonly TestReservationRepository _reservations = new();
    private readonly ClientScheduleService _service;

    private readonly Client _maria = new()
    {
        ClientId = new ClientId(1),
        FullName = "Maria Garcia",
        PhoneNumber = "514-555-0105",
        AuthUserId = "auth0|maria"
    };

    private static readonly Service Manicure = new()
    {
        NameFr = "Manucure",
        NameEn = "Manicure",
        Duration = new ServiceDuration(45),
        Price = new ServicePrice(50)
    };

    public ClientScheduleServiceTests()
    {
        _clients.Clients.Add(_maria);
        _service = new ClientScheduleService(_clients, _schedule, _reservations);
    }

    private static DateTimeOffset At(DateOnly date, int hour, int minute = 0) =>
        new(date.ToDateTime(new TimeOnly(hour, minute)), Est);

    private static ClaimsPrincipal ClientUser(string sub = "auth0|maria") =>
        new(new ClaimsIdentity(
            new[] { new Claim("sub", sub), new Claim(ClaimTypes.Role, Roles.Client) },
            "Test"));

    /// <summary>Adds an appointment to the salon schedule, and to Maria's list when it is hers.</summary>
    private void AddAppointment(uint id, DateTimeOffset start, int minutes, bool isMaria,
        AppointmentStatus status = AppointmentStatus.Booked)
    {
        _schedule.Appointments.Add(new AppointmentDetailsDTO
        {
            AppointmentId = id.ToString(),
            ClientName = isMaria ? "Maria Garcia" : "Someone Else",
            ClientEmail = isMaria ? "maria@example.com" : "someone@example.com",
            StartTime = start,
            EndTime = start.AddMinutes(minutes),
            Status = status.ToString(),
            DurationMinutes = minutes
        });

        if (isMaria)
        {
            _clients.Appointments.Add(new Appointment
            {
                AppointmentId = new AppointmentId(id),
                ClientId = _maria.ClientId,
                Client = _maria,
                AppointmentStartTime = start,
                Duration = minutes,
                Status = status,
                Services = new List<Service> { Manicure }
            });
        }
    }

    private static ClientTimeSlotDTO SlotAt(ClientScheduleResponseDTO schedule, int hour, int minute = 0) =>
        schedule.TimeSlots.Single(s => s.StartTime == At(Tuesday, hour, minute));

    [Fact]
    public async Task OwnAppointment_IsShownAsMine_NotUnavailable()
    {
        AddAppointment(10, At(Tuesday, 10), 45, isMaria: true);

        var schedule = await _service.GetScheduleAsync(ClientUser(), Tuesday, "day");

        Assert.Equal(ClientSlotStatus.Mine, SlotAt(schedule!, 10).Status);
        Assert.Equal("10", SlotAt(schedule!, 10, 30).AppointmentId);
        Assert.Equal(ClientSlotStatus.Available, SlotAt(schedule!, 10, 45).Status);

        var mine = Assert.Single(schedule!.MyAppointments);
        Assert.Equal(new List<string> { "Manicure" }, mine.ServiceNamesEn);
    }

    [Fact]
    public async Task OtherClientsAppointments_AreUnavailable()
    {
        AddAppointment(20, At(Tuesday, 13), 60, isMaria: false);

        var schedule = await _service.GetScheduleAsync(ClientUser(), Tuesday, "day");

        Assert.Equal(ClientSlotStatus.Unavailable, SlotAt(schedule!, 13).Status);
        Assert.Null(SlotAt(schedule!, 13).AppointmentId);
        Assert.Empty(schedule!.MyAppointments);
    }

    [Fact]
    public async Task OpenSlots_AreAvailable_AndOutsideOpeningHours_AreClosed()
    {
        var schedule = await _service.GetScheduleAsync(ClientUser(), Tuesday, "day");

        Assert.Equal(ClientSlotStatus.Available, SlotAt(schedule!, 9).Status);
        Assert.Equal(ClientSlotStatus.Closed, SlotAt(schedule!, 8).Status);
        Assert.Equal(ClientSlotStatus.Closed, SlotAt(schedule!, 18).Status);
    }

    [Fact]
    public async Task BlockedDay_IsUnavailable()
    {
        _schedule.BlockedPeriods.Add(new BlockedPeriod
        {
            StartDate = Tuesday,
            EndDate = Tuesday,
            Reason = "Holiday"
        });

        var schedule = await _service.GetScheduleAsync(ClientUser(), Tuesday, "day");

        Assert.Equal(ClientSlotStatus.Unavailable, SlotAt(schedule!, 11).Status);
    }

    [Fact]
    public async Task CancelledOwnAppointment_IsNotShownAsMine()
    {
        AddAppointment(30, At(Tuesday, 15), 45, isMaria: true, AppointmentStatus.Cancelled);

        var schedule = await _service.GetScheduleAsync(ClientUser(), Tuesday, "day");

        Assert.Equal(ClientSlotStatus.Available, SlotAt(schedule!, 15).Status);
        Assert.Empty(schedule!.MyAppointments);
    }

    [Fact]
    public async Task ArtistReservations_ShowArtistAndResource()
    {
        _reservations.Reservations.Add(new Reservation
        {
            ReservationId = new ReservationId(5),
            Artist = new Artist { Name = "Jade Martin" },
            Resource = new Resource { Name = "A", Type = ResourceType.Chair },
            ReservationDateTime = At(Tuesday, 10),
            EndDateTime = At(Tuesday, 16)
        });
        _reservations.Reservations.Add(new Reservation
        {
            ReservationId = new ReservationId(6),
            Artist = new Artist { Name = "Léa Côté" },
            Resource = new Resource { Name = "C", Type = ResourceType.Bed },
            ReservationDateTime = At(Tuesday, 12),
            EndDateTime = At(Tuesday, 14),
            Status = ReservationStatus.Cancelled
        });

        var schedule = await _service.GetScheduleAsync(ClientUser(), Tuesday, "day");

        var reservation = Assert.Single(schedule!.ArtistReservations);
        Assert.Equal("Jade Martin", reservation.ArtistName);
        Assert.Equal("A", reservation.ResourceName);
        Assert.Equal("Chair", reservation.ResourceType);
        Assert.Equal(At(Tuesday, 10), reservation.StartTime);
    }

    [Fact]
    public async Task WeekView_RunsMondayToSunday()
    {
        var schedule = await _service.GetScheduleAsync(ClientUser(), Tuesday, "WEEK");

        Assert.Equal(new DateOnly(2026, 12, 7), schedule!.StartDate);
        Assert.Equal(new DateOnly(2026, 12, 13), schedule.EndDate);
        Assert.Equal(7 * 24 * 4, schedule.TimeSlots.Count);
    }

    [Fact]
    public async Task InvalidView_Throws()
    {
        await Assert.ThrowsAsync<ArgumentException>(() =>
            _service.GetScheduleAsync(ClientUser(), Tuesday, "month"));
    }

    [Fact]
    public async Task UserWithoutClientProfile_GetsNull()
    {
        Assert.Null(await _service.GetScheduleAsync(ClientUser("auth0|nobody"), Tuesday, "day"));
    }

    [Fact]
    public async Task UserWithoutId_GetsNull()
    {
        var noSub = new ClaimsPrincipal(new ClaimsIdentity(
            new[] { new Claim(ClaimTypes.Role, Roles.Client) }, "Test"));

        Assert.Null(await _service.GetScheduleAsync(noSub, Tuesday, "day"));
    }
}
