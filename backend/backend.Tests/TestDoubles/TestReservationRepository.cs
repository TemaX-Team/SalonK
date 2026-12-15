using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.ArtistResourceRental.Reservation;
using Microsoft.EntityFrameworkCore.Storage;
using ReservationModel = backend.Models.ArtistResourceRental.Reservation.Reservation;

namespace backend.Tests.TestDoubles;

public class TestReservationRepository : IReservationRepository
{
    public List<ReservationModel> Reservations { get; } = new();

    public Task<IReadOnlyList<ReservationModel>>
        GetOverlappingReservationsAsync(
            DateTimeOffset start,
            DateTimeOffset end,
            CancellationToken cancellationToken = default)
    {
        IReadOnlyList<ReservationModel> result = Reservations
            .Where(r =>
                r.reservationDateTime < end &&
                r.endDateTime > start)
            .ToList();

        return Task.FromResult(result);
    }

    public Task<IReadOnlyList<ReservationModel>>
        GetByResourceIdAsync(
            ResourceId resourceId,
            DateTimeOffset start,
            DateTimeOffset end,
            CancellationToken cancellationToken = default)
    {
        IReadOnlyList<ReservationModel> result = Reservations
            .Where(r =>
                r.resourceId == resourceId &&
                r.reservationDateTime < end &&
                r.endDateTime > start)
            .ToList();

        return Task.FromResult(result);
    }

    public Task<ReservationModel?> GetByIdAndArtistIdAsync(
        ReservationId reservationId,
        ArtistId artistId,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(
            Reservations.FirstOrDefault(r =>
                r.reservationId == reservationId &&
                r.artistId == artistId));
    }

    public Task<ReservationModel?> GetByIdAsync(
        ReservationId reservationId,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(
            Reservations.FirstOrDefault(r =>
                r.reservationId == reservationId));
    }

    public Task<List<ResourceId>>
        FindOverlappingResourceIdsAsynch(
            List<ResourceId> resourceIds,
            DateTimeOffset start,
            DateTimeOffset end,
            CancellationToken cancellationToken = default)
    {
        var result = Reservations
            .Where(r =>
                r.reservationDateTime < end &&
                r.endDateTime > start &&
                r.status == ReservationStatus.Active &&
                resourceIds.Contains(r.resourceId))
            .Select(r => r.resourceId)
            .Distinct()
            .ToList();

        return Task.FromResult(result);
    }

    public Task<ReservationModel> SaveAsync(
        ReservationModel reservation,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (reservation.reservationId.Value == 0)
        {
            var nextId = Reservations
                .Select(r => r.reservationId.Value)
                .DefaultIfEmpty(0u)
                .Max() + 1;

            reservation.reservationId =
                new ReservationId(nextId);

            Reservations.Add(reservation);
        }
        else
        {
            var existing = Reservations.FirstOrDefault(r =>
                r.reservationId == reservation.reservationId);

            if (existing is not null)
            {
                existing.note = reservation.note;
            }
            else
            {
                throw new InvalidOperationException(
                    "Reservation not found.");
            }
        }

        return Task.FromResult(reservation);
    }

    public Task<IDbContextTransaction> BeginTransactionAsync(
        CancellationToken cancellationToken = default)
    {
        throw new NotSupportedException(
            "Database transactions are not supported by this test double.");
    }

    public void ClearChangeTracker()
    {
        // No EF Core change tracker in this in-memory repository.
    }
}