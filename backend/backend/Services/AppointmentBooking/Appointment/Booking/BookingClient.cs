using System.Security.Claims;
using backend.Authorization;
using backend.Mappers;
using backend.Repositories.ClientManagement;
using ClientModel = backend.Models.ClientManagement.Client;

namespace backend.Services.AppointmentBooking.Appointment.Booking;

/// <summary>
/// Whose appointments a booking request is about (SLK-27): a client books for
/// themselves; the owner books for the client named in the URL (phone bookings).
/// </summary>
public static class BookingClient
{
    public static async Task<ClientModel?> ResolveAsync(
        IClientRepository clientRepository,
        ClaimsPrincipal user,
        string? clientId,
        CancellationToken cancellationToken = default)
    {
        if (user.IsInRole(Roles.Owner))
        {
            return clientId is not null && ClientMapper.TryParseClientId(clientId, out var id)
                ? await clientRepository.GetByIdAsync(id, cancellationToken)
                : null;
        }

        var authUserId = user.GetAuthUserId();

        return string.IsNullOrWhiteSpace(authUserId)
            ? null
            : await clientRepository.GetByAuthUserIdAsync(authUserId, cancellationToken);
    }
}
