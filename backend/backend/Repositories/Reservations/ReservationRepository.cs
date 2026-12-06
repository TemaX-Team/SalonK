using backend.Data;
using backend.Models.Reservations;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.Reservations;

public class ReservationRepository : IReservationRepository
{
    private readonly SalonKDbContext _context;

    public ReservationRepository(SalonKDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<Reservation>> GetReservationsAsync(
        DateTimeOffset startInclusive,
        DateTimeOffset endExclusive,
        CancellationToken cancellationToken = default)
    {
        var startUtc = startInclusive.ToUniversalTime();
        var endUtc = endExclusive.ToUniversalTime();

        return await _context.Reservations
            .AsNoTracking()
            .Include(r => r.Artist)
            .Include(r => r.Resource)
            .Where(r =>
                r.Status != ReservationStatus.Cancelled &&
                r.ReservationDateTime < endUtc &&
                r.EndDateTime > startUtc)
            .OrderBy(r => r.ReservationDateTime)
            .ToListAsync(cancellationToken);
    }
}
