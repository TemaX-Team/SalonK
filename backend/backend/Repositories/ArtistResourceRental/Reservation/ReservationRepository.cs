
using backend.Data;
using ReservationModel = backend.Models.ArtistResourceRental.Reservation.Reservation;
using backend.Models.ArtistResourceRental.Reservation;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;
using backend.Models.ArtistResourceRental.Resource;
using Microsoft.EntityFrameworkCore;
using backend.Models.ArtistResourceRental.Artist;
using System.Data;
using Microsoft.EntityFrameworkCore.Storage;

namespace backend.Repositories.ArtistResourceRental.Reservation;

public class ReservationRepository : IReservationRepository
{
    private readonly SalonKDbContext _context;

    public ReservationRepository(SalonKDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<ReservationModel>> GetOverlappingReservationsAsync(
        DateTimeOffset start,
        DateTimeOffset end,
        CancellationToken cancellationToken = default)
    {
        return await _context.Reservations
            .AsNoTracking()
            .Where(r =>
                r.reservationDateTime < end &&
                r.endDateTime > start)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<ReservationModel>> GetByResourceIdAsync(
        ResourceId resourceId,
        DateTimeOffset start,
        DateTimeOffset end,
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

    public async Task<ReservationModel?>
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

    public async Task<ReservationModel?>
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

    public async Task<List<ResourceId>> FindOverlappingResourceIdsAsynch(List<ResourceId> resourceIds, DateTimeOffset start, DateTimeOffset end, CancellationToken cancellationToken = default)
    {
        return await _context.Reservations
            .AsNoTracking()
            .Where(r => r.reservationDateTime < end && r.endDateTime > start && r.status == ReservationStatus.Active && resourceIds.Contains(r.resourceId))
            .Select(r => r.resourceId)
            .Distinct()
            .ToListAsync(cancellationToken);
    }

    public async Task<ReservationModel> SaveAsync(
        ReservationModel reservation, CancellationToken cancellationToken = default)
    {
        if(reservation.reservationId.Value == 0)
        {
            _context.Reservations.Add(reservation);
        }
        else
        {
            _context.Reservations.Attach(reservation);
            _context.Entry(reservation).Property(r => r.note).IsModified = true;
        }
        
        await _context.SaveChangesAsync(cancellationToken);
        return reservation;
    }

    public async Task<IDbContextTransaction> BeginTransactionAsync(
    CancellationToken cancellationToken = default)
    {
        return await _context.Database.BeginTransactionAsync(
            IsolationLevel.Serializable,
            cancellationToken);
    }

    public void ClearChangeTracker()
    {
        _context.ChangeTracker.Clear();
    }
}
