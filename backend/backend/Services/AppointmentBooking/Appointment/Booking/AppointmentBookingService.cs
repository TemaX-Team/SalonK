using System.Security.Claims;
using backend.Authorization;
using backend.DTOs.AppointmentBooking.Appointment.Client;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using backend.Models.ClientManagement;
using backend.Repositories.AppointmentBooking.Appointment;
using backend.Repositories.AppointmentBooking.Services;
using backend.Repositories.ArtistResourceRental.Reservation;
using backend.Repositories.ArtistResourceRental.Resource;
using backend.Repositories.ClientManagement;
using backend.Services.AppointmentBooking.Appointment.Scheduling;
using backend.Utils;
using AppointmentModel = backend.Models.AppointmentBooking.Appointments.Appointment;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;
using ClientModel = backend.Models.ClientManagement.Client;
using ServiceModel = backend.Models.AppointmentBooking.Services.Service;

namespace backend.Services.AppointmentBooking.Appointment.Booking;

/// <summary>
/// SLK-27 / UC02 Book appointment: checks the services, the time and the chairs/beds
/// the services need, then saves the appointment as Booked and sends the confirmation.
/// Payment is not part of this ticket.
/// </summary>
public class AppointmentBookingService : IAppointmentBookingService
{
    private const int SlotMinutes = 15;
    private const int NotesMaxLength = 2000;

    private readonly IClientRepository _clientRepository;
    private readonly IServiceRepository _serviceRepository;
    private readonly IAppointmentRepository _appointmentRepository;
    private readonly IResourceRepository _resourceRepository;
    private readonly IReservationRepository _reservationRepository;
    private readonly IBookingConfirmationSender _confirmationSender;
    private readonly TimeProvider _timeProvider;

