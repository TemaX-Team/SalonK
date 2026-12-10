
using backend.Models.ArtistResourceRental.Resource;
using ReservationModel =
    backend.Models.ArtistResourceRental.Reservation.Reservation;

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
}
