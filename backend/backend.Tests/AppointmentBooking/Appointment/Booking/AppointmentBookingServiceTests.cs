using System.Security.Claims;
using backend.Authorization;
using backend.DTOs.AppointmentBooking.Appointment.Client;
using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.DTOs.AppointmentBooking.Services;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Scheduling;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using backend.Models.ClientManagement;
using backend.Services.AppointmentBooking.Appointment.Booking;
using backend.Services.AppointmentBooking.Services;
using backend.Services.ArtistResourceRental.Reservation;
using backend.Services.ClientManagement;
using backend.Models.ClientManagement.Waivers;
using backend.Services.ClientManagement.Waivers;
using backend.Tests.TestDoubles;
using AppointmentModel = backend.Models.AppointmentBooking.Appointments.Appointment;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;
using backend.Services.ArtistResourceRental.Resource;
using backend.Services.ArtistResourceRental.Artist;
using backend.Services.AppointmentBooking.Appointment.Scheduling;

namespace backend.Tests.Services;

/// <summary>SLK-27: a client books an appointment (UC02, without payment).</summary>
public class AppointmentBookingServiceTests
{
    private static readonly TimeSpan Est = TimeSpan.FromHours(-5);

    // Tuesday 8 December 2026, salon time; "now" is the Monday before.
    private static readonly DateOnly Tuesday = new(2026, 12, 8);

    private static readonly string[] ManicureAndPedicure = { "Manicure", "Pedicure" };
    private static readonly string[] UnknownServiceIds = { "99" };

    private readonly TestClientRepository _clients = new();
    private readonly TestServiceRepository _services = new();
    private readonly TestAppointmentRepository _appointments = new();
    private readonly TestResourceRepository _resources = new();
    private readonly TestReservationRepository _reservations = new();
    private readonly TestBookingConfirmationSender _confirmations = new();
    private readonly InMemoryWaiverSignatureRepository _signatures = new();
    private readonly AppointmentBookingService _booking;

    // Fill out waiver: lash extensions (service 10) require the lash waiver, whose
    // current version is 2 (version ids 11 and 12).
    private readonly Waiver _lashWaiver = InMemoryWaiverRepository.Waiver(1, "Cils", versions: 2);
    private readonly Service _lashExtensions =
        MakeService(10, "Extensions de cils", "Eyelash extensions", 60, 120m, ResourceType.Bed);

    private readonly Client _maria = new()
    {
        ClientId = new ClientId(1),
        FullName = "Maria Garcia",
        PhoneNumber = "514-555-0105",
        AuthUserId = "auth0|maria"
    };

    private static readonly Service Manicure = MakeService(1, "Manucure", "Manicure", 45, 50m, ResourceType.Chair);
    private static readonly Service Pedicure = MakeService(2, "Pédicure", "Pedicure", 60, 65m, ResourceType.Chair);
    private static readonly Service Facial = MakeService(3, "Soin du visage", "Facial", 30, 40m, ResourceType.Bed);

    public AppointmentBookingServiceTests()
    {
        _clients.Clients.Add(_maria);
        _services.Services.AddRange(new[] { Manicure, Pedicure, Facial });
        _resources.Resources.Add(MakeResource(1, ResourceType.Chair));
        _resources.Resources.Add(MakeResource(2, ResourceType.Bed));

        _lashExtensions.RequiredWaivers.Add(_lashWaiver);
        _services.Services.Add(_lashExtensions);

        var clock = new FixedTimeProvider(new DateTimeOffset(2026, 12, 7, 12, 0, 0, Est));
        var waivers = new InMemoryWaiverRepository(_lashWaiver);
        var catalog = new ServiceService(_services, waivers);

        // Other contexts through their real services, over in-memory repositories.
        _booking = new AppointmentBookingService(
            new ClientService(_clients, new ClientReportQueryService(new TestClientReportRepository())),
            catalog,
            new ReservationService(
                _reservations,
                new ResourceService(_resources),
                new ArtistService(new TestArtistRepository()),
                new AppointmentService(_appointments)),
            _appointments,
            _confirmations,
            new WaiverSignatureService(_signatures, waivers, catalog, _clients, clock),
            clock);
    }

