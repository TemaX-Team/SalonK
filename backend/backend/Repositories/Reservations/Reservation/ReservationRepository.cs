
using backend.Data;
using backend.Models.Reservations.Reservation;
using backend.Models.Reservations.Resources;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.Reservations.Reservation;

public class ReservationRepository : IReservationRepository
{
    private readonly SalonKDbContext _context;

    public ReservationRepository(SalonKDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<Models.Reservations.Reservation.Reservation>> GetOverlappingReservationsAsync(
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default)
    {
        return await _context.Reservations
            .AsNoTracking()
            .Where(r =>
                r.reservationDateTime < end &&
                r.endDateTime > start)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Models.Reservations.Reservation.Reservation>> GetByResourceIdAsync(
        ResourceId resourceId,
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default)
    {
        return await _context.Reservations
            .AsNoTracking()
            .Where(r =>
                r.resourceId == resourceId &&
                r.reservationDateTime < end &&
                r.endDateTime > start)
            .ToListAsync(cancellationToken);
    }
}
