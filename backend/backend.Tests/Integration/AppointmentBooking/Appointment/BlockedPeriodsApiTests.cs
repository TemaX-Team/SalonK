using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Data;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Scheduling;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// SLK-34 Manage appointment availability: /api/v1/blocked-periods against a real
/// database. Each test uses its own far-future dates so tests do not interfere.
/// </summary>
public class BlockedPeriodsApiTests(ScheduleIntegrationFixture fixture)
    : IClassFixture<ScheduleIntegrationFixture>
{
    private const string BlockedPeriodsPath = "/api/v1/blocked-periods";

    // AC1 + AC3: the owner blocks a range; it is listed and the owner schedule shows it as blocked.
    [Fact]
    public async Task Owner_BlocksRange_ListedAndShownAsBlockedInTheSchedule()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await http.PostAsJsonAsync(BlockedPeriodsPath, new
        {
            startDate = "2031-03-02",
            endDate = "2031-03-04",
            reason = "Vacances",
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await ReadAsync(response);
        var id = body.GetProperty("blockedPeriodId").GetUInt32();
        Assert.Equal("2031-03-02", body.GetProperty("startDate").GetString());
        Assert.Equal("2031-03-04", body.GetProperty("endDate").GetString());
        Assert.Equal(0, body.GetProperty("overlappingAppointments").GetArrayLength());

        var list = await ReadAsync(await http.GetAsync(BlockedPeriodsPath));
        Assert.Contains(list.EnumerateArray(), p => p.GetProperty("blockedPeriodId").GetUInt32() == id);

        var schedule = await ReadAsync(await http.GetAsync("/api/v1/schedule?date=2031-03-03&view=day"));
        Assert.Contains(
            schedule.GetProperty("timeSlots").EnumerateArray(),
            slot => slot.GetProperty("unavailabilityReason").GetString() == "BLOCKED");
    }

    // AC4: an appointment in the period -> 409 with the appointment, nothing stored;
    // confirmed -> stored, and the appointment is still booked.
    [Fact]
    public async Task Owner_PeriodWithAppointment_WarnsFirstThenStoresWithoutCancelling()
    {
        var appointmentId = await AddAppointmentAsync(new DateTimeOffset(2031, 4, 8, 15, 0, 0, TimeSpan.Zero));
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);

        var warned = await http.PostAsJsonAsync(BlockedPeriodsPath, new { startDate = "2031-04-07", endDate = "2031-04-09" });

        Assert.Equal(HttpStatusCode.Conflict, warned.StatusCode);
        var warning = await ReadAsync(warned);
        Assert.Equal("APPOINTMENTS_OVERLAP", warning.GetProperty("code").GetString());
        var listed = Assert.Single(warning.GetProperty("overlappingAppointments").EnumerateArray());
        Assert.Equal(appointmentId.ToString(), listed.GetProperty("appointmentId").GetString());
        Assert.False(await AnyBlockedAsync(new DateOnly(2031, 4, 8)));

        var confirmed = await http.PostAsJsonAsync(BlockedPeriodsPath, new
        {
            startDate = "2031-04-07",
            endDate = "2031-04-09",
            confirmOverlap = true,
        });

        Assert.Equal(HttpStatusCode.Created, confirmed.StatusCode);
        Assert.Equal(1, (await ReadAsync(confirmed)).GetProperty("overlappingAppointments").GetArrayLength());
        Assert.True(await AnyBlockedAsync(new DateOnly(2031, 4, 8)));
        Assert.Equal(AppointmentStatus.Booked, await AppointmentStatusAsync(appointmentId));
    }

    // AC5: removing the period makes the date available again.
    [Fact]
    public async Task Owner_RemovesPeriod_DateNoLongerBlocked()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);
        var created = await ReadAsync(await http.PostAsJsonAsync(BlockedPeriodsPath, new { startDate = "2031-05-06" }));
        var id = created.GetProperty("blockedPeriodId").GetUInt32();

        var removed = await http.DeleteAsync($"{BlockedPeriodsPath}/{id}");

        Assert.Equal(HttpStatusCode.NoContent, removed.StatusCode);
        Assert.False(await AnyBlockedAsync(new DateOnly(2031, 5, 6)));
        var schedule = await ReadAsync(await http.GetAsync("/api/v1/schedule?date=2031-05-06&view=day"));
        Assert.DoesNotContain(
            schedule.GetProperty("timeSlots").EnumerateArray(),
            slot => slot.GetProperty("unavailabilityReason").GetString() == "BLOCKED");

        var again = await http.DeleteAsync($"{BlockedPeriodsPath}/{id}");
        Assert.Equal(HttpStatusCode.NotFound, again.StatusCode);
        Assert.Equal("BLOCKED_PERIOD_NOT_FOUND", (await ReadAsync(again)).GetProperty("code").GetString());
    }

    // AC6: invalid dates leave availability unchanged.
    [Fact]
    public async Task Owner_PastDate_Returns400AndStoresNothing()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await http.PostAsJsonAsync(BlockedPeriodsPath, new { startDate = "2020-06-01", endDate = "2020-06-03" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("BLOCKED_PERIOD_IN_PAST", (await ReadAsync(response)).GetProperty("code").GetString());
        Assert.False(await AnyBlockedAsync(new DateOnly(2020, 6, 2)));
    }

    [Fact]
    public async Task Owner_EndBeforeStart_Returns400AndStoresNothing()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await http.PostAsJsonAsync(BlockedPeriodsPath, new { startDate = "2031-07-10", endDate = "2031-07-08" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.True((await ReadAsync(response)).GetProperty("errors").TryGetProperty("EndDate", out _));
        Assert.False(await AnyBlockedAsync(new DateOnly(2031, 7, 9)));
    }

    [Fact]
    public async Task Owner_AlreadyBlocked_Returns409()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);
        await http.PostAsJsonAsync(BlockedPeriodsPath, new { startDate = "2031-08-04", endDate = "2031-08-06" });

        var response = await http.PostAsJsonAsync(BlockedPeriodsPath, new { startDate = "2031-08-06", endDate = "2031-08-08" });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("BLOCKED_PERIOD_ALREADY_BLOCKED", (await ReadAsync(response)).GetProperty("code").GetString());
        Assert.False(await AnyBlockedAsync(new DateOnly(2031, 8, 8)));
    }

    [Fact]
    public async Task V2Route_Works()
    {
        using var http = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await http.GetAsync("/api/v2/blocked-periods");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Anonymous_Returns401()
    {
        using var http = fixture.Factory.CreateRoleClient();

        var response = await http.PostAsJsonAsync(BlockedPeriodsPath, new { startDate = "2031-09-01" });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False(await AnyBlockedAsync(new DateOnly(2031, 9, 1)));
    }

    [Theory]
    [InlineData(Roles.Client)]
    [InlineData(Roles.Artist)]
    public async Task NonOwner_Returns403(string role)
    {
        using var http = fixture.Factory.CreateRoleClient(role);

        var create = await http.PostAsJsonAsync(BlockedPeriodsPath, new { startDate = "2031-09-02" });
        var list = await http.GetAsync(BlockedPeriodsPath);

        Assert.Equal(HttpStatusCode.Forbidden, create.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, list.StatusCode);
        Assert.False(await AnyBlockedAsync(new DateOnly(2031, 9, 2)));
    }

    // AC2 + AC5 with SLK-27 booking: a client cannot book a blocked date, the booking
    // page offers no times that day, and the date can be booked again once unblocked.
    [Fact]
    public async Task Client_CannotBookABlockedDate_AndCanAgainOnceItIsRemoved()
    {
        await SignInFixtureClientAsTestClientAsync();
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);
        using var client = fixture.Factory.CreateRoleClient(Roles.Client);
        var bookUrl = $"/api/v1/clients/{fixture.ClientId.Value}/appointments";
        var startsUrl = $"{bookUrl}/bookable-starts?date=2031-10-14&view=day&serviceIds={fixture.ServiceId.Value}";
        // Tuesday, 10:00 in Montréal (daylight time).
        var booking = new
        {
            serviceIds = new[] { fixture.ServiceId.Value.ToString() },
            startTime = new DateTimeOffset(2031, 10, 14, 10, 0, 0, TimeSpan.FromHours(-4)),
        };

        Assert.NotEqual(0, (await ReadAsync(await client.GetAsync(startsUrl))).GetProperty("startTimes").GetArrayLength());

        var blocked = await ReadAsync(await owner.PostAsJsonAsync(BlockedPeriodsPath, new { startDate = "2031-10-14" }));
        var id = blocked.GetProperty("blockedPeriodId").GetUInt32();

        var refused = await client.PostAsJsonAsync(bookUrl, booking);
        Assert.Equal(HttpStatusCode.Conflict, refused.StatusCode);
        Assert.Equal("TIME_UNAVAILABLE", (await ReadAsync(refused)).GetProperty("code").GetString());
        Assert.Equal(0, (await ReadAsync(await client.GetAsync(startsUrl))).GetProperty("startTimes").GetArrayLength());

        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"{BlockedPeriodsPath}/{id}")).StatusCode);

        var booked = await client.PostAsJsonAsync(bookUrl, booking);
        Assert.Equal(HttpStatusCode.Created, booked.StatusCode);
    }

    // Race (review): a client books a day at the same moment the owner blocks it.
    // Both saves take the same database lock, so one waits for the other: exactly one
    // succeeds, whichever goes first. Repeated over several days to hit both orders.
    [Fact]
    public async Task BlockingAndBookingTheSameDayAtOnce_ExactlyOneSucceeds()
    {
        await SignInFixtureClientAsTestClientAsync();
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);
        using var client = fixture.Factory.CreateRoleClient(Roles.Client);
        var bookUrl = $"/api/v1/clients/{fixture.ClientId.Value}/appointments";
        var zone = TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

        for (var week = 0; week < 8; week++)
        {
            var day = new DateOnly(2032, 3, 2).AddDays(7 * week); // Tuesdays
            var local = day.ToDateTime(new TimeOnly(10, 0), DateTimeKind.Unspecified);
            var start = new DateTimeOffset(local, zone.GetUtcOffset(local));

            var blockTask = owner.PostAsJsonAsync(BlockedPeriodsPath, new { startDate = day.ToString("yyyy-MM-dd") });
            var bookTask = client.PostAsJsonAsync(bookUrl, new
            {
                serviceIds = new[] { fixture.ServiceId.Value.ToString() },
                startTime = start,
            });
            await Task.WhenAll(blockTask, bookTask);
            var blockResponse = await blockTask;
            var bookResponse = await bookTask;

            var blocked = blockResponse.StatusCode == HttpStatusCode.Created;
            var booked = bookResponse.StatusCode == HttpStatusCode.Created;
            Assert.True(blocked ^ booked, $"{day}: blocked={blocked}, booked={booked}");

            if (blocked)
            {
                Assert.Equal(HttpStatusCode.Conflict, bookResponse.StatusCode);
                Assert.Equal("TIME_UNAVAILABLE", (await ReadAsync(bookResponse)).GetProperty("code").GetString());
            }
            else
            {
                Assert.Equal(HttpStatusCode.Conflict, blockResponse.StatusCode);
                Assert.Equal("APPOINTMENTS_OVERLAP", (await ReadAsync(blockResponse)).GetProperty("code").GetString());
            }

            Assert.Equal(blocked, await AnyBlockedAsync(day));
        }
    }

    /// <summary>X-Test-Role: Client signs in as "test-client" (see BookAppointmentApiTests).</summary>
    private async Task SignInFixtureClientAsTestClientAsync()
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        var seeded = await db.Clients.SingleAsync(c => c.ClientId == fixture.ClientId);
        seeded.AuthUserId = "test-client";
        await db.SaveChangesAsync();
    }

    private async Task<uint> AddAppointmentAsync(DateTimeOffset startUtc)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        var appointment = new Appointment
        {
            ClientId = fixture.ClientId,
            AppointmentStartTime = startUtc,
            Duration = 60,
            Status = AppointmentStatus.Booked,
            TotalPrice = 85,
        };
        db.Appointments.Add(appointment);
        await db.SaveChangesAsync();
        return appointment.AppointmentId.Value;
    }

    private async Task<AppointmentStatus> AppointmentStatusAsync(uint id)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        return await db.Appointments
            .Where(a => a.AppointmentId == new AppointmentId(id))
            .Select(a => a.Status)
            .SingleAsync();
    }

    private async Task<bool> AnyBlockedAsync(DateOnly date)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        return await db.BlockedPeriods.AnyAsync(b => b.StartDate <= date && b.EndDate >= date);
    }

    private static async Task<JsonElement> ReadAsync(HttpResponseMessage response)
    {
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.Clone();
    }
}