    private static Service MakeService(uint id, string fr, string en, int minutes, decimal price, ResourceType needs) => new()
    {
        ServiceId = new ServiceId(id),
        NameFr = fr,
        NameEn = en,
        Duration = new ServiceDuration(minutes),
        Price = new ServicePrice(price),
        resourceNeeded = new List<ResourceType> { needs }
    };

    private static ResourceModel MakeResource(uint id, ResourceType type) => new()
    {
        resourceId = new ResourceId(id),
        resourceType = type,
        availabilityStatus = ResourceAvailabilityStatus.Available
    };

    private static DateTimeOffset At(DateOnly date, int hour, int minute = 0) =>
        new(date.ToDateTime(new TimeOnly(hour, minute)), Est);

    private static ClaimsPrincipal ClientUser(string sub = "auth0|maria") =>
        new(new ClaimsIdentity(
            new[] { new Claim("sub", sub), new Claim(ClaimTypes.Role, Roles.Client) },
            "Test"));

    private static BookAppointmentRequestDTO Request(DateTimeOffset start, params uint[] serviceIds) => new()
    {
        ServiceIds = serviceIds.Select(id => id.ToString()).ToList(),
        StartTime = start
    };

    private Task<BookingResult> Book(DateTimeOffset start, params uint[] serviceIds) =>
        _booking.BookAsync(ClientUser(), Request(start, serviceIds));

    [Fact]
    public async Task Books_several_services_with_summed_duration_and_price()
    {
        var result = await Book(At(Tuesday, 10), 1, 2);

        Assert.True(result.Succeeded);
        var booked = result.Appointment!;
        Assert.Equal(105, booked.DurationMinutes);
        Assert.Equal(115m, booked.TotalPrice);
        Assert.Equal(At(Tuesday, 10), booked.StartTime);
        Assert.Equal(At(Tuesday, 11, 45), booked.EndTime);
        Assert.Equal("Booked", booked.Status);
        Assert.Equal(ManicureAndPedicure, booked.Services.Select(s => s.NameEn));

        var saved = Assert.Single(_appointments.Added);
        Assert.Equal(_maria.ClientId, saved.ClientId);
        Assert.Equal(AppointmentStatus.Booked, saved.Status);
        Assert.Equal(2, saved.Services.Count);
    }

    [Fact]
    public async Task Refuses_when_someone_else_took_the_time_while_saving()
    {
        // Two clients pick the same time: the save re-checks and only one wins.
        _appointments.SimulateTakenMeanwhile = true;

        var result = await Book(At(Tuesday, 10), 1);

        Assert.Equal(BookingErrorCodes.TimeUnavailable, result.ErrorCode);
        Assert.Empty(_confirmations.Sent);
    }

    [Fact]
    public async Task Sends_the_confirmation_once_saved()
    {
        var result = await Book(At(Tuesday, 10), 1);

        Assert.True(result.Appointment!.ConfirmationSent);
        var sent = Assert.Single(_confirmations.Sent);
        Assert.Same(_maria, sent.Client);
        Assert.Equal(result.Appointment.AppointmentId, sent.Appointment.AppointmentId);
    }

    [Fact]
    public async Task Picks_one_resource_per_needed_type()
    {
        await Book(At(Tuesday, 10), 1, 2, 3);

        var saved = Assert.Single(_appointments.Added);
        Assert.Equal(
            new[] { ResourceType.Chair, ResourceType.Bed },
            saved.Resources.Select(r => r.resourceType));
    }

    [Fact]
    public async Task Client_with_an_appointment_can_book_another()
    {
        _appointments.Appointments.Add(Existing(At(Tuesday, 9), 45));

        var result = await Book(At(Tuesday, 13), 1);

        Assert.True(result.Succeeded);
    }

