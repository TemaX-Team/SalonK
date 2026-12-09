
using backend.DTOs.Reservations;

namespace backend.Services.Reservations.Reservation;

public interface IReservationService
{
    Task<IReadOnlyList<ResourceScheduleDTO>> GetResourceScheduleAsync(
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default);
}
