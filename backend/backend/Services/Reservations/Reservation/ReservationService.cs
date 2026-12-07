
using backend.Data;
using backend.DTOs.Reservations;
using backend.Models.Appointments;
using backend.Models.Reservations.Reservation;
using backend.Repositories.Reservations.Reservation;
using backend.Repositories.Reservations.Resource;
using Microsoft.EntityFrameworkCore;

namespace backend.Services.Reservations.Reservation;

public class ReservationService : IReservationService
{
    private readonly IReservationRepository _reservationRepository;
    private readonly IResourceRepository _resourceRepository;
    private readonly SalonKDbContext _context;

    public ReservationService(
        IReservationRepository reservationRepository,
        IResourceRepository resourceRepository,
        SalonKDbContext context)
    {
        _reservationRepository = reservationRepository;
        _resourceRepository = resourceRepository;
        _context = context;
    }

    public async Task<IReadOnlyList<ResourceScheduleDTO>> GetResourceScheduleAsync(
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

        var resources = await _resourceRepository
            .GetAllAsync(cancellationToken);

        var reservations = await _reservationRepository
            .GetOverlappingReservationsAsync(
                start, end, cancellationToken);

        var appointments = await _context.Appointments
            .AsNoTracking()
            .Include(a => a.Resources)
            .Where(a =>
                a.Status != AppointmentStatus.Cancelled &&
                a.Status != AppointmentStatus.NoShow &&
                a.AppointmentStartTime < new DateTimeOffset(end) &&
                a.AppointmentStartTime.AddMinutes((double)a.Duration)
                    > new DateTimeOffset(start))
            .ToListAsync(cancellationToken);

        var result = resources.Select(resource =>
            new ResourceScheduleDTO
            {
                ResourceId = resource.resourceId.Value,
                ResourceType = resource.resourceType,
                AvailabilityStatus = resource.availabilityStatus
            }).ToList();

        var byId = result.ToDictionary(r => r.ResourceId);

        foreach (var reservation in reservations)
        {
            if (reservation.status != ReservationStatus.Active)
                continue;

            if (!byId.TryGetValue(
                reservation.resourceId.Value, out var schedule))
                continue;

            schedule.Occupancies.Add(new ResourceOccupancyDTO
            {
                ReferenceId = reservation.reservationId.Value,
                Source = "Reservation",
                StartTime = reservation.reservationDateTime,
                EndTime = reservation.endDateTime
            });
        }

        foreach (var appointment in appointments)
        {
            foreach (var resource in appointment.Resources)
            {
                if (!byId.TryGetValue(
                    resource.resourceId.Value, out var schedule))
                    continue;

                schedule.Occupancies.Add(new ResourceOccupancyDTO
                {
                    ReferenceId = appointment.AppointmentId.Value,
                    Source = "Appointment",
                    StartTime = appointment.AppointmentStartTime.UtcDateTime,
                    EndTime = appointment.AppointmentEndTime.UtcDateTime
                });
            }
        }

        foreach (var schedule in result)
        {
            schedule.Occupancies = schedule.Occupancies
                .OrderBy(o => o.StartTime)
                .ToList();
        }

        return result;
    }
}