    [Fact]
    public async Task Rejects_a_time_that_overlaps_another_appointment()
    {
        _appointments.Appointments.Add(Existing(At(Tuesday, 10, 30), 30));

        var result = await Book(At(Tuesday, 10), 1);

        Assert.Equal(BookingErrorCodes.TimeUnavailable, result.ErrorCode);
        Assert.Empty(_appointments.Added);
        Assert.Empty(_confirmations.Sent);
    }

    [Fact]
    public async Task Rejects_a_time_running_past_closing()
    {
        // 17:30 + 45 min ends after 18:00.
        var result = await Book(At(Tuesday, 17, 30), 1);

        Assert.Equal(BookingErrorCodes.TimeUnavailable, result.ErrorCode);
    }

    [Fact]
    public async Task Rejects_a_closed_day()
    {
        // Monday 14 December: the salon is closed on Mondays.
        var result = await Book(At(new DateOnly(2026, 12, 14), 10), 1);

        Assert.Equal(BookingErrorCodes.TimeUnavailable, result.ErrorCode);
    }

    [Fact]
    public async Task Rejects_a_blocked_period()
    {
        _appointments.BlockedPeriods.Add(new BlockedPeriod
        {
            StartDate = Tuesday,
            EndDate = Tuesday,
            Reason = "Holiday"
        });

        var result = await Book(At(Tuesday, 10), 1);

        Assert.Equal(BookingErrorCodes.TimeUnavailable, result.ErrorCode);
    }

    [Theory]
    [InlineData(10, 10)]
    [InlineData(10, 7)]
    public async Task Rejects_a_start_off_the_15_minute_grid(int hour, int minute)
    {
        var result = await Book(At(Tuesday, hour, minute), 1);

        Assert.Equal(BookingErrorCodes.InvalidStartTime, result.ErrorCode);
    }

    [Fact]
    public async Task Rejects_a_start_in_the_past()
    {
        var result = await Book(At(new DateOnly(2026, 12, 5), 10), 1);

        Assert.Equal(BookingErrorCodes.InvalidStartTime, result.ErrorCode);
    }

    [Fact]
    public async Task Requires_at_least_one_service()
    {
        var result = await Book(At(Tuesday, 10));

        Assert.Equal(BookingErrorCodes.ServicesRequired, result.ErrorCode);
    }

    [Theory]
    [InlineData("99")]
    [InlineData("abc")]
    [InlineData("0")]
    public async Task Rejects_unknown_services(string serviceId)
    {
        var request = new BookAppointmentRequestDTO
        {
            ServiceIds = new List<string> { serviceId },
            StartTime = At(Tuesday, 10)
        };

        var result = await _booking.BookAsync(ClientUser(), request);

        Assert.Equal(BookingErrorCodes.ServiceNotFound, result.ErrorCode);
    }

    [Fact]
    public async Task Rejects_an_inactive_service()
    {
        _services.Services.Add(new Service
        {
            ServiceId = new ServiceId(4),
            NameFr = "Ancien",
            NameEn = "Old",
            Duration = new ServiceDuration(30),
            Price = new ServicePrice(20),
            Active = false
        });

        var result = await Book(At(Tuesday, 10), 4);

        Assert.Equal(BookingErrorCodes.ServiceNotFound, result.ErrorCode);
    }

    // OWN-SLK-75: the edited service can be chosen when booking, with its new duration and price.
    [Fact]
    public async Task Books_an_edited_service_with_its_new_duration_and_price()
    {
        _services.Services.Add(MakeService(5, "Cils", "Lashes", 60, 80m, ResourceType.Bed));
        await new ServiceService(_services, new InMemoryWaiverRepository()).UpdateServiceAsync(
            new ServiceId(5),
            new CreateServiceDTO
            {
                NameFr = "Cils volume",
                NameEn = "Volume lashes",
                Duration = 90,
                Price = 110m,
                ResourcesNeeded = [ResourceType.Bed],
            });

        var result = await Book(At(Tuesday, 10), 5);

        Assert.True(result.Succeeded);
        Assert.Equal(90, result.Appointment!.DurationMinutes);
        Assert.Equal(110m, result.Appointment.TotalPrice);
    }

