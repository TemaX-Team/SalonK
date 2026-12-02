
using backend.DTOs.Schedule;
using backend.Services.Schedule;
using backend.Tests.TestDoubles;
using Xunit;

namespace backend.Tests.Services;

public class ScheduleServiceTests
{
    private readonly TestScheduleRepository _repository;
    private readonly ScheduleService _service;

    public ScheduleServiceTests()
    {
        _repository = new TestScheduleRepository();
        _service = new ScheduleService(_repository);
    }

    private static AppointmentDetailsDTO CreateAppointment(
        string id,
        int day,
        int hour)
    {
        var start = new DateTimeOffset(
            2026, 12, day, hour, 0, 0,
            TimeSpan.FromHours(-5));

        return new AppointmentDetailsDTO
        {
            AppointmentId = id,
            ClientName = "Test Client",
            ClientEmail = "client@example.com",
            ServiceNames = new List<string> { "Makeup" },
            StartTime = start,
            EndTime = start.AddHours(1),
            Status = "Confirmed",
            DurationMinutes = 60
        };
    }

    // Test daily schedule
    [Fact]
    public async Task GetSchedule_Day_ReturnsSelectedDay()
    {
        _repository.Appointments.Add(
            CreateAppointment("A1", 1, 10));

        _repository.Appointments.Add(
            CreateAppointment("A2", 2, 10));

        var result = await _service.GetScheduleAsync(
            new DateOnly(2026, 12, 1), "day");

        Assert.Equal(new DateOnly(2026, 12, 1), result.StartDate);
        Assert.Equal(new DateOnly(2026, 12, 1), result.EndDate);
        Assert.Single(result.Appointments);
        Assert.Equal("A1", result.Appointments[0].AppointmentId);
    }

    // Test weekly date range
    [Fact]
    public async Task GetSchedule_Week_ReturnsMondayToSunday()
    {
        var result = await _service.GetScheduleAsync(
            new DateOnly(2026, 12, 1), "week");

        Assert.Equal(new DateOnly(2026, 11, 30), result.StartDate);
        Assert.Equal(new DateOnly(2026, 12, 6), result.EndDate);
    }

    // Test weekly appointment filtering
    [Fact]
    public async Task GetSchedule_Week_ReturnsAppointmentsInRange()
    {
        _repository.Appointments.Add(
            CreateAppointment("A1", 1, 10));

        _repository.Appointments.Add(
            CreateAppointment("A2", 4, 10));

        _repository.Appointments.Add(
            CreateAppointment("A3", 8, 10));

        var result = await _service.GetScheduleAsync(
            new DateOnly(2026, 12, 1), "week");

        Assert.Equal(2, result.Appointments.Count);

        Assert.DoesNotContain(
            result.Appointments,
            appointment => appointment.AppointmentId == "A3");
    }

    // Test empty schedule
    [Fact]
    public async Task GetSchedule_EmptyPeriod_ReturnsEmptyAppointments()
    {
        var result = await _service.GetScheduleAsync(
            new DateOnly(2026, 12, 1), "day");

        Assert.Empty(result.Appointments);
    }

    // Test chronological ordering
    [Fact]
    public async Task GetSchedule_ReturnsAppointmentsChronologically()
    {
        _repository.Appointments.Add(
            CreateAppointment("A2", 1, 15));

        _repository.Appointments.Add(
            CreateAppointment("A1", 1, 9));

        var result = await _service.GetScheduleAsync(
            new DateOnly(2026, 12, 1), "day");

        Assert.Equal("A1", result.Appointments[0].AppointmentId);
        Assert.Equal("A2", result.Appointments[1].AppointmentId);
    }

    // Test invalid schedule views
    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    [InlineData("month")]
    [InlineData("invalid")]
    public async Task GetSchedule_InvalidView_ThrowsException(
        string view)
    {
        await Assert.ThrowsAsync<ArgumentException>(() =>
            _service.GetScheduleAsync(
                new DateOnly(2026, 12, 1), view));
    }

