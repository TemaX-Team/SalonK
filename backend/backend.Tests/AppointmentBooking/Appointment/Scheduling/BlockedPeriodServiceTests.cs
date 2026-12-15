using System.ComponentModel.DataAnnotations;
using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.DTOs.AppointmentBooking.Scheduling;
using backend.Models.AppointmentBooking.Scheduling;
using backend.Services.AppointmentBooking.Appointment.Scheduling;
using backend.Tests.TestDoubles;

namespace backend.Tests.Unit;

/// <summary>
/// SLK-34 Manage appointment availability: BlockedPeriodService's rules, with
/// in-memory repositories and the salon's "today" fixed at 2026-12-14.
/// </summary>
public class BlockedPeriodServiceTests
{
    private static readonly TimeSpan Est = TimeSpan.FromHours(-5);

    private readonly TestAppointmentRepository _appointments = new();
    private readonly TestBlockedPeriodRepository _blocked;
    private readonly AppointmentService _appointmentService;
    private readonly BlockedPeriodService _sut;

    public BlockedPeriodServiceTests()
    {
        // Shared list: the schedule sees the periods this service stores.
        _blocked = new TestBlockedPeriodRepository(_appointments.BlockedPeriods);
        _appointmentService = new AppointmentService(_appointments);
        _sut = new BlockedPeriodService(
            _blocked,
            _appointmentService,
            new FixedClock(new DateTimeOffset(2026, 12, 14, 12, 0, 0, Est)));
    }

    // AC1: the owner can mark a future date as unavailable.
    [Fact]
    public async Task Create_SingleFutureDate_StoresThatDate()
    {
        var result = await _sut.CreateBlockedPeriodAsync(Request(Day(20), reason: "  Vacances  "));

        Assert.True(result.Succeeded);
        var stored = Assert.Single(_blocked.BlockedPeriods);
        Assert.Equal(Day(20), stored.StartDate);
        Assert.Equal(Day(20), stored.EndDate);
        Assert.Equal("Vacances", stored.Reason);
        Assert.Empty(result.OverlappingAppointments);
    }

    // AC1: the owner can mark a future date range as unavailable.
    [Fact]
    public async Task Create_FutureDateRange_StoresTheRange()
    {
        var result = await _sut.CreateBlockedPeriodAsync(Request(Day(22), Day(26)));

        Assert.True(result.Succeeded);
        var stored = Assert.Single(_blocked.BlockedPeriods);
        Assert.Equal(Day(22), stored.StartDate);
        Assert.Equal(Day(26), stored.EndDate);
        Assert.Null(stored.Reason);
    }

    // AC6: invalid dates leave availability unchanged. Today and earlier are not "future".
    [Theory]
    [InlineData(14)]
    [InlineData(1)]
    public async Task Create_TodayOrPast_IsRefusedAndStoresNothing(int day)
    {
        var result = await _sut.CreateBlockedPeriodAsync(Request(Day(day), Day(20)));

        Assert.False(result.Succeeded);
        Assert.Equal(BlockedPeriodErrorCodes.InPast, result.ErrorCode);
        Assert.Empty(_blocked.BlockedPeriods);
    }

    [Fact]
    public async Task Create_InvalidRequest_ThrowsAndStoresNothing()
    {
        await Assert.ThrowsAsync<ValidationException>(() => _sut.CreateBlockedPeriodAsync(Request(Day(20), Day(18))));
        Assert.Empty(_blocked.BlockedPeriods);
    }

    [Fact]
    public async Task Create_PartlyAlreadyBlocked_IsRefusedAndStoresNothingNew()
    {
        await _sut.CreateBlockedPeriodAsync(Request(Day(20), Day(22)));

        var result = await _sut.CreateBlockedPeriodAsync(Request(Day(22), Day(24)));

        Assert.Equal(BlockedPeriodErrorCodes.AlreadyBlocked, result.ErrorCode);
        Assert.Single(_blocked.BlockedPeriods);
    }

    [Fact]
    public async Task Create_RightAfterAnotherPeriod_IsAllowed()
    {
        await _sut.CreateBlockedPeriodAsync(Request(Day(20), Day(22)));

        var result = await _sut.CreateBlockedPeriodAsync(Request(Day(23)));

        Assert.True(result.Succeeded);
        Assert.Equal(2, _blocked.BlockedPeriods.Count);
    }

