using System.Net;
using System.Net.Http.Json;
using backend.Data;
using backend.DTOs.AppointmentBooking.Appointment.Client;
using backend.Models.AppointmentBooking.Appointments;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// SLK-27: POST /api/v1/clients/{clientId}/appointments books an appointment
/// for the signed-in client (X-Test-Role: Client signs in as "test-client").
/// </summary>
public class BookAppointmentApiTests
    : IClassFixture<ScheduleIntegrationFixture>, IAsyncLifetime
{
    private static readonly TimeZoneInfo Salon =
        TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

    private readonly ScheduleIntegrationFixture _fixture;

    public BookAppointmentApiTests(ScheduleIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    public async Task InitializeAsync()
    {
        using var scope = _fixture.Factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();

        var client = await context.Clients.FirstAsync(c => c.ClientId == _fixture.ClientId);
        client.AuthUserId = "test-client";
        await context.SaveChangesAsync();
    }

    public Task DisposeAsync() => Task.CompletedTask;

    /// <summary>A Tuesday at least a week away, at the given salon time.</summary>
    private static DateTimeOffset NextTuesdayAt(int hour, int weeksAhead = 1)
    {
        var date = DateTime.UtcNow.Date.AddDays(7 * weeksAhead);
        while (date.DayOfWeek != DayOfWeek.Tuesday)
        {
            date = date.AddDays(1);
        }

        // Unspecified kind: a wall-clock time in Montréal, not UTC.
        var local = DateTime.SpecifyKind(date.AddHours(hour), DateTimeKind.Unspecified);
        return new DateTimeOffset(local, Salon.GetUtcOffset(local));
    }

    private string BookUrl => $"/api/v1/clients/{_fixture.ClientId.Value}/appointments";

    private BookAppointmentRequestDTO Request(DateTimeOffset start) => new()
    {
        ServiceIds = new List<string> { _fixture.ServiceId.Value.ToString() },
        StartTime = start,
        Notes = "Booked by the integration test"
    };

    private static async Task AssertCode(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        Assert.Equal(code, body!["code"]);
    }

    [Fact]
    public async Task Client_BooksAnAppointment_ItIsSavedAndShownAsTheirs()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");
        var start = NextTuesdayAt(10);

        var response = await http.PostAsJsonAsync(BookUrl, Request(start));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var booked = await response.Content.ReadFromJsonAsync<BookedAppointmentDTO>();
        Assert.Equal(start, booked!.StartTime);
        Assert.Equal(60, booked.DurationMinutes);
        Assert.Equal(85m, booked.TotalPrice);
        Assert.Equal("Booked", booked.Status);
        Assert.True(booked.ConfirmationSent);
        Assert.Equal("Makeup", Assert.Single(booked.Services).NameEn);

        using (var scope = _fixture.Factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
            var saved = await context.Appointments
                .Include(a => a.Services)
                .SingleAsync(a => a.AppointmentId == new AppointmentId(uint.Parse(booked.AppointmentId)));

            Assert.Equal(_fixture.ClientId, saved.ClientId);
            Assert.Equal(AppointmentStatus.Booked, saved.Status);
            Assert.Equal(_fixture.ServiceId, Assert.Single(saved.Services).ServiceId);
        }

        // In the salon schedule, the client sees it as theirs, not "unavailable".
        var date = DateOnly.FromDateTime(start.DateTime).ToString("yyyy-MM-dd");
        var schedule = await http.GetFromJsonAsync<ClientScheduleResponseDTO>(
            $"{BookUrl}?date={date}&view=day");

        var slot = schedule!.TimeSlots.Single(s => s.StartTime == start);
        Assert.Equal(ClientSlotStatus.Mine, slot.Status);
        Assert.Equal(booked.AppointmentId, slot.AppointmentId);
    }

    [Fact]
    public async Task Client_WithAnAppointment_CanBookAnother_ButNotAtAnOverlappingTime()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");
        var first = NextTuesdayAt(13, weeksAhead: 2);

        var response = await http.PostAsJsonAsync(BookUrl, Request(first));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var overlapping = await http.PostAsJsonAsync(BookUrl, Request(first.AddMinutes(30)));
        await AssertCode(overlapping, HttpStatusCode.Conflict, "TIME_UNAVAILABLE");

        var later = await http.PostAsJsonAsync(BookUrl, Request(first.AddHours(2)));
        Assert.Equal(HttpStatusCode.Created, later.StatusCode);
    }

    [Fact]
    public async Task BookableStarts_ListFreeTimes_AndDropOnesJustBooked()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");
        var start = NextTuesdayAt(15, weeksAhead: 4);
        var date = DateOnly.FromDateTime(start.DateTime).ToString("yyyy-MM-dd");
        var url = $"{BookUrl}/bookable-starts?date={date}&view=day&serviceIds={_fixture.ServiceId.Value}";

        var before = await http.GetFromJsonAsync<BookableStartsDTO>(url);
        Assert.Contains(before!.StartTimes, t => t == start);

        var booking = await http.PostAsJsonAsync(BookUrl, Request(start));
        Assert.Equal(HttpStatusCode.Created, booking.StatusCode);

        var after = await http.GetFromJsonAsync<BookableStartsDTO>(url);
        Assert.DoesNotContain(after!.StartTimes, t => t == start);
    }

    [Fact]
    public async Task BookableStarts_ForAnotherClient_IsForbidden()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var response = await http.GetAsync(
            $"/api/v1/clients/999999/appointments/bookable-starts?date=2030-01-08&serviceIds={_fixture.ServiceId.Value}");

        await AssertCode(response, HttpStatusCode.Forbidden, "ACCESS_DENIED");
    }

    [Fact]
    public async Task TwoBookingsForTheSameTimeAtOnce_OnlyOneWins()
    {
        using var first = _fixture.Factory.CreateRoleClient("Client");
        using var second = _fixture.Factory.CreateRoleClient("Owner");
        var start = NextTuesdayAt(14, weeksAhead: 6);

        // Sent together: both pass the checks, the save lets only one through.
        var responses = await Task.WhenAll(
            first.PostAsJsonAsync(BookUrl, Request(start)),
            second.PostAsJsonAsync(BookUrl, Request(start)));

        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.Created);
        var loser = Assert.Single(responses, r => r.StatusCode != HttpStatusCode.Created);
        await AssertCode(loser, HttpStatusCode.Conflict, "TIME_UNAVAILABLE");

        using var scope = _fixture.Factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        Assert.Equal(1, await context.Appointments.CountAsync(a => a.AppointmentStartTime == start.ToUniversalTime()));
    }

    [Fact]
    public async Task Client_CannotBookForAnotherClient()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var response = await http.PostAsJsonAsync(
            "/api/v1/clients/999999/appointments",
            Request(NextTuesdayAt(10, weeksAhead: 3)));

        await AssertCode(response, HttpStatusCode.Forbidden, "ACCESS_DENIED");
    }

    [Fact]
    public async Task Artist_CannotBook()
    {
        using var http = _fixture.Factory.CreateRoleClient("Artist");

        var response = await http.PostAsJsonAsync(BookUrl, Request(NextTuesdayAt(10, weeksAhead: 3)));

        await AssertCode(response, HttpStatusCode.Forbidden, "ACCESS_DENIED");
    }

    [Fact]
    public async Task Owner_BooksForAClient_AndSeesItInThatClientsSchedule()
    {
        using var http = _fixture.Factory.CreateRoleClient("Owner");
        var start = NextTuesdayAt(11, weeksAhead: 5);
        var date = DateOnly.FromDateTime(start.DateTime).ToString("yyyy-MM-dd");

        var starts = await http.GetFromJsonAsync<BookableStartsDTO>(
            $"{BookUrl}/bookable-starts?date={date}&view=day&serviceIds={_fixture.ServiceId.Value}");
        Assert.Contains(starts!.StartTimes, t => t == start);

        var response = await http.PostAsJsonAsync(BookUrl, Request(start));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        using (var scope = _fixture.Factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
            var booked = await response.Content.ReadFromJsonAsync<BookedAppointmentDTO>();
            var saved = await context.Appointments.SingleAsync(
                a => a.AppointmentId == new AppointmentId(uint.Parse(booked!.AppointmentId)));
            Assert.Equal(_fixture.ClientId, saved.ClientId);
        }

        var schedule = await http.GetFromJsonAsync<ClientScheduleResponseDTO>($"{BookUrl}?date={date}&view=day");
        Assert.Equal(ClientSlotStatus.Mine, schedule!.TimeSlots.Single(s => s.StartTime == start).Status);
    }

    [Fact]
    public async Task Owner_BookingForAnUnknownClient_IsNotFound()
    {
        using var http = _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.PostAsJsonAsync(
            "/api/v1/clients/999999/appointments",
            Request(NextTuesdayAt(10, weeksAhead: 5)));

        await AssertCode(response, HttpStatusCode.NotFound, "CLIENT_PROFILE_NOT_FOUND");
    }

    [Fact]
    public async Task UnknownService_IsRejected()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");
        var request = Request(NextTuesdayAt(10, weeksAhead: 3));
        request.ServiceIds = new List<string> { "999999" };

        var response = await http.PostAsJsonAsync(BookUrl, request);

        await AssertCode(response, HttpStatusCode.BadRequest, "SERVICE_NOT_FOUND");
    }

    [Fact]
    public async Task PastTime_IsRejected()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var response = await http.PostAsJsonAsync(
            BookUrl,
            Request(new DateTimeOffset(2026, 1, 6, 10, 0, 0, TimeSpan.FromHours(-5))));

        await AssertCode(response, HttpStatusCode.BadRequest, "INVALID_START_TIME");
    }
}
