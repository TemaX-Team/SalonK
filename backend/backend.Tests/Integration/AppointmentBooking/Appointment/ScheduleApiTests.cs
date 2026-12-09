
using System.Net;
using System.Net.Http.Json;
using backend.DTOs.AppointmentBooking.Appointment.Owner;

namespace backend.Tests.Integration;

public class ScheduleApiTests
    : IClassFixture<ScheduleIntegrationFixture>
{
    private readonly ScheduleIntegrationFixture _fixture;

    public ScheduleApiTests(
        ScheduleIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    [Theory]
    [InlineData("v1")]
    [InlineData("v2")]
    public async Task Owner_CanViewDailySchedule(
        string version)
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await client.GetAsync(
            $"/api/{version}/schedule" +
            "?date=2026-12-01&view=day");

        Assert.Equal(
            HttpStatusCode.OK,
            response.StatusCode);

        var schedule = await response.Content
            .ReadFromJsonAsync<ScheduleResponseDTO>();

        Assert.NotNull(schedule);

        Assert.Equal(
            new DateOnly(2026, 12, 1),
            schedule.StartDate);

        Assert.Equal(
            new DateOnly(2026, 12, 1),
            schedule.EndDate);

        Assert.Contains(
            schedule.Appointments,
            appointment =>
                appointment.AppointmentId ==
                _fixture.AppointmentId.ToString());
    }

    [Fact]
    public async Task Owner_CanViewWeeklySchedule()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var schedule = await client
            .GetFromJsonAsync<ScheduleResponseDTO>(
                "/api/v1/schedule" +
                "?date=2026-12-01&view=week");

        Assert.NotNull(schedule);

        Assert.Equal(
            new DateOnly(2026, 11, 30),
            schedule.StartDate);

        Assert.Equal(
            new DateOnly(2026, 12, 6),
            schedule.EndDate);

        Assert.Equal(
            7 * 96,
            schedule.TimeSlots.Count);
    }

    [Theory]
    [InlineData("Client")]
    [InlineData("Artist")]
    public async Task NonOwner_CannotViewSchedule(
        string role)
    {
        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var response = await client.GetAsync(
            "/api/v1/schedule" +
            "?date=2026-12-01&view=day");

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);
    }

    [Fact]
    public async Task AnonymousUser_CannotViewSchedule()
    {
        using var client =
            _fixture.Factory.CreateRoleClient();

        var response = await client.GetAsync(
            "/api/v1/schedule" +
            "?date=2026-12-01&view=day");

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    [Theory]
    [InlineData("Client")]
    [InlineData("Artist")]
    public async Task NonOwner_CannotViewAppointmentDetails(
        string role)
    {
        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var response = await client.GetAsync(
            "/api/v1/schedule/appointments/" +
            _fixture.AppointmentId);

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);
    }

    [Fact]
    public async Task AnonymousUser_CannotViewDetails()
    {
        using var client =
            _fixture.Factory.CreateRoleClient();

        var response = await client.GetAsync(
            "/api/v1/schedule/appointments/" +
            _fixture.AppointmentId);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    [Fact]
    public async Task InvalidView_ReturnsBadRequest()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await client.GetAsync(
            "/api/v1/schedule" +
            "?date=2026-12-01&view=month");

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);

        var body = await response.Content
            .ReadAsStringAsync();

        Assert.Contains(
            "INVALID_SCHEDULE_VIEW",
            body);
    }

    [Fact]
    public async Task MissingDate_ReturnsBadRequest()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await client.GetAsync(
            "/api/v1/schedule?view=day");

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);
    }

    [Fact]
    public async Task InvalidDate_ReturnsBadRequest()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await client.GetAsync(
            "/api/v1/schedule" +
            "?date=invalid&view=day");

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);
    }

    [Fact]
    public async Task MissingAppointment_ReturnsNotFound()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await client.GetAsync(
            "/api/v1/schedule/appointments/" +
            uint.MaxValue);

        Assert.Equal(
            HttpStatusCode.NotFound,
            response.StatusCode);
    }

    [Theory]
    [InlineData("v1")]
    [InlineData("v2")]
    public async Task Owner_CanViewAppointmentDetails(
        string version)
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var details = await client
            .GetFromJsonAsync<AppointmentDetailsDTO>(
                $"/api/{version}/schedule/appointments/" +
                _fixture.AppointmentId);

        Assert.NotNull(details);

        Assert.Equal(
            "Integration Test Client",
            details.ClientName);

        Assert.Equal(
            "integration@example.com",
            details.ClientEmail);

        Assert.Equal(
            60,
            details.DurationMinutes);

        Assert.Equal(
            85m,
            details.TotalPrice);

        Assert.Equal(
            "Paid",
            details.Status);

        Assert.Equal(
            "Integration test appointment",
            details.Notes);
    }

    [Fact]
    public async Task EmptyDay_ReturnsNoAppointments()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var schedule = await client
            .GetFromJsonAsync<ScheduleResponseDTO>(
                "/api/v1/schedule" +
                "?date=2026-12-03&view=day");

        Assert.NotNull(schedule);

        Assert.Empty(schedule.Appointments);

        Assert.Equal(
            96,
            schedule.TimeSlots.Count);
    }

    [Fact]
    public async Task PaidAppointment_BlocksTimeSlots()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var schedule = await client
            .GetFromJsonAsync<ScheduleResponseDTO>(
                "/api/v1/schedule" +
                "?date=2026-12-01&view=day");

        Assert.NotNull(schedule);

        var start = new DateTimeOffset(
            2026, 12, 1, 14, 0, 0,
            TimeSpan.Zero);

        var end = start.AddHours(1);

        var bookedSlots = schedule.TimeSlots
            .Where(slot =>
                slot.StartTime >= start &&
                slot.StartTime < end)
            .ToList();

        Assert.Equal(4, bookedSlots.Count);

        Assert.All(bookedSlots, slot =>
        {
            Assert.False(slot.IsAvailable);

            Assert.Equal(
                "BOOKED",
                slot.UnavailabilityReason);
        });
    }

    [Fact]
    public async Task CancelledAppointment_DoesNotBlockSlots()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var schedule = await client
            .GetFromJsonAsync<ScheduleResponseDTO>(
                "/api/v1/schedule" +
                "?date=2026-12-01&view=day");

        Assert.NotNull(schedule);

        var start = new DateTimeOffset(
            2026, 12, 1, 18, 0, 0,
            TimeSpan.Zero);

        var end = start.AddHours(1);

        var slots = schedule.TimeSlots
            .Where(slot =>
                slot.StartTime >= start &&
                slot.StartTime < end)
            .ToList();

        Assert.Equal(4, slots.Count);

        Assert.All(slots, slot =>
            Assert.True(slot.IsAvailable));

        Assert.Contains(
            schedule.Appointments,
            appointment =>
                appointment.AppointmentId ==
                    _fixture.CancelledAppointmentId.ToString()
                && appointment.Status == "Cancelled");
    }
}
