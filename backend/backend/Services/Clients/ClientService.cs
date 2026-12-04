using System.Security.Claims;
using backend.Authorization;
using backend.DTOs.Clients;
using backend.Models.Clients;
using backend.Repositories.Clients;

namespace backend.Services.Clients;

public class ClientService : IClientService
{
    private static readonly TimeZoneInfo SalonTimeZone =
        TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

    private readonly IClientRepository _clientRepository;

    public ClientService(IClientRepository clientRepository)
    {
        _clientRepository = clientRepository;
    }

    public async Task<ClientProfileDTO?> GetMyProfileAsync(
        ClaimsPrincipal user,
        CancellationToken cancellationToken = default)
    {
        var client = await FindSignedInClientAsync(user, cancellationToken);

        return client is null ? null : MapProfile(client);
    }

    public async Task<IReadOnlyList<ClientAppointmentDTO>?> GetMyAppointmentsAsync(
        ClaimsPrincipal user,
        CancellationToken cancellationToken = default)
    {
        var client = await FindSignedInClientAsync(user, cancellationToken);
        if (client is null)
        {
            return null;
        }

        var appointments = await _clientRepository
            .GetAppointmentsForClientAsync(client.ClientId, cancellationToken);

        return appointments
            .Select(a => new ClientAppointmentDTO
            {
                AppointmentId = a.AppointmentId.Value.ToString(),
                ServiceNamesFr = a.Services.Select(s => s.NameFr).ToList(),
                ServiceNamesEn = a.Services.Select(s => s.NameEn).ToList(),
                StartTime = TimeZoneInfo.ConvertTime(a.AppointmentStartTime, SalonTimeZone),
                EndTime = TimeZoneInfo.ConvertTime(a.AppointmentEndTime, SalonTimeZone),
                Status = a.Status.ToString()
            })
            .ToList();
    }

    public async Task<bool> CanViewClientAsync(
        ClaimsPrincipal user,
        string clientId,
        CancellationToken cancellationToken = default)
    {
        if (user.IsInRole(Roles.Owner))
        {
            return true;
        }

        if (!user.IsInRole(Roles.Client) || !TryParseClientId(clientId, out var id))
        {
            return false;
        }

        var ownClient = await FindSignedInClientAsync(user, cancellationToken);

        return ownClient is not null && ownClient.ClientId == id;
    }

    public async Task<ClientProfileDTO?> GetClientAsync(
        string clientId,
        CancellationToken cancellationToken = default)
    {
        if (!TryParseClientId(clientId, out var id))
        {
            return null;
        }

        var client = await _clientRepository.GetByIdAsync(id, cancellationToken);

        return client is null ? null : MapProfile(client);
    }

    private Task<Client?> FindSignedInClientAsync(
        ClaimsPrincipal user,
        CancellationToken cancellationToken)
    {
        var authUserId = user.GetAuthUserId();

        return string.IsNullOrWhiteSpace(authUserId)
            ? Task.FromResult<Client?>(null)
            : _clientRepository.GetByAuthUserIdAsync(authUserId, cancellationToken);
    }

    private static bool TryParseClientId(string value, out ClientId clientId)
    {
        clientId = default;
        if (!uint.TryParse(value, out uint raw) || raw == 0)
        {
            return false;
        }

        clientId = new ClientId(raw);
        return true;
    }

    private static ClientProfileDTO MapProfile(Client client) => new()
    {
        ClientId = client.ClientId.Value.ToString(),
        FullName = client.FullName,
        Email = client.Email,
        PhoneNumber = client.PhoneNumber
    };
}
