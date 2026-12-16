using System.Security.Claims;
using System.ComponentModel.DataAnnotations;
using backend.Authorization;
using backend.DTOs.ClientManagement;
using backend.DTOs.AppointmentBooking.Appointment.Client;
using backend.Models.ClientManagement;
using backend.Repositories.ClientManagement;
using backend.Mappers;

namespace backend.Services.ClientManagement;

public class ClientService : IClientService
{
    private readonly IClientRepository _clientRepository;
    private readonly IClientReportQueryService _reportQueryService;

    public ClientService(
        IClientRepository clientRepository,
        IClientReportQueryService reportQueryService)
    {
        _clientRepository = clientRepository;
        _reportQueryService = reportQueryService;
    }



    public async Task<bool> ExistsAsync(
        string authUserId,
        CancellationToken cancellationToken = default)
    {
        var client = await _clientRepository
            .GetByAuthUserIdAsync(
                authUserId,
                cancellationToken);

        return client is not null;
    }

    public async Task CreateClientAsync(
        string authUserId,
        string fullName,
        string email,
        string? phoneNumber,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            throw new ArgumentException("Email is required.");
        }

        var client = new Client
        {
            AuthUserId = authUserId,
            FullName = fullName.Trim(),
            Email = email.Trim(),
            PhoneNumber = phoneNumber?.Trim() ?? string.Empty
        };

        await _clientRepository.CreateAsync(
            client,
            cancellationToken);
    }



    public async Task<ClientProfileDTO?> GetMyProfileAsync(
        ClaimsPrincipal user,
        CancellationToken cancellationToken = default)
    {
        var client = await FindSignedInClientAsync(
            user,
            cancellationToken);

        return client is null
            ? null
            : ClientMapper.ToProfileDTO(client);
    }

    public async Task<ClientProfileDTO?> UpdateMyProfileAsync(
    ClaimsPrincipal user,
    UpdateOwnProfileDTO request,
    CancellationToken cancellationToken = default)
    {
        if (!user.IsInRole(Roles.Client))
        {
            return null;
        }

        Validator.ValidateObject(
            request,
            new ValidationContext(request),
            validateAllProperties: true);

        var client = await FindSignedInClientAsync(
            user,
            cancellationToken);

        if (client is null)
        {
            return null;
        }

        client.FullName = request.FullName.Trim();
        client.Email = request.Email.Trim();
        client.PhoneNumber =
            request.PhoneNumber?.Trim() ?? string.Empty;

        await _clientRepository.UpdateAsync(
            client,
            cancellationToken);

        return ClientMapper.ToProfileDTO(client);
    }

    public async Task<IReadOnlyList<ClientAppointmentDTO>?> GetMyAppointmentsAsync(
        ClaimsPrincipal user,
        CancellationToken cancellationToken = default)
    {
        var client = await FindSignedInClientAsync(
            user,
            cancellationToken);

        if (client is null)
        {
            return null;
        }

        var appointments = await _clientRepository
            .GetAppointmentsForClientAsync(
                client.ClientId,
                cancellationToken);

        return appointments
            .Select(ClientMapper.ToAppointmentDTO)
            .ToList();
    }

    public async Task<Client?> FindClientToBookForAsync(
        ClaimsPrincipal user,
        string? clientId,
        CancellationToken cancellationToken = default)
    {
        if (user.IsInRole(Roles.Owner))
        {
            return clientId is not null &&
                   ClientMapper.TryParseClientId(clientId, out var id)
                ? await _clientRepository.GetByIdAsync(
                    id,
                    cancellationToken)
                : null;
        }

        return await FindSignedInClientAsync(
            user,
            cancellationToken);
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

        if (!user.IsInRole(Roles.Client) ||
            !ClientMapper.TryParseClientId(clientId, out var id))
        {
            return false;
        }

        var ownClient = await FindSignedInClientAsync(
            user,
            cancellationToken);

        return ownClient is not null &&
               ownClient.ClientId == id;
    }

    public async Task<ClientProfileDTO?> GetClientAsync(
        string clientId,
        CancellationToken cancellationToken = default)
    {
        if (!ClientMapper.TryParseClientId(clientId, out var id))
        {
            return null;
        }

        var client = await _clientRepository.GetByIdAsync(
            id,
            cancellationToken);

        return client is null
            ? null
            : ClientMapper.ToProfileDTO(client);
    }

    private Task<Client?> FindSignedInClientAsync(
        ClaimsPrincipal user,
        CancellationToken cancellationToken)
    {
        var authUserId = user.GetAuthUserId();

        return string.IsNullOrWhiteSpace(authUserId)
            ? Task.FromResult<Client?>(null)
            : _clientRepository.GetByAuthUserIdAsync(
                authUserId,
                cancellationToken);
    }



    public async Task<IReadOnlyList<OwnerClientSummaryDTO>> SearchClientsAsync(
        string? searchTerm,
        CancellationToken cancellationToken = default)
    {
        var clients = await _clientRepository.SearchAsync(
            searchTerm,
            cancellationToken);

        var reportCounts =
            await _reportQueryService.GetReportCountsAsync(
                cancellationToken);

        return clients
            .Select(client =>
            {
                var dto = ClientMapper.ToOwnerSummaryDTO(client);

                dto.IsFlagged = ClientFlaggingPolicy.IsFlagged(
                    reportCounts.GetValueOrDefault(client.ClientId));

                return dto;
            })
            .ToList();
    }

    public async Task<OwnerClientProfileDTO?> GetOwnerClientProfileAsync(
        string clientId,
        CancellationToken cancellationToken = default)
    {
        if (!ClientMapper.TryParseClientId(clientId, out var id))
        {
            return null;
        }

        var client = await _clientRepository.GetByIdAsync(
            id,
            cancellationToken);

        if (client is null)
        {
            return null;
        }

        var appointments = await _clientRepository
            .GetAppointmentsForClientAsync(
                id,
                cancellationToken);

        var profile = ClientMapper.ToOwnerProfileDTO(
            client,
            appointments);

        profile.IsFlagged = await IsClientFlaggedAsync(
            id,
            cancellationToken);

        return profile;
    }

    public async Task<OwnerClientProfileDTO?> UpdateClientProfileAsync(
        string clientId,
        UpdateClientProfileDTO request,
        CancellationToken cancellationToken = default)
    {
        Validator.ValidateObject(
            request,
            new ValidationContext(request),
            validateAllProperties: true);

        if (!ClientMapper.TryParseClientId(clientId, out var id))
        {
            return null;
        }

        var client = await _clientRepository.GetByIdAsync(
            id,
            cancellationToken);

        if (client is null)
        {
            return null;
        }

        client.FullName = request.FullName.Trim();
        client.Email = request.Email.Trim();
        client.PhoneNumber =
            request.PhoneNumber?.Trim() ?? string.Empty;

        client.Notes = string.IsNullOrWhiteSpace(request.Notes)
            ? null
            : request.Notes.Trim();

        await _clientRepository.UpdateAsync(
            client,
            cancellationToken);

        var appointments = await _clientRepository
            .GetAppointmentsForClientAsync(
                id,
                cancellationToken);

        var profile = ClientMapper.ToOwnerProfileDTO(
            client,
            appointments);

        profile.IsFlagged = await IsClientFlaggedAsync(
            id,
            cancellationToken);

        return profile;
    }

    private async Task<bool> IsClientFlaggedAsync(
        ClientId clientId,
        CancellationToken cancellationToken)
    {
        var reportCount =
            await _reportQueryService.CountByClientIdAsync(
                clientId,
                cancellationToken);

        return ClientFlaggingPolicy.IsFlagged(reportCount);
    }
}