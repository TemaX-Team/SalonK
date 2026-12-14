using System.Security.Claims;
using backend.DTOs.ClientManagement;
using backend.DTOs.AppointmentBooking.Appointment.Client;

namespace backend.Services.AppointmentBooking.Appointment.Client;

public interface IClientScheduleService
{
    /// <summary>
    /// The salon schedule for a day or week as the signed-in client sees it
    /// (or, for the owner, as the client with this id would see it: SLK-27
    /// booking on their behalf). Returns null when there is no such client.
    /// </summary>
    /// <exception cref="ArgumentException">INVALID_SCHEDULE_VIEW</exception>
    Task<ClientScheduleResponseDTO?> GetScheduleAsync(
        ClaimsPrincipal user,
        DateOnly selectedDate,
        string view,
        string? clientId = null,
        CancellationToken cancellationToken = default);
}
