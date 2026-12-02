
using System.Net.Http.Json;
using backend.Data;
using backend.DTOs.Schedule;
using backend.Models.Appointments;
using backend.Models.Schedule;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

public class ScheduleRepositoryTests
    : IClassFixture<ScheduleIntegrationFixture>
{
    private readonly ScheduleIntegrationFixture _fixture;

    public ScheduleRepositoryTests(
        ScheduleIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task NewAppointment_AppearsInSchedule()
    {
        var id = Guid.NewGuid();

        using (var scope =
            _fixture.Factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider
                .GetRequiredService<SalonKDbContext>();

            var service = await context.Services
                .SingleAsync(s =>
                    s.ServiceId == _fixture.ServiceId);

            var appointment = new Appointment
            {
                AppointmentId = id,
                ClientId = _fixture.ClientId,

                StartTime = new DateTimeOffset(
                    2026, 12, 8, 15, 0, 0,
                    TimeSpan.Zero),

                EndTime = new DateTimeOffset(
                    2026, 12, 8, 16, 0, 0,
                    TimeSpan.Zero),

                Status = AppointmentStatus.Confirmed,
                TotalPrice = 85,

                Services = new List<backend.Models.Services.Service>
                {
                    service
                }
            };

            context.Appointments.Add(appointment);

            await context.SaveChangesAsync();
        }

        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var schedule = await client
            .GetFromJsonAsync<ScheduleResponseDTO>(
                "/api/v1/schedule" +
                "?date=2026-12-08&view=day");

        Assert.NotNull(schedule);

        Assert.Contains(
            schedule.Appointments,
            appointment =>
                appointment.AppointmentId ==
                id.ToString());
    }

    [Fact]
    public async Task ModifiedAppointment_UpdatesSchedule()
    {
        var id = await CreateAppointmentAsync(
            new DateTimeOffset(
                2026, 12, 9, 15, 0, 0,
                TimeSpan.Zero));

        var newStart = new DateTimeOffset(
            2026, 12, 9, 17, 0, 0,
            TimeSpan.Zero);

        using (var scope =
            _fixture.Factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider
                .GetRequiredService<SalonKDbContext>();

            var appointment = await context.Appointments
                .SingleAsync(a => a.AppointmentId == id);

            appointment.StartTime = newStart;
            appointment.EndTime = newStart.AddHours(1);

            await context.SaveChangesAsync();
        }

        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var schedule = await client
            .GetFromJsonAsync<ScheduleResponseDTO>(
                "/api/v1/schedule" +
                "?date=2026-12-09&view=day");

        Assert.NotNull(schedule);

        var updated = Assert.Single(
            schedule.Appointments,
            appointment =>
                appointment.AppointmentId == id.ToString());

        Assert.Equal(newStart, updated.StartTime);

        Assert.Equal(
            newStart.AddHours(1),
            updated.EndTime);
    }

    [Fact]
    public async Task CancelledAppointment_ReleasesAvailability()
    {
        var start = new DateTimeOffset(
            2026, 12, 10, 15, 0, 0,
            TimeSpan.Zero);

        var id = await CreateAppointmentAsync(start);

        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        const string url =
            "/api/v1/schedule" +
            "?date=2026-12-10&view=day";

        var before = await client
            .GetFromJsonAsync<ScheduleResponseDTO>(url);

        Assert.NotNull(before);

        Assert.Contains(
            before.TimeSlots,
            slot =>
                slot.StartTime == start &&
                !slot.IsAvailable);

        using (var scope =
            _fixture.Factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider
                .GetRequiredService<SalonKDbContext>();

            var appointment = await context.Appointments
                .SingleAsync(a => a.AppointmentId == id);

            appointment.Status =
                AppointmentStatus.Cancelled;

            await context.SaveChangesAsync();
        }

        var after = await client
            .GetFromJsonAsync<ScheduleResponseDTO>(url);

        Assert.NotNull(after);

        var cancelled = Assert.Single(
            after.Appointments,
            appointment =>
                appointment.AppointmentId == id.ToString());

        Assert.Equal(
            "Cancelled",
            cancelled.Status);

        var releasedSlots = after.TimeSlots
            .Where(slot =>
                slot.StartTime >= start &&
                slot.StartTime < start.AddHours(1))
            .ToList();

        Assert.Equal(4, releasedSlots.Count);

        Assert.All(releasedSlots, slot =>
            Assert.True(slot.IsAvailable));
    }

    [Fact]
    public async Task BlockedPeriod_DisablesAvailability()
    {
        var date = new DateOnly(2026, 12, 11);

        using (var scope =
            _fixture.Factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider
                .GetRequiredService<SalonKDbContext>();

            context.BlockedPeriods.Add(
                new BlockedPeriod
                {
                    BlockedPeriodId = Guid.NewGuid(),
                    StartDate = date,
                    EndDate = date,
                    Reason = "Integration test closure"
                });

            await context.SaveChangesAsync();
        }

        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var schedule = await client
            .GetFromJsonAsync<ScheduleResponseDTO>(
                "/api/v1/schedule" +
                "?date=2026-12-11&view=day");

        Assert.NotNull(schedule);

        Assert.DoesNotContain(
            schedule.TimeSlots,
            slot => slot.IsAvailable);

        Assert.Contains(
            schedule.TimeSlots,
            slot =>
                slot.UnavailabilityReason == "BLOCKED");
    }

    private async Task<Guid> CreateAppointmentAsync(
        DateTimeOffset start)
    {
        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var service = await context.Services
            .SingleAsync(s =>
                s.ServiceId == _fixture.ServiceId);

        var appointment = new Appointment
        {
            AppointmentId = Guid.NewGuid(),
            ClientId = _fixture.ClientId,
            StartTime = start,
            EndTime = start.AddHours(1),
            Status = AppointmentStatus.Confirmed,
            TotalPrice = 85,

            Services = new List<
                backend.Models.Services.Service>
            {
                service
            }
        };

        context.Appointments.Add(appointment);

        await context.SaveChangesAsync();

        return appointment.AppointmentId;
    }
}
