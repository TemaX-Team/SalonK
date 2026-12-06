
using backend.Models.Reservations.Resources;
using ReservationModel =
    backend.Models.Reservations.Reservation.Reservation;

namespace backend.Repositories.Reservations.Reservation;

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