    // AC4: an existing appointment in the period -> the owner is warned; nothing is stored or cancelled.
    [Fact]
    public async Task Create_OverlappingAppointment_WarnsAndStoresNothing()
    {
        var appointment = AddAppointment("41", Day(21), 10);

        var result = await _sut.CreateBlockedPeriodAsync(Request(Day(20), Day(22)));

        Assert.False(result.Succeeded);
        Assert.Equal(BlockedPeriodErrorCodes.AppointmentsOverlap, result.ErrorCode);
        Assert.Equal("41", Assert.Single(result.OverlappingAppointments).AppointmentId);
        Assert.Empty(_blocked.BlockedPeriods);
        Assert.Equal("Booked", appointment.Status);
    }

    // AC4: once the owner confirms, the period is stored and the appointment is still not cancelled.
    [Fact]
    public async Task Create_OverlappingAppointmentConfirmed_StoresAndKeepsTheAppointment()
    {
        var appointment = AddAppointment("42", Day(21), 10);

        var result = await _sut.CreateBlockedPeriodAsync(Request(Day(20), Day(22), confirmOverlap: true));

        Assert.True(result.Succeeded);
        Assert.Single(_blocked.BlockedPeriods);
        Assert.Equal("42", Assert.Single(result.OverlappingAppointments).AppointmentId);
        Assert.Equal("Booked", appointment.Status);
        Assert.Single(_appointments.Appointments);
    }

    // Race (review): a client books one of the days while the period is being saved.
    // The save sees the new appointment, stores nothing, and the owner gets the fresh list.
    [Fact]
    public async Task Create_AppointmentBookedMeanwhile_WarnsInsteadOfSaving()
    {
        _blocked.ActiveAppointmentIdsWhenSaving = () =>
        {
            AddAppointment("51", Day(21), 14);
            return ["51"];
        };

        var result = await _sut.CreateBlockedPeriodAsync(Request(Day(20), Day(22)));

        Assert.Equal(BlockedPeriodErrorCodes.AppointmentsOverlap, result.ErrorCode);
        Assert.Equal("51", Assert.Single(result.OverlappingAppointments).AppointmentId);
        Assert.Empty(_blocked.BlockedPeriods);
    }

    // Same race after the owner confirmed the warning: she only confirmed the appointments
    // she was shown, so a new one means a new warning, not a silent save.
    [Fact]
    public async Task Create_Confirmed_ButAnotherAppointmentBookedMeanwhile_WarnsAgain()
    {
        var shown = AddAppointment("50", Day(20), 10);
        _blocked.ActiveAppointmentIdsWhenSaving = () =>
        {
            AddAppointment("51", Day(21), 14);
            return ["50", "51"];
        };

        var result = await _sut.CreateBlockedPeriodAsync(Request(Day(20), Day(22), confirmOverlap: true));

        Assert.Equal(BlockedPeriodErrorCodes.AppointmentsOverlap, result.ErrorCode);
        Assert.Equal(new[] { "50", "51" }, result.OverlappingAppointments.Select(a => a.AppointmentId));
        Assert.Empty(_blocked.BlockedPeriods);
        Assert.Equal("Booked", shown.Status);
    }

    [Theory]
    [InlineData("Cancelled")]
    [InlineData("NoShow")]
    public async Task Create_OnlyCancelledOrNoShowAppointments_NoWarning(string status)
    {
        AddAppointment("43", Day(21), 10, status);

        var result = await _sut.CreateBlockedPeriodAsync(Request(Day(21)));

        Assert.True(result.Succeeded);
        Assert.Empty(result.OverlappingAppointments);
    }

    [Fact]
    public async Task Create_AppointmentsOutsideThePeriod_NoWarning()
    {
        AddAppointment("44", Day(19), 16);
        AddAppointment("45", Day(23), 9);

        var result = await _sut.CreateBlockedPeriodAsync(Request(Day(20), Day(22)));

        Assert.True(result.Succeeded);
        Assert.Empty(result.OverlappingAppointments);
    }

