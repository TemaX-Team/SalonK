using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;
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

    public Task<ReservationModel?> GetByIdAndArtistIdAsync(
        ReservationId reservationId,
        ArtistId artistId,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(Reservations.FirstOrDefault(r =>
            r.reservationId == reservationId && r.artistId == artistId));

    public Task<ReservationModel?> GetByIdAsync(
        ReservationId reservationId,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(Reservations.FirstOrDefault(r => r.reservationId == reservationId));
}