    // OWN-SLK-75: once the owner deactivates a service, clients cannot book it.
    [Fact]
    public async Task Rejects_a_service_the_owner_deactivated()
    {
        _services.Services.Add(MakeService(5, "Cils", "Lashes", 60, 80m, ResourceType.Bed));
        await new ServiceService(_services, new InMemoryWaiverRepository()).DeactivateServiceAsync(new ServiceId(5));

        var result = await Book(At(Tuesday, 10), 5);

        Assert.Equal(BookingErrorCodes.ServiceNotFound, result.ErrorCode);
    }

    [Fact]
    public async Task Rejects_when_every_chair_is_reserved_by_an_artist()
    {
        _reservations.Reservations.Add(new Reservation
        {
            artistId = new ArtistId(1),
            resourceId = new ResourceId(1),
            reservationDateTime = At(Tuesday, 9).UtcDateTime,
            endDateTime = At(Tuesday, 12).UtcDateTime,
            status = ReservationStatus.Active
        });

        var result = await Book(At(Tuesday, 10), 1);

        Assert.Equal(BookingErrorCodes.NoResourceAvailable, result.ErrorCode);
    }

    [Fact]
    public async Task Skips_an_unavailable_resource_and_uses_another()
    {
        _resources.Resources[0].availabilityStatus = ResourceAvailabilityStatus.Unavailable;
        _resources.Resources.Add(MakeResource(3, ResourceType.Chair));

        var result = await Book(At(Tuesday, 10), 1);

        Assert.True(result.Succeeded);
        Assert.Equal(new ResourceId(3), Assert.Single(_appointments.Added[0].Resources).resourceId);
    }

    [Fact]
    public async Task Rejects_a_banned_client()
    {
        _maria.Status = ClientStatus.Banned;

        var result = await Book(At(Tuesday, 10), 1);

        Assert.Equal(BookingErrorCodes.ClientCannotBook, result.ErrorCode);
    }

    [Fact]
    public async Task Rejects_a_user_without_a_client_profile()
    {
        var result = await _booking.BookAsync(ClientUser("auth0|nobody"), Request(At(Tuesday, 10), 1));

        Assert.Equal(ErrorCodes.ClientProfileNotFound, result.ErrorCode);
    }

    [Fact]
    public async Task Rejects_notes_over_2000_characters()
    {
        var request = Request(At(Tuesday, 10), 1);
        request.Notes = new string('a', 2001);

        var result = await _booking.BookAsync(ClientUser(), request);

        Assert.Equal(BookingErrorCodes.NotesTooLong, result.ErrorCode);
    }

    private void ReserveChairForArtist(int fromHour, int toHour) =>
        _reservations.Reservations.Add(new Reservation
        {
            artistId = new ArtistId(1),
            resourceId = new ResourceId(1),
            reservationDateTime = At(Tuesday, fromHour).UtcDateTime,
            endDateTime = At(Tuesday, toHour).UtcDateTime,
            status = ReservationStatus.Active
        });

    private async Task<IReadOnlyList<DateTimeOffset>> BookableStarts(params string[] serviceIds)
    {
        var result = await _booking.GetBookableStartsAsync(ClientUser(), serviceIds, Tuesday, "day");
        Assert.Null(result.ErrorCode);
        return result.StartTimes!;
    }