    // Test appointment details retrieval
    [Fact]
    public async Task GetAppointmentDetails_ExistingId_ReturnsDetails()
    {
        _repository.Appointments.Add(
            CreateAppointment("A1", 1, 10));

        var result = await _service.GetAppointmentDetailsAsync("A1");

        Assert.NotNull(result);
        Assert.Equal("A1", result.AppointmentId);
        Assert.Equal("Test Client", result.ClientName);
        Assert.Equal(60, result.DurationMinutes);
    }

    // Test nonexistent appointment
    [Fact]
    public async Task GetAppointmentDetails_UnknownId_ReturnsNull()
    {
        var result = await _service.GetAppointmentDetailsAsync(
            "UNKNOWN");

        Assert.Null(result);
    }

    // Test invalid appointment identifiers
    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    public async Task GetAppointmentDetails_InvalidId_ThrowsException(
        string appointmentId)
    {
        await Assert.ThrowsAsync<ArgumentException>(() =>
            _service.GetAppointmentDetailsAsync(appointmentId));
    }

    // Test salon timezone
    [Fact]
    public async Task GetSchedule_ReturnsSalonTimeZone()
    {
        var result = await _service.GetScheduleAsync(
            new DateOnly(2026, 12, 1), "day");

        Assert.Equal("America/Toronto", result.TimeZone);
    }

    // Test available and unavailable timeslots
    [Fact]
    public async Task GetSchedule_ReturnsAvailability()
    {
        var start = new DateTimeOffset(
            2026, 12, 1, 9, 0, 0,
            TimeSpan.FromHours(-5));

        _repository.TimeSlots.Add(new ScheduleTimeSlotDTO
        {
            StartTime = start,
            EndTime = start.AddMinutes(30),
            IsAvailable = true
        });

        _repository.TimeSlots.Add(new ScheduleTimeSlotDTO
        {
            StartTime = start.AddMinutes(30),
            EndTime = start.AddHours(1),
            IsAvailable = false,
            UnavailabilityReason = "BOOKED"
        });

        var result = await _service.GetScheduleAsync(
            new DateOnly(2026, 12, 1), "day");

        Assert.Equal(2, result.TimeSlots.Count);
        Assert.True(result.TimeSlots[0].IsAvailable);
        Assert.False(result.TimeSlots[1].IsAvailable);

        Assert.Equal(
            "BOOKED",
            result.TimeSlots[1].UnavailabilityReason);
    }

    // Test newly booked appointment
    [Fact]
    public async Task GetSchedule_NewAppointment_ReflectsBooking()
    {
        var initialResult = await _service.GetScheduleAsync(
            new DateOnly(2026, 12, 1), "day");

        Assert.Empty(initialResult.Appointments);

        _repository.Appointments.Add(
            CreateAppointment("A1", 1, 10));

        var updatedResult = await _service.GetScheduleAsync(
            new DateOnly(2026, 12, 1), "day");

        Assert.Single(updatedResult.Appointments);
        Assert.Equal(
            "A1",
            updatedResult.Appointments[0].AppointmentId);
    }

    // Test modified appointment
    [Fact]
    public async Task GetSchedule_ModifiedAppointment_ReflectsUpdate()
    {
        var appointment = CreateAppointment("A1", 1, 10);

        _repository.Appointments.Add(appointment);

        appointment.StartTime = appointment.StartTime.AddHours(2);
        appointment.EndTime = appointment.EndTime.AddHours(2);

        var result = await _service.GetScheduleAsync(
            new DateOnly(2026, 12, 1), "day");

        Assert.Equal(12, result.Appointments[0].StartTime.Hour);
        Assert.Equal(13, result.Appointments[0].EndTime.Hour);
    }

    // Test cancelled appointment
    [Fact]
    public async Task GetSchedule_CancelledAppointment_ReflectsStatus()
    {
        var appointment = CreateAppointment("A1", 1, 10);

        _repository.Appointments.Add(appointment);

        appointment.Status = "Cancelled";

        var result = await _service.GetScheduleAsync(
            new DateOnly(2026, 12, 1), "day");

        Assert.Equal("Cancelled", result.Appointments[0].Status);
    }
}
