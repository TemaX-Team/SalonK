using backend.Authorization;
using backend.DTOs.ArtistResourceRental.Reservation;
using backend.Mappers.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.ArtistResourceRental.Reservation;
using backend.Services.AppointmentBooking.Appointment.Scheduling;
using backend.Services.ArtistResourceRental.Artist;
using backend.Services.ArtistResourceRental.Resource;
using System.Security.Claims;
using ReservationModel = backend.Models.ArtistResourceRental.Reservation.Reservation;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;
namespace backend.Services.ArtistResourceRental.Reservation;
using Npgsql;
using Microsoft.EntityFrameworkCore;
using Org.BouncyCastle.Asn1.Cms;

public class ReservationService : IReservationService
{
    private readonly IReservationRepository _reservationRepository;
    private readonly IResourceService _resourceService;
    private readonly IArtistService _artistService;
    private readonly IAppointmentService _appointmentService;
    private readonly IHttpContextAccessor _httpContextAccessor;

    public ReservationService(
        IReservationRepository reservationRepository,
        IResourceService resourceService,
        IArtistService artistService,
        IAppointmentService appointmentService,
        IHttpContextAccessor? httpContextAccessor = null)
    {
        _reservationRepository = reservationRepository;
        _resourceService = resourceService;
        _artistService = artistService;
        _appointmentService = appointmentService;

        _httpContextAccessor =
            httpContextAccessor ?? new HttpContextAccessor();
    }

    public async Task<IReadOnlyList<ResourceScheduleDTO>>
        GetResourceScheduleAsync(
            DateTimeOffset start,
            DateTimeOffset end,
            CancellationToken cancellationToken = default)
    {
        if (start.Offset != TimeSpan.Zero ||
            end.Offset != TimeSpan.Zero)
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
            var artist = await _artistService
                .GetByAuthUserIdAsync(
                    authUserId,
                    cancellationToken);

            currentArtistId = artist?.ArtistId.Value;
        }

        // All database reads now go through repositories.
        var resources = await _resourceService
                .GetAllAsync(cancellationToken);

        var reservations = await _reservationRepository
            .GetOverlappingReservationsAsync(
                start,
                end,
                cancellationToken);

        var appointments = await _appointmentService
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
                    StartTime = appointment.AppointmentStartTime.ToUniversalTime(),
                    EndTime = appointment.AppointmentEndTime.ToUniversalTime(),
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

            var artist = await _artistService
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

        var reservationArtist = await _artistService
            .GetByIdAsync(
                reservation.artistId,
                cancellationToken);

        if (reservationArtist is null)
            return null;

        var resource = await _resourceService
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
    public async Task<ReservationResponseDTO> MakeReservationAsync(
    CreateReservationRequestDTO req,
    ArtistId artistId,
    CancellationToken cancellationToken = default)
    {
        ValidateReservationInformation(req);
        await ValidateArtistAsync(artistId, cancellationToken);

        DateTimeOffset end = CalculateEndTime(req.StartTime, req.DurationMinutes);
        const int maxAttempts = 3;

        for (int attempt = 1; attempt <= maxAttempts; attempt++)
        {
            cancellationToken.ThrowIfCancellationRequested();

            try
            {
                await using var transaction = await _reservationRepository
                    .BeginTransactionAsync(cancellationToken);

                List<ResourceModel> resList = (await _resourceService
                    .GetAvailableResourcesByTypeAsync(
                        req.ResourceType, cancellationToken)).ToList();

                List<ResourceId> resourceIds = resList
                    .Select(r => r.resourceId).ToList();

                List<ResourceId> overlappingResourceIds =
                    await _reservationRepository.FindOverlappingResourceIdsAsynch(
                        resourceIds, req.StartTime, end, cancellationToken);

                overlappingResourceIds.AddRange(
                    await _appointmentService.FindOverlappingResourceIdsAsync(
                        resourceIds, req.StartTime, end, cancellationToken));

                resList.RemoveAll(r => overlappingResourceIds.Contains(r.resourceId));

                if (resList.Count == 0)
                {
                    throw new InvalidOperationException("NO_AVAILABLE_RESOURCES");
                }

                ReservationModel reservation = new ReservationModel(
                    artistId,
                    resList[0].resourceId,
                    req.StartTime,
                    end);

                reservation = await _reservationRepository.SaveAsync(
                    reservation, cancellationToken);

                await transaction.CommitAsync(cancellationToken);

                return ReservationMapper.ToReservationResponse(
                    reservation, resList[0].resourceType);
            }
            catch (PostgresException ex)
                when (ex.SqlState == PostgresErrorCodes.SerializationFailure)
            {
                _reservationRepository.ClearChangeTracker();

                if (attempt == maxAttempts)
                {
                    throw new InvalidOperationException(
                        "RESERVATION_CONFLICT", ex);
                }
            }
            catch (DbUpdateException ex)
                when (ex.InnerException is PostgresException pgEx &&
                      pgEx.SqlState == PostgresErrorCodes.SerializationFailure)
            {
                _reservationRepository.ClearChangeTracker();

                if (attempt == maxAttempts)
                {
                    throw new InvalidOperationException(
                        "RESERVATION_CONFLICT", ex);
                }
            }

            await Task.Delay(50 * attempt, cancellationToken);
        }

        throw new InvalidOperationException("RESERVATION_CONFLICT");
    }

