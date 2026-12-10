using System.Security.Claims;
using backend.DTOs.ClientManagement;
using backend.DTOs.AppointmentBooking.Appointment.Client;

namespace backend.Services.ClientManagement;

public interface IClientService
{
    // Registration (STM-SLK-12)

    Task<bool> ExistsAsync(
        string authUserId,
        CancellationToken cancellationToken = default);

    Task CreateClientAsync(
        string authUserId,
        string fullName,
        string email,
        string? phoneNumber,
        CancellationToken cancellationToken = default);

    // Client privileges (STM-SLK-65)

    /// <summary>The signed-in client's profile, or null if no Client is linked to the user.</summary>
    Task<ClientProfileDTO?> GetMyProfileAsync(
        ClaimsPrincipal user,
        CancellationToken cancellationToken = default);

    /// <summary>The signed-in client's appointments, or null if no Client is linked to the user.</summary>
    Task<IReadOnlyList<ClientAppointmentDTO>?> GetMyAppointmentsAsync(
        ClaimsPrincipal user,
        CancellationToken cancellationToken = default);

    /// <summary>Whether the user may read the given client: the Owner, or that client.</summary>
    Task<bool> CanViewClientAsync(
        ClaimsPrincipal user,
        string clientId,
        CancellationToken cancellationToken = default);

    Task<ClientProfileDTO?> GetClientAsync(
        string clientId,
        CancellationToken cancellationToken = default);
}
