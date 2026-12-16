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

    Task<ClientProfileDTO?> GetMyProfileAsync(
        ClaimsPrincipal user,
        CancellationToken cancellationToken = default);

    Task<ClientProfileDTO?> UpdateMyProfileAsync(
    ClaimsPrincipal user,
    UpdateOwnProfileDTO request,
    CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ClientAppointmentDTO>?> GetMyAppointmentsAsync(
        ClaimsPrincipal user,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// The client a booking is for (SLK-27): the signed-in client, or for the
    /// owner the client with this id. Null when there is no such client.
    /// </summary>
    Task<backend.Models.ClientManagement.Client?> FindClientToBookForAsync(
        ClaimsPrincipal user,
        string? clientId,
        CancellationToken cancellationToken = default);

    Task<bool> CanViewClientAsync(
        ClaimsPrincipal user,
        string clientId,
        CancellationToken cancellationToken = default);

    Task<ClientProfileDTO?> GetClientAsync(
        string clientId,
        CancellationToken cancellationToken = default);

    // Browse client profiles (OWN-SLK-45)

    Task<IReadOnlyList<OwnerClientSummaryDTO>> SearchClientsAsync(
        string? searchTerm,
        CancellationToken cancellationToken = default);

    Task<OwnerClientProfileDTO?> GetOwnerClientProfileAsync(
        string clientId,
        CancellationToken cancellationToken = default);

    Task<OwnerClientProfileDTO?> UpdateClientProfileAsync(
        string clientId,
        UpdateClientProfileDTO request,
        CancellationToken cancellationToken = default);
}