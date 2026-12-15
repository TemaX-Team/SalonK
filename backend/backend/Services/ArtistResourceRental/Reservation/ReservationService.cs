
using backend.Authorization;
using backend.DTOs.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Repositories.ArtistResourceRental.Artist;
using backend.Repositories.ArtistResourceRental.Reservation;
using backend.Repositories.ArtistResourceRental.Resource;
using backend.Repositories.AppointmentBooking.Appointment;

namespace backend.Services.ArtistResourceRental.Reservation;

public class ReservationService : IReservationService
{
    private readonly IReservationRepository _reservationRepository;
    private readonly IResourceRepository _resourceRepository;
    private readonly IArtistRepository _artistRepository;
    private readonly IAppointmentRepository _appointmentRepository;
    private readonly IHttpContextAccessor _httpContextAccessor;

    public ReservationService(
        IReservationRepository reservationRepository,
        IResourceRepository resourceRepository,
        IArtistRepository artistRepository,
        IAppointmentRepository appointmentRepository,
        IHttpContextAccessor? httpContextAccessor = null)
    {
        _reservationRepository = reservationRepository;
        _resourceRepository = resourceRepository;
        _artistRepository = artistRepository;
        _appointmentRepository = appointmentRepository;

        _httpContextAccessor =
            httpContextAccessor ?? new HttpContextAccessor();
    }

    public async Task<IReadOnlyList<ResourceScheduleDTO>>
        GetResourceScheduleAsync(
            DateTime start,
            DateTime end,
            CancellationToken cancellationToken = default)
    {
        if (start.Kind != DateTimeKind.Utc ||
            end.Kind != DateTimeKind.Utc)
        {
            throw new ArgumentException(
                "Schedule dates must be UTC.");
        }

        if (end <= start)
        {
            throw new ArgumentException(
                "End must be after start.");
        }

        // Identify the currently authenticated artist.
        var authUserId = _httpContextAccessor.HttpContext?
            .User.GetAuthUserId();

        uint? currentArtistId = null;

        if (!string.IsNullOrEmpty(authUserId))
        {
            var artist = await _artistRepository
                .GetByAuthUserIdAsync(
                    authUserId,
                    cancellationToken);

            currentArtistId = artist?.ArtistId.Value;
        }

        // All database reads now go through repositories.
        var resources = await _resourceRepository
            .GetAllAsync(cancellationToken);

        var reservations = await _reservationRepository
            .GetOverlappingReservationsAsync(
                start,
                end,
                cancellationToken);

        var appointments = await _appointmentRepository
            .GetOverlappingResourceAppointmentsAsync(
                start,
                end,
                cancellationToken);

        var result = resources.Select(resource =>
            new ResourceScheduleDTO
            {
                ResourceId = resource.resourceId.Value,
                ResourceType = resource.resourceType,
                AvailabilityStatus = resource.availabilityStatus,
            }).ToList();

        var byId = result.ToDictionary(r => r.ResourceId);

        // Add Artist resource reservations.
        foreach (var reservation in reservations)
        {
            if (reservation.status != ReservationStatus.Active)
                continue;

            if (!byId.TryGetValue(
                reservation.resourceId.Value,
                out var schedule))
                continue;

            schedule.Occupancies.Add(new ResourceOccupancyDTO
            {
                ReferenceId = reservation.reservationId.Value,
                Source = "Reservation",
                StartTime = reservation.reservationDateTime,
                EndTime = reservation.endDateTime,
                IsMine =
                    currentArtistId.HasValue &&
                    reservation.artistId.Value == currentArtistId.Value,
            });
        }

        // Add resource occupancy from Client appointments.
        foreach (var appointment in appointments)
        {
            foreach (var resource in appointment.Resources)
            {
                if (!byId.TryGetValue(
                    resource.resourceId.Value,
                    out var schedule))
                    continue;

                schedule.Occupancies.Add(new ResourceOccupancyDTO
                {
                    ReferenceId = appointment.AppointmentId.Value,
                    Source = "Appointment",
                    StartTime =
                        appointment.AppointmentStartTime.UtcDateTime,
                    EndTime =
                        appointment.AppointmentEndTime.UtcDateTime,
                });
            }
        }

        // Keep occupancies ordered chronologically.
        foreach (var schedule in result)
        {
            schedule.Occupancies = schedule.Occupancies
                .OrderBy(o => o.StartTime)
                .ToList();
        }

        return result;
    }



    public async Task<ReservationDetailsDTO?>
        GetReservationDetailsAsync(
            uint reservationId,
            CancellationToken cancellationToken = default)
    {
        var user = _httpContextAccessor.HttpContext?.User;

        if (user?.Identity?.IsAuthenticated != true)
            return null;

        global::backend.Models.ArtistResourceRental.Reservation.Reservation?
            reservation;

        if (user.IsInRole("Owner"))
        {
            reservation = await _reservationRepository
                .GetByIdAsync(
                    new ReservationId(reservationId),
                    cancellationToken);
        }
        else if (user.IsInRole("Artist"))
        {
            var authUserId = user.GetAuthUserId();

            if (string.IsNullOrEmpty(authUserId))
                return null;

            var artist = await _artistRepository
                .GetByAuthUserIdAsync(
                    authUserId,
                    cancellationToken);

            if (artist is null)
                return null;

            reservation = await _reservationRepository
                .GetByIdAndArtistIdAsync(
                    new ReservationId(reservationId),
                    artist.ArtistId,
                    cancellationToken);
        }
        else
        {
            return null;
        }

        if (reservation is null)
            return null;

        var reservationArtist = await _artistRepository
        .GetByIdAsync(
            reservation.artistId,
            cancellationToken);

        if (reservationArtist is null)
            return null;

        var resource = await _resourceRepository
            .GetByIdAsync(
                reservation.resourceId,
                cancellationToken);

        if (resource is null)
            return null;

        return new ReservationDetailsDTO
        {
            ReservationId = reservation.reservationId.Value,
            ResourceId = resource.resourceId.Value,
            ResourceType = resource.resourceType.ToString(),
            ArtistName = reservationArtist.Name,
            StartTime = reservation.reservationDateTime,
            EndTime = reservation.endDateTime,
            Status = reservation.status.ToString(),
            Note = reservation.note
        };
    }


    public async Task<ResourceOccupancy> GetResourceOccupancyAsync(
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default)
    {
        var resources = await _resourceRepository.GetAllAsync(cancellationToken);

        var uses = (await _reservationRepository
                .GetOverlappingReservationsAsync(start, end, cancellationToken))
            .Where(r => r.status == ReservationStatus.Active)
            .Select(r => new ResourceUse(
                r.resourceId,
                new DateTimeOffset(DateTime.SpecifyKind(r.reservationDateTime, DateTimeKind.Utc)),
                new DateTimeOffset(DateTime.SpecifyKind(r.endDateTime, DateTimeKind.Utc))))
            .ToList();

        uses.AddRange((await _appointmentRepository
                .GetOverlappingResourceAppointmentsAsync(start, end, cancellationToken))
            .SelectMany(a => a.Resources.Select(r =>
                new ResourceUse(r.resourceId, a.AppointmentStartTime, a.AppointmentEndTime))));

        return new ResourceOccupancy(resources, uses);
    }
}
