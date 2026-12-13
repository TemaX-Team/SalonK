using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.ArtistResourceRental.Reservation;
using ReservationModel = backend.Models.ArtistResourceRental.Reservation.Reservation;

namespace backend.Tests.TestDoubles;

public class TestReservationRepository : IReservationRepository
{
    public List<ReservationModel> Reservations { get; } = new();

    public Task<IReadOnlyList<ReservationModel>> GetOverlappingReservationsAsync(
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default)
    {
        IReadOnlyList<ReservationModel> result = Reservations
            .Where(r => r.reservationDateTime < end && r.endDateTime > start)
            .ToList();
        return Task.FromResult(result);
    }

    public Task<IReadOnlyList<ReservationModel>> GetByResourceIdAsync(
        ResourceId resourceId,
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default)
    {
        IReadOnlyList<ReservationModel> result = Reservations
            .Where(r => r.resourceId == resourceId && r.reservationDateTime < end && r.endDateTime > start)
            .ToList();
        return Task.FromResult(result);
    }
}
