
using backend.Models.ArtistResourceRental.Resource;
using ReservationModel =
    backend.Models.ArtistResourceRental.Reservation.Reservation;
using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;
using Microsoft.EntityFrameworkCore.Storage;

namespace backend.Repositories.ArtistResourceRental.Reservation;

public interface IReservationRepository
{
    Task<IReadOnlyList<ReservationModel>> GetOverlappingReservationsAsync(
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ReservationModel>> GetByResourceIdAsync(
        ResourceId resourceId,
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default);

    Task<ReservationModel?> GetByIdAndArtistIdAsync(
        ReservationId reservationId,
        ArtistId artistId,
        CancellationToken cancellationToken = default);

    Task<ReservationModel?> GetByIdAsync(
        ReservationId reservationId,
        CancellationToken cancellationToken = default);

    Task<List<ResourceId>> FindOverlappingResourceIdsAsynch(
        List<ResourceId> resourceIds, DateTime start, DateTime end, CancellationToken cancellationToken = default);

    Task<ReservationModel> SaveAsync(
        ReservationModel reservation, CancellationToken cancellationToken = default);

    Task<IDbContextTransaction> BeginTransactionAsync(
        CancellationToken cancellationToken = default);

    void ClearChangeTracker();
}
