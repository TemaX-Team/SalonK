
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
}
