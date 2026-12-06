using System.Security.Claims;
using backend.DTOs.Clients;

namespace backend.Services.Clients;

public interface IClientScheduleService
{
    /// <summary>
    /// The salon schedule for a day or week as the signed-in client sees it.
    /// Returns null when no Client is linked to the user.
    /// </summary>
    /// <exception cref="ArgumentException">INVALID_SCHEDULE_VIEW</exception>
    Task<ClientScheduleResponseDTO?> GetScheduleAsync(
        ClaimsPrincipal user,
        DateOnly selectedDate,
        string view,
        CancellationToken cancellationToken = default);
}
