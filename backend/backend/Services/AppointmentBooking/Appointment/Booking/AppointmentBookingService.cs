using System.Security.Claims;
using backend.Authorization;
using backend.Services.ClientManagement.Waivers;
using backend.DTOs.AppointmentBooking.Appointment.Client;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Resource;
using backend.Models.ClientManagement;
using backend.Repositories.AppointmentBooking.Appointment;
using backend.Services.AppointmentBooking.Appointment.Scheduling;
using backend.Services.ArtistResourceRental.Reservation;
using backend.Services.ClientManagement;
using backend.Utils;
using AppointmentModel = backend.Models.AppointmentBooking.Appointments.Appointment;
using CatalogService = backend.Services.AppointmentBooking.Services.ServiceService;
using ClientModel = backend.Models.ClientManagement.Client;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;
using ServiceModel = backend.Models.AppointmentBooking.Services.Service;

namespace backend.Services.AppointmentBooking.Appointment.Booking;

/// <summary>
/// SLK-27 / UC02 Book appointment: checks the request, the time and the
/// chairs/beds the services need, then saves the appointment as Booked and
/// sends the confirmation. Payment is not part of this ticket.
/// Other contexts are reached through their services (clients, the service
/// catalogue, chair/bed occupancy); only appointments use a repository.
/// </summary>
public class AppointmentBookingService : IAppointmentBookingService
{
    private const int SlotMinutes = 15;
    private const int NotesMaxLength = 2000;

    private readonly IClientService _clientService;
    private readonly CatalogService _catalogService;
    private readonly IReservationService _reservationService;
    private readonly IAppointmentRepository _appointmentRepository;
    private readonly IBookingConfirmationSender _confirmationSender;
    private readonly WaiverSignatureService _waiverSignatureService;
    private readonly TimeProvider _timeProvider;