    [Fact]
    public async Task BookableStarts_FitBeforeClosingAndOtherAppointments()
    {
        _appointments.Appointments.Add(Existing(At(Tuesday, 10, 30), 30));

        var starts = await BookableStarts("1"); // 45 minutes

        Assert.Equal(At(Tuesday, 9), starts[0]);
        Assert.Contains(At(Tuesday, 9, 45), starts);
        Assert.DoesNotContain(At(Tuesday, 10), starts);      // would run into 10:30
        Assert.DoesNotContain(At(Tuesday, 10, 30), starts);  // taken
        Assert.Contains(At(Tuesday, 11), starts);
        Assert.Equal(At(Tuesday, 17, 15), starts[^1]);       // ends at 18:00
    }

    [Fact]
    public async Task BookableStarts_SkipTimesWhenTheChairIsReservedByAnArtist()
    {
        ReserveChairForArtist(12, 13);

        var starts = await BookableStarts("1"); // manicure needs the chair

        Assert.Contains(At(Tuesday, 11, 15), starts);
        Assert.DoesNotContain(At(Tuesday, 11, 30), starts); // 11:30–12:15 overlaps
        Assert.DoesNotContain(At(Tuesday, 12), starts);
        Assert.DoesNotContain(At(Tuesday, 12, 45), starts);
        Assert.Contains(At(Tuesday, 13), starts);
    }

    [Fact]
    public async Task BookableStarts_MatchWhatBookingAccepts()
    {
        ReserveChairForArtist(12, 13);

        var starts = await BookableStarts("1");

        Assert.DoesNotContain(At(Tuesday, 12), starts);
        Assert.Equal(BookingErrorCodes.NoResourceAvailable, (await Book(At(Tuesday, 12), 1)).ErrorCode);

        Assert.Contains(At(Tuesday, 13), starts);
        Assert.True((await Book(At(Tuesday, 13), 1)).Succeeded);
    }

    [Fact]
    public async Task BookableStarts_OnlyCheckTheResourceTheServicesNeed()
    {
        ReserveChairForArtist(12, 13);

        var starts = await BookableStarts("3"); // facial needs the bed

        Assert.Contains(At(Tuesday, 12), starts);
    }

    [Fact]
    public async Task BookableStarts_RejectUnknownServices()
    {
        var result = await _booking.GetBookableStartsAsync(ClientUser(), UnknownServiceIds, Tuesday, "day");

        Assert.Equal(BookingErrorCodes.ServiceNotFound, result.ErrorCode);
    }

    // ---- Fill out waiver: a client cannot book until the waivers are signed ----

    private void MariaSigned(int lashWaiverVersion) =>
        _signatures.TryAddAsync(InMemoryWaiverSignatureRepository.Signature(
            _maria.ClientId,
            _lashWaiver.Versions.Single(v => v.VersionNumber == lashWaiverVersion),
            new DateTimeOffset(2026, 12, 1, 12, 0, 0, Est))).Wait();

    [Fact]
    public async Task Client_cannot_book_a_service_whose_waiver_they_have_not_signed()
    {
        var result = await Book(At(Tuesday, 10), 10);

        Assert.Equal(BookingErrorCodes.WaiversNotSigned, result.ErrorCode);
        Assert.Empty(_appointments.Added);
        Assert.Empty(_confirmations.Sent);
    }

    [Fact]
    public async Task Client_who_signed_the_current_version_books_without_signing_again()
    {
        MariaSigned(lashWaiverVersion: 2);

        var first = await Book(At(Tuesday, 10), 10);
        var second = await Book(At(Tuesday, 14), 1, 10);

        Assert.True(first.Succeeded);
        Assert.True(second.Succeeded);
        Assert.Equal(2, _appointments.Added.Count);
    }

    // The owner saved version 2 after Maria signed version 1.
    [Fact]
    public async Task Client_who_signed_only_an_older_version_must_sign_again()
    {
        MariaSigned(lashWaiverVersion: 1);

        var result = await Book(At(Tuesday, 10), 10);

        Assert.Equal(BookingErrorCodes.WaiversNotSigned, result.ErrorCode);
        Assert.Empty(_appointments.Added);
    }

