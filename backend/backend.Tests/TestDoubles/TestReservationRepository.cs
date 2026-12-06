using backend.Models.Reservations;
using backend.Repositories.Reservations;

namespace backend.Tests.TestDoubles;

public class TestReservationRepository : IReservationRepository
{
    public List<Reservation> Reservations { get; } = new();

    public Task<IReadOnlyList<Reservation>> GetReservationsAsync(
        DateTimeOffset startInclusive,
        DateTimeOffset endExclusive,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        IReadOnlyList<Reservation> result = Reservations
            .Where(r =>
                r.Status != ReservationStatus.Cancelled &&
                r.ReservationDateTime < endExclusive &&
                r.EndDateTime > startInclusive)
            .OrderBy(r => r.ReservationDateTime)
            .ToList();

        return Task.FromResult(result);
    }
}
