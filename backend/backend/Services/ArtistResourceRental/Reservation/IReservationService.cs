
using backend.DTOs.ArtistResourceRental.Reservation;

namespace backend.Services.ArtistResourceRental.Reservation;

public interface IReservationService
{
    Task<IReadOnlyList<ResourceScheduleDTO>> GetResourceScheduleAsync(
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default);

    Task<ReservationDetailsDTO?> GetReservationDetailsAsync(
        uint reservationId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// The chairs/beds and when each is in use between start and end (UTC):
    /// active artist reservations and booked appointments (SLK-27 booking).
    /// </summary>
    Task<ResourceOccupancy> GetResourceOccupancyAsync(
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default);
}