    public async Task<ReservationResponseDTO> AddNoteAsync(ArtistId artistId, ReservationId reservationId, AddReservationNoteRequestDTO req, CancellationToken cancellationToken = default)
    {
        ValidateNote(req.Note);
        await ValidateArtistAsync(artistId, cancellationToken);
        ReservationModel reservation = await _reservationRepository
            .GetByIdAsync(reservationId, cancellationToken)
            ?? throw new KeyNotFoundException("RESERVATION_NOT_FOUND");

        ValidateReservationOwnership(reservation, artistId);
        reservation.AddNote(req.Note!);
        reservation = await _reservationRepository.SaveAsync(reservation, cancellationToken);
        var resource = await _resourceService.GetByIdAsync(
            reservation.resourceId, cancellationToken);

        if (resource == null)
        {
            throw new KeyNotFoundException("RESOURCE_NOT_FOUND");
        }

        return ReservationMapper.ToReservationResponse(
            reservation, resource.resourceType);
    }


    private async Task ValidateArtistAsync(
    ArtistId artistId,
    CancellationToken cancellationToken = default)
    {
        var user = _httpContextAccessor.HttpContext?.User;

        if (user?.Identity?.IsAuthenticated != true)
        {
            throw new UnauthorizedAccessException(
                "ARTIST_ACCESS_DENIED");
        }

        var isOwner = user.IsInRole("Owner");
        var isArtist = user.IsInRole("Artist");

        if (!isOwner && !isArtist)
        {
            throw new UnauthorizedAccessException(
                "ARTIST_ACCESS_DENIED");
        }

        var artist = await _artistService.GetByIdAsync(
            artistId,
            cancellationToken);

        if (artist is null)
        {
            throw new KeyNotFoundException(
                "ARTIST_NOT_FOUND");
        }

        if (!isOwner)
        {
            var authUserId = user.GetAuthUserId();

            if (string.IsNullOrWhiteSpace(authUserId) ||
                authUserId != artist.AuthUserId)
            {
                throw new UnauthorizedAccessException(
                    "ARTIST_ACCESS_DENIED");
            }
        }

        if (!artist.IsAuthorized)
        {
            throw new UnauthorizedAccessException(
                "ARTIST_NOT_AUTHORIZED");
        }
    }

    private void ValidateReservationInformation(CreateReservationRequestDTO req)
    {
        ArgumentNullException.ThrowIfNull(req);
        Console.WriteLine($"Received start time: {req.StartTime:O}");
        Console.WriteLine($"Current UTC time: {DateTimeOffset.UtcNow:O}");
        Console.WriteLine($"Received duration: {req.DurationMinutes}");
        Console.WriteLine($"Received resource type: {req.ResourceType}");

        if (req.StartTime.Offset != TimeSpan.Zero)
        {
            throw new ArgumentException("INVALID_START_TIME");
        }

        if (req.StartTime <= DateTimeOffset.UtcNow)
        {
            throw new ArgumentException("RESERVATION_IN_PAST");
        }

        if (req.StartTime.TimeOfDay.Ticks %
            TimeSpan.FromMinutes(15).Ticks != 0)
        {
            throw new ArgumentException("INVALID_START_TIME_INCREMENT");
        }

        if (req.DurationMinutes <= 0 ||
            req.DurationMinutes % 15 != 0)
        {
            throw new ArgumentException("INVALID_DURATION");
        }

        if (req.DurationMinutes >
            (DateTimeOffset.MaxValue - req.StartTime).TotalMinutes)
        {
            throw new ArgumentException("INVALID_DURATION");
        }

        if (!Enum.IsDefined(req.ResourceType))
        {
            throw new ArgumentException("INVALID_RESOURCE_TYPE");
        }
    }

    private DateTimeOffset CalculateEndTime(DateTimeOffset start, int durationMinutes)
    {
        return start.AddMinutes(durationMinutes);
    }

    private void ValidateNote(string? note)
    {
        if (string.IsNullOrWhiteSpace(note))
        {
            throw new ArgumentException("Note cannot be empty");
        }
        if (note.Length > 300)
        {
            throw new ArgumentException("Note can't exceed 300 characters");
        }
        
    }
        private void ValidateReservationOwnership(
        ReservationModel? reservation,
        ArtistId artistId)
    {
        if (reservation == null)
        {
            throw new KeyNotFoundException(
                "Reservation not found");
        }

        if (reservation.artistId != artistId)
        {
            throw new UnauthorizedAccessException(
                "Not the same artist");
        }
    }

    /// <summary>
    /// Returns resource occupancy from active artist reservations
    /// and client appointments for SLK-27 appointment booking.
    /// </summary>
    public async Task<ResourceOccupancy> GetResourceOccupancyAsync(
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default)
    {
        var startUtc = new DateTimeOffset(
            DateTime.SpecifyKind(start, DateTimeKind.Utc));

        var endUtc = new DateTimeOffset(
            DateTime.SpecifyKind(end, DateTimeKind.Utc));

        var resources = await _resourceService
            .GetAllAsync(cancellationToken);

        var reservations = await _reservationRepository
            .GetOverlappingReservationsAsync(
                startUtc,
                endUtc,
                cancellationToken);

        var uses = reservations
            .Where(r => r.status == ReservationStatus.Active)
            .Select(r => new ResourceUse(
                r.resourceId,
                r.reservationDateTime.ToUniversalTime(),
                r.endDateTime.ToUniversalTime()))
            .ToList();

        var appointments = await _appointmentService
            .GetOverlappingResourceAppointmentsAsync(
                startUtc,
                endUtc,
                cancellationToken);

        uses.AddRange(
            appointments.SelectMany(a =>
                a.Resources.Select(r =>
                    new ResourceUse(
                        r.resourceId,
                        a.AppointmentStartTime,
                        a.AppointmentEndTime))));

        return new ResourceOccupancy(resources, uses);
    }

}