    public AppointmentBookingService(
        IClientRepository clientRepository,
        IServiceRepository serviceRepository,
        IAppointmentRepository appointmentRepository,
        IResourceRepository resourceRepository,
        IReservationRepository reservationRepository,
        IBookingConfirmationSender confirmationSender,
        TimeProvider? timeProvider = null)
    {
        _clientRepository = clientRepository;
        _serviceRepository = serviceRepository;
        _appointmentRepository = appointmentRepository;
        _resourceRepository = resourceRepository;
        _reservationRepository = reservationRepository;
        _confirmationSender = confirmationSender;
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    public async Task<BookingResult> BookAsync(
        ClaimsPrincipal user,
        BookAppointmentRequestDTO request,
        CancellationToken cancellationToken = default)
    {
        var client = await FindSignedInClientAsync(user, cancellationToken);
        if (client is null)
        {
            return BookingResult.Fail(ErrorCodes.ClientProfileNotFound);
        }

        if (client.Status == ClientStatus.Banned)
        {
            return BookingResult.Fail(BookingErrorCodes.ClientCannotBook);
        }

        if (request.Notes is { Length: > NotesMaxLength })
        {
            return BookingResult.Fail(BookingErrorCodes.NotesTooLong);
        }

        var (services, serviceError) = await LoadServicesAsync(request.ServiceIds, cancellationToken);
        if (serviceError is not null)
        {
            return BookingResult.Fail(serviceError);
        }

        var start = request.StartTime;
        if (!IsValidStart(start))
        {
            return BookingResult.Fail(BookingErrorCodes.InvalidStartTime);
        }

        var durationMinutes = services.Sum(s => s.Duration.Duration);
        var end = start.AddMinutes(durationMinutes);

        if (!await IsTimeAvailableAsync(start, end, cancellationToken))
        {
            return BookingResult.Fail(BookingErrorCodes.TimeUnavailable);
        }

        var resources = await PickResourcesAsync(services, start, end, cancellationToken);
        if (resources is null)
        {
            return BookingResult.Fail(BookingErrorCodes.NoResourceAvailable);
        }

        var appointment = new AppointmentModel
        {
            ClientId = client.ClientId,
            Services = services.ToList(),
            Resources = resources,
            AppointmentStartTime = start.ToUniversalTime(),
            Duration = durationMinutes,
            BookedAt = _timeProvider.GetUtcNow(),
            Status = AppointmentStatus.Booked,
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim(),
            TotalPrice = services.Sum(s => s.Price.Amount)
        };

        await _appointmentRepository.AddAsync(appointment, cancellationToken);

        var booked = ToBookedDTO(appointment, services);

        await _confirmationSender.SendAsync(client, booked, cancellationToken);
        booked.ConfirmationSent = true;

        return BookingResult.Ok(booked);
    }

    private async Task<ClientModel?> FindSignedInClientAsync(
        ClaimsPrincipal user,
        CancellationToken cancellationToken)
    {
        var authUserId = user.GetAuthUserId();

        return string.IsNullOrWhiteSpace(authUserId)
            ? null
            : await _clientRepository.GetByAuthUserIdAsync(authUserId, cancellationToken);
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

            var service = await _serviceRepository.FindByIdAsync(new ServiceId(value), cancellationToken);
            if (service is null || !service.Active)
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

    /// <summary>When each chair/bed is in use: active artist reservations and appointments.</summary>
    private sealed record ResourceUse(ResourceId ResourceId, DateTimeOffset Start, DateTimeOffset End);

    private async Task<(IReadOnlyList<ResourceModel> Resources, List<ResourceUse> Uses)> LoadResourceUseAsync(
        DateTimeOffset start,
        DateTimeOffset end,
        CancellationToken cancellationToken)
    {
        var startUtc = start.UtcDateTime;
        var endUtc = end.UtcDateTime;

        var resources = await _resourceRepository.GetAllAsync(cancellationToken);

        var uses = (await _reservationRepository
                .GetOverlappingReservationsAsync(startUtc, endUtc, cancellationToken))
            .Where(r => r.status == ReservationStatus.Active)
            .Select(r => new ResourceUse(
                r.resourceId,
                new DateTimeOffset(DateTime.SpecifyKind(r.reservationDateTime, DateTimeKind.Utc)),
                new DateTimeOffset(DateTime.SpecifyKind(r.endDateTime, DateTimeKind.Utc))))
            .ToList();

        uses.AddRange((await _appointmentRepository
                .GetOverlappingResourceAppointmentsAsync(startUtc, endUtc, cancellationToken))
            .SelectMany(a => a.Resources.Select(r =>
                new ResourceUse(r.resourceId, a.AppointmentStartTime, a.AppointmentEndTime))));

        return (resources, uses);
    }

    /// <summary>
    /// One free chair/bed for each resource type the services need over
    /// [start, end), so artists cannot reserve it meanwhile (SLK-35).
    /// Null when one of the types has nothing free.
    /// </summary>
    private static List<ResourceModel>? FindFreeResources(
        IReadOnlyCollection<ResourceType> neededTypes,
        IReadOnlyList<ResourceModel> resources,
        IReadOnlyList<ResourceUse> uses,
        DateTimeOffset start,
        DateTimeOffset end)
    {
        var picked = new List<ResourceModel>();

        foreach (var type in neededTypes)
        {
            var free = resources
                .Where(r =>
                    r.resourceType == type &&
                    r.availabilityStatus == ResourceAvailabilityStatus.Available &&
                    !uses.Any(u => u.ResourceId == r.resourceId && u.Start < end && u.End > start))
                .OrderBy(r => r.resourceId.Value)
                .FirstOrDefault();

            if (free is null)
            {
                return null;
            }

            picked.Add(free);
        }

        return picked;
    }

    private static List<ResourceType> NeededTypes(IReadOnlyList<ServiceModel> services) =>
        services.SelectMany(s => s.resourceNeeded).Distinct().ToList();

    private async Task<List<ResourceModel>?> PickResourcesAsync(
        IReadOnlyList<ServiceModel> services,
        DateTimeOffset start,
        DateTimeOffset end,
        CancellationToken cancellationToken)
    {
        var neededTypes = NeededTypes(services);
        if (neededTypes.Count == 0)
        {
            return new List<ResourceModel>();
        }

        var (resources, uses) = await LoadResourceUseAsync(start, end, cancellationToken);
        return FindFreeResources(neededTypes, resources, uses, start, end);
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
        CancellationToken cancellationToken = default)
    {
        var client = await FindSignedInClientAsync(user, cancellationToken);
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
        var (resources, uses) = neededTypes.Count == 0
            ? ((IReadOnlyList<ResourceModel>)Array.Empty<ResourceModel>(), new List<ResourceUse>())
            : await LoadResourceUseAsync(rangeStart, rangeEnd, cancellationToken);

        var now = _timeProvider.GetUtcNow();
        var starts = new List<DateTimeOffset>();

        foreach (var slot in slots)
        {
            var start = slot.StartTime;
            var end = start + duration;

            if (start <= now || !slot.IsAvailable)
            {
                continue;
            }

            var fits = true;
            for (var t = start; t < end; t = t.AddMinutes(SlotMinutes))
            {
                if (!available.Contains(t.UtcTicks))
                {
                    fits = false;
                    break;
                }
            }

            if (fits &&
                (neededTypes.Count == 0 ||
                 FindFreeResources(neededTypes, resources, uses, start, end) is not null))
            {
                starts.Add(start);
            }
        }

        return BookableStartsResult.Ok(starts);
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
