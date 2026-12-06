using backend.Models.Reservations;

namespace backend.Repositories.Reservations;

public interface IReservationRepository
{
    /// <summary>Active and checked-out reservations overlapping the period (cancelled ones excluded), with artist and resource.</summary>
    Task<IReadOnlyList<Reservation>> GetReservationsAsync(
        DateTimeOffset startInclusive,
        DateTimeOffset endExclusive,
        CancellationToken cancellationToken = default);
}