    // Dec 22, 2026 is a Tuesday (the salon is closed on Mondays).
    // AC3 (with the existing schedule): blocked dates show as BLOCKED in the owner schedule.
    [Fact]
    public async Task BlockedDate_ShowsAsBlockedInTheSchedule()
    {
        await _sut.CreateBlockedPeriodAsync(Request(Day(22)));

        var schedule = await _appointmentService.GetScheduleAsync(Day(22), "day");

        Assert.Contains(schedule.TimeSlots, slot => slot.UnavailabilityReason == "BLOCKED");
        Assert.DoesNotContain(schedule.TimeSlots, slot => slot.IsAvailable);
    }

    // AC5: removing a period makes the dates available again when nothing else applies.
    [Fact]
    public async Task Remove_MakesTheDateAvailableAgain()
    {
        var created = await _sut.CreateBlockedPeriodAsync(Request(Day(22)));

        var removed = await _sut.RemoveBlockedPeriodAsync(created.BlockedPeriod!.BlockedPeriodId);

        Assert.True(removed);
        Assert.Empty(_blocked.BlockedPeriods);
        var schedule = await _appointmentService.GetScheduleAsync(Day(22), "day");
        Assert.DoesNotContain(schedule.TimeSlots, slot => slot.UnavailabilityReason == "BLOCKED");
        Assert.Contains(schedule.TimeSlots, slot => slot.IsAvailable);
    }

    // AC5: "if no other restriction applies": an appointment keeps its time unavailable.
    [Fact]
    public async Task Remove_AppointmentStillKeepsItsTimeBooked()
    {
        AddAppointment("46", Day(22), 10);
        var created = await _sut.CreateBlockedPeriodAsync(Request(Day(22), confirmOverlap: true));

        await _sut.RemoveBlockedPeriodAsync(created.BlockedPeriod!.BlockedPeriodId);

        var schedule = await _appointmentService.GetScheduleAsync(Day(22), "day");
        var tenOClock = schedule.TimeSlots.Single(slot => slot.StartTime == new DateTimeOffset(2026, 12, 22, 10, 0, 0, Est));
        Assert.False(tenOClock.IsAvailable);
        Assert.NotEqual("BLOCKED", tenOClock.UnavailabilityReason);
    }

    [Fact]
    public async Task Remove_Unknown_ReturnsFalse()
    {
        await _sut.CreateBlockedPeriodAsync(Request(Day(21)));

        var removed = await _sut.RemoveBlockedPeriodAsync(new BlockedPeriodId(999));

        Assert.False(removed);
        Assert.Single(_blocked.BlockedPeriods);
    }

    [Fact]
    public async Task GetUpcoming_SkipsEndedPeriods_EarliestFirst()
    {
        _blocked.BlockedPeriods.Add(Period(1, Day(1), Day(13)));   // ended yesterday
        _blocked.BlockedPeriods.Add(Period(2, Day(28), Day(30)));
        _blocked.BlockedPeriods.Add(Period(3, Day(10), Day(14)));  // ends today: still shown
        _blocked.BlockedPeriods.Add(Period(4, Day(20), Day(20)));

        var result = await _sut.GetUpcomingBlockedPeriodsAsync();

        Assert.Equal(new uint[] { 3, 4, 2 }, result.Select(b => b.BlockedPeriodId.Value));
    }

    private static DateOnly Day(int day) => new(2026, 12, day);

    private static CreateBlockedPeriodDTO Request(
        DateOnly start,
        DateOnly? end = null,
        string? reason = null,
        bool confirmOverlap = false) => new()
    {
        StartDate = start,
        EndDate = end,
        Reason = reason,
        ConfirmOverlap = confirmOverlap,
    };

    private static BlockedPeriod Period(uint id, DateOnly start, DateOnly end) => new()
    {
        BlockedPeriodId = new BlockedPeriodId(id),
        StartDate = start,
        EndDate = end,
    };

    private AppointmentDetailsDTO AddAppointment(string id, DateOnly date, int hour, string status = "Booked")
    {
        var start = new DateTimeOffset(date.Year, date.Month, date.Day, hour, 0, 0, Est);
        var appointment = new AppointmentDetailsDTO
        {
            AppointmentId = id,
            ClientName = "Maria",
            StartTime = start,
            EndTime = start.AddHours(1),
            Status = status,
        };
        _appointments.Appointments.Add(appointment);
        return appointment;
    }

    private sealed class FixedClock(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now.ToUniversalTime();
    }
}
