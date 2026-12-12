
using backend.Data;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using Microsoft.EntityFrameworkCore;
using backend.Models.ArtistResourceRental.Artist;

namespace backend.Repositories.ArtistResourceRental.Reservation;

public class ReservationRepository : IReservationRepository
{
    private readonly SalonKDbContext _context;

    public ReservationRepository(SalonKDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<global::backend.Models.ArtistResourceRental.Reservation.Reservation>> GetOverlappingReservationsAsync(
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

    public async Task<IReadOnlyList<global::backend.Models.ArtistResourceRental.Reservation.Reservation>> GetByResourceIdAsync(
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

    public async Task<
    global::backend.Models.ArtistResourceRental.Reservation.Reservation?>
    GetByIdAndArtistIdAsync(
        ReservationId reservationId,
        ArtistId artistId,
        CancellationToken cancellationToken = default)
    {
        return await _context.Reservations
            .AsNoTracking()
            .FirstOrDefaultAsync(
                r => r.reservationId == reservationId &&
                     r.artistId == artistId,
                cancellationToken);
    }

    public async Task<global::backend.Models.ArtistResourceRental.Reservation.Reservation?>
        GetByIdAsync(
            ReservationId reservationId,
            CancellationToken cancellationToken = default)
        {
            return await _context.Reservations
                .AsNoTracking()
                .FirstOrDefaultAsync(
                    r => r.reservationId == reservationId,
                    cancellationToken);
    }
}