    public AppointmentBookingService(
        IClientService clientService,
        CatalogService catalogService,
        IReservationService reservationService,
        IAppointmentRepository appointmentRepository,
        IBookingConfirmationSender confirmationSender,
        WaiverSignatureService waiverSignatureService,
        TimeProvider? timeProvider = null)
    {
        _clientService = clientService;
        _catalogService = catalogService;
        _reservationService = reservationService;
        _appointmentRepository = appointmentRepository;
        _confirmationSender = confirmationSender;
        _waiverSignatureService = waiverSignatureService;
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    /// <summary>A request that passed every check that does not depend on the schedule.</summary>
    private sealed record ValidBooking(
        ClientModel Client,
        IReadOnlyList<ServiceModel> Services,
        DateTimeOffset Start,
        string? Notes)
    {
        public int DurationMinutes => Services.Sum(s => s.Duration.Duration);

        public DateTimeOffset End => Start.AddMinutes(DurationMinutes);

        public decimal TotalPrice => Services.Sum(s => s.Price.Amount);
    }

    public async Task<BookingResult> BookAsync(
        ClaimsPrincipal user,
        BookAppointmentRequestDTO request,
        string? clientId = null,
        CancellationToken cancellationToken = default)
    {
        var (booking, error) = await ValidateRequestAsync(user, request, clientId, cancellationToken);
        if (booking is null)
        {
            return BookingResult.Fail(error!);
        }

        if (!await IsTimeAvailableAsync(booking.Start, booking.End, cancellationToken))
        {
            return BookingResult.Fail(BookingErrorCodes.TimeUnavailable);
        }

        var resources = await PickResourcesAsync(booking, cancellationToken);
        if (resources is null)
        {
            return BookingResult.Fail(BookingErrorCodes.NoResourceAvailable);
        }

        var appointment = new AppointmentModel
        {
            ClientId = booking.Client.ClientId,
            Services = booking.Services.ToList(),
            Resources = resources,
            AppointmentStartTime = booking.Start.ToUniversalTime(),
            Duration = booking.DurationMinutes,
            BookedAt = _timeProvider.GetUtcNow(),
            Status = AppointmentStatus.Booked,
            Notes = booking.Notes,
            TotalPrice = booking.TotalPrice
        };

        // Someone else may have taken the time since the checks above.
        if (!await _appointmentRepository.TryAddAppointmentAsync(appointment, cancellationToken))
        {
            return BookingResult.Fail(BookingErrorCodes.TimeUnavailable);
        }

        var booked = ToBookedDTO(appointment, booking.Services);

        await _confirmationSender.SendAsync(booking.Client, booked, cancellationToken);
        booked.ConfirmationSent = true;

        return BookingResult.Ok(booked);
    }

    /// <summary>
    /// Who it is for, the client may book, the notes, the services and the
    /// start time. Returns the valid booking or the error code.
    /// </summary>
    private async Task<(ValidBooking? Booking, string? Error)> ValidateRequestAsync(
        ClaimsPrincipal user,
        BookAppointmentRequestDTO request,
        string? clientId,
        CancellationToken cancellationToken)
    {
        var client = await _clientService.FindClientToBookForAsync(user, clientId, cancellationToken);
        if (client is null)
        {
            return (null, ErrorCodes.ClientProfileNotFound);
        }

        if (client.Status == ClientStatus.Banned)
        {
            return (null, BookingErrorCodes.ClientCannotBook);
        }

        if (request.Notes is { Length: > NotesMaxLength })
        {
            return (null, BookingErrorCodes.NotesTooLong);
        }

        var (services, serviceError) = await LoadServicesAsync(request.ServiceIds, cancellationToken);
        if (serviceError is not null)
        {
            return (null, serviceError);
        }

        if (request.StartTime is not { } start || !IsValidStart(start))
        {
            return (null, BookingErrorCodes.InvalidStartTime);
        }

        // Fill out waiver: a client signs the current version of every waiver the
        // services require before booking. The owner books by phone, so the client
        // signs later from their profile.
        if (!user.IsInRole(Roles.Owner) &&
            (await _waiverSignatureService.GetUnsignedWaiversAsync(client.ClientId, services, cancellationToken)).Count > 0)
        {
            return (null, BookingErrorCodes.WaiversNotSigned);
        }

        var notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim();

        return (new ValidBooking(client, services, start, notes), null);
    }

    /// <summary>Loads each picked service once; unknown or inactive ones cannot be booked.</summary>
    private async Task<(IReadOnlyList<ServiceModel> Services, string? Error)> LoadServicesAsync(
        IReadOnlyCollection<string>? serviceIds,
        CancellationToken cancellationToken)
    {
        if (serviceIds is null || serviceIds.Count == 0)
        {
            return (Array.Empty<ServiceModel>(), BookingErrorCodes.ServicesRequired);
        }

        var services = new List<ServiceModel>();

        foreach (var rawId in serviceIds.Distinct())
        {
            if (!uint.TryParse(rawId, out var value) || value == 0)
            {
                return (Array.Empty<ServiceModel>(), BookingErrorCodes.ServiceNotFound);
            }

            // Only active services (the catalogue treats inactive ones as not found).
            var service = await _catalogService.GetServiceDetailsAsync(new ServiceId(value), cancellationToken);
            if (service is null)
            {
                return (Array.Empty<ServiceModel>(), BookingErrorCodes.ServiceNotFound);
            }

            services.Add(service);
        }

        return (services, null);
    }

    /// <summary>In the future and on a 15-minute slot, in salon time.</summary>
    private bool IsValidStart(DateTimeOffset start)
    {
        if (start == default || start <= _timeProvider.GetUtcNow())
        {
            return false;
        }

        var local = SalonTime.ToSalonTime(start);

        return local.Second == 0 &&
               local.Millisecond == 0 &&
               local.Minute % SlotMinutes == 0;
    }

    /// <summary>
    /// Every 15-minute slot of the appointment must be open, not blocked and not
    /// booked, using the same rules as the schedules (ScheduleAvailabilityCalculator).
    /// </summary>
    private async Task<bool> IsTimeAvailableAsync(
        DateTimeOffset start,
        DateTimeOffset end,
        CancellationToken cancellationToken)
    {
        var appointments = await _appointmentRepository.GetAppointmentsAsync(start, end, cancellationToken);
        var blockedPeriods = await _appointmentRepository.GetBlockedPeriodsAsync(start, end, cancellationToken);

        var slots = ScheduleAvailabilityCalculator.Calculate(start, end, appointments, blockedPeriods);

        return slots.Count > 0 && slots.All(s => s.IsAvailable);
    }

    private static List<ResourceType> NeededTypes(IReadOnlyList<ServiceModel> services) =>
        services.SelectMany(s => s.resourceNeeded).Distinct().ToList();

    /// <summary>
    /// One free chair/bed for each resource type the services need, so artists
    /// cannot reserve it meanwhile (SLK-35). Null when one has nothing free.
    /// </summary>
    private async Task<List<ResourceModel>?> PickResourcesAsync(
        ValidBooking booking,
        CancellationToken cancellationToken)
    {
        var neededTypes = NeededTypes(booking.Services);
        if (neededTypes.Count == 0)
        {
            return new List<ResourceModel>();
        }

        var occupancy = await _reservationService.GetResourceOccupancyAsync(
            booking.Start.UtcDateTime, booking.End.UtcDateTime, cancellationToken);

        return occupancy.FindFree(neededTypes, booking.Start, booking.End);
    }

    /// <summary>
    /// Every start time in the week (or day) where the chosen services can
    /// really be booked: the same checks as BookAsync (opening hours, blocked
    /// days, other appointments, and a free chair/bed for each service), so the
    /// booking page only offers times that will be accepted.
    /// </summary>
    public async Task<BookableStartsResult> GetBookableStartsAsync(
        ClaimsPrincipal user,
        IReadOnlyCollection<string>? serviceIds,
        DateOnly date,
        string view,
        string? clientId = null,
        CancellationToken cancellationToken = default)
    {
        var client = await _clientService.FindClientToBookForAsync(user, clientId, cancellationToken);
        if (client is null)
        {
            return BookableStartsResult.Fail(ErrorCodes.ClientProfileNotFound);
        }

        var (services, serviceError) = await LoadServicesAsync(serviceIds, cancellationToken);
        if (serviceError is not null)
        {
            return BookableStartsResult.Fail(serviceError);
        }

        var (startDate, endDate) = SalonTime.GetDateRange(date, view);
        var rangeStart = SalonTime.StartOfDay(startDate);
        var rangeEnd = SalonTime.StartOfDay(endDate.AddDays(1));
        var duration = TimeSpan.FromMinutes(services.Sum(s => s.Duration.Duration));

        var appointments = await _appointmentRepository.GetAppointmentsAsync(rangeStart, rangeEnd, cancellationToken);
        var blockedPeriods = await _appointmentRepository.GetBlockedPeriodsAsync(rangeStart, rangeEnd, cancellationToken);

        var slots = ScheduleAvailabilityCalculator.Calculate(rangeStart, rangeEnd, appointments, blockedPeriods)
            .OrderBy(s => s.StartTime)
            .ToList();

        var available = slots
            .Where(s => s.IsAvailable)
            .Select(s => s.StartTime.UtcTicks)
            .ToHashSet();

        var neededTypes = NeededTypes(services);
        var occupancy = neededTypes.Count == 0
            ? ResourceOccupancy.None
            : await _reservationService.GetResourceOccupancyAsync(
                rangeStart.UtcDateTime, rangeEnd.UtcDateTime, cancellationToken);

        var now = _timeProvider.GetUtcNow();
        var starts = new List<DateTimeOffset>();

        foreach (var slot in slots)
        {
            var start = slot.StartTime;
            var end = start + duration;

            if (start <= now || !slot.IsAvailable || !FitsInFreeSlots(start, end, available))
            {
                continue;
            }

            if (neededTypes.Count == 0 || occupancy.FindFree(neededTypes, start, end) is not null)
            {
                starts.Add(start);
            }
        }

        return BookableStartsResult.Ok(starts);
    }

    private static bool FitsInFreeSlots(DateTimeOffset start, DateTimeOffset end, HashSet<long> available)
    {
        for (var t = start; t < end; t = t.AddMinutes(SlotMinutes))
        {
            if (!available.Contains(t.UtcTicks))
            {
                return false;
            }
        }

        return true;
    }

    private static BookedAppointmentDTO ToBookedDTO(
        AppointmentModel appointment,
        IReadOnlyList<ServiceModel> services) => new()
    {
        AppointmentId = appointment.AppointmentId.Value.ToString(),
        StartTime = SalonTime.ToSalonTime(appointment.AppointmentStartTime),
        EndTime = SalonTime.ToSalonTime(appointment.AppointmentEndTime),
        DurationMinutes = (int)appointment.Duration,
        TotalPrice = appointment.TotalPrice,
        Status = appointment.Status.ToString(),
        Notes = appointment.Notes,
        Services = services.Select(s => new BookedServiceDTO
        {
            ServiceId = s.ServiceId.Value.ToString(),
            NameFr = s.NameFr,
            NameEn = s.NameEn,
            DurationMinutes = s.Duration.Duration,
            Price = s.Price.Amount
        }).ToList()
    };
}