    [Fact]
    public async Task Services_without_waivers_are_booked_as_before()
    {
        var result = await Book(At(Tuesday, 10), 1);

        Assert.True(result.Succeeded);
    }

    // The owner books by phone: the client signs later from their profile.
    [Fact]
    public async Task Owner_can_book_a_service_whose_waiver_the_client_has_not_signed()
    {
        var result = await _booking.BookAsync(OwnerUser(), Request(At(Tuesday, 10), 10), clientId: "1");

        Assert.True(result.Succeeded);
        Assert.Single(_appointments.Added);
        // Nothing is signed for the client: only the client can sign.
        Assert.Empty(_signatures.Added);
    }

    [Fact]
    public void WaiversNotSigned_code()
    {
        Assert.Equal("WAIVERS_NOT_SIGNED", BookingErrorCodes.WaiversNotSigned);
    }

    private static ClaimsPrincipal OwnerUser() =>
        new(new ClaimsIdentity(
            new[] { new Claim("sub", "auth0|owner"), new Claim(ClaimTypes.Role, Roles.Owner) },
            "Test"));

    [Fact]
    public async Task Owner_BooksForAClient_ByTheirId()
    {
        var result = await _booking.BookAsync(OwnerUser(), Request(At(Tuesday, 10), 1), clientId: "1");

        Assert.True(result.Succeeded);
        Assert.Equal(_maria.ClientId, Assert.Single(_appointments.Added).ClientId);
        Assert.Same(_maria, Assert.Single(_confirmations.Sent).Client);
    }

    [Theory]
    [InlineData("999")]
    [InlineData("abc")]
    [InlineData(null)]
    public async Task Owner_BookingForAnUnknownClient_IsRefused(string? clientId)
    {
        var result = await _booking.BookAsync(OwnerUser(), Request(At(Tuesday, 10), 1), clientId);

        Assert.Equal(ErrorCodes.ClientProfileNotFound, result.ErrorCode);
        Assert.Empty(_appointments.Added);
    }

    [Fact]
    public async Task Owner_CannotBookForABannedClient()
    {
        _maria.Status = ClientStatus.Banned;

        var result = await _booking.BookAsync(OwnerUser(), Request(At(Tuesday, 10), 1), clientId: "1");

        Assert.Equal(BookingErrorCodes.ClientCannotBook, result.ErrorCode);
    }

    [Fact]
    public async Task Owner_SeesTheSameBookableTimesForTheClient()
    {
        ReserveChairForArtist(12, 13);

        var forClient = await BookableStarts("1");
        var forOwner = await _booking.GetBookableStartsAsync(OwnerUser(), new[] { "1" }, Tuesday, "day", clientId: "1");

        Assert.Equal(forClient, forOwner.StartTimes);
    }

    [Fact]
    public async Task AClient_BooksForThemselves_WhateverIdIsPassed()
    {
        // The controller already refuses other ids (403); the service never
        // lets a client act as someone else.
        var result = await _booking.BookAsync(ClientUser(), Request(At(Tuesday, 10), 1), clientId: "999");

        Assert.Equal(_maria.ClientId, Assert.Single(_appointments.Added).ClientId);
        Assert.True(result.Succeeded);
    }

    private static AppointmentDetailsDTO Existing(DateTimeOffset start, int minutes) => new()
    {
        AppointmentId = "50",
        ClientName = "Someone Else",
        StartTime = start,
        EndTime = start.AddMinutes(minutes),
        Status = AppointmentStatus.Booked.ToString(),
        DurationMinutes = minutes
    };
}

/// <summary>A clock stopped at one moment, so "in the past" is predictable.</summary>
internal sealed class FixedTimeProvider : TimeProvider
{
    private readonly DateTimeOffset _now;

    public FixedTimeProvider(DateTimeOffset now) => _now = now;

    public override DateTimeOffset GetUtcNow() => _now.ToUniversalTime();
}
