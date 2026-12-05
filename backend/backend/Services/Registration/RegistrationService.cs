using backend.DTOs.Registration;
using backend.Services.Clients;
using backend.Services.Artists;

namespace backend.Services.Registration;

public class RegistrationService : IRegistrationService
{
    private readonly IClientService _clientService;
    private readonly IArtistService _artistService;

    public RegistrationService(
        IClientService clientService,
        IArtistService artistService)
    {
        _clientService = clientService;
        _artistService = artistService;
    }

    public async Task RegisterAsync(
        string authUserId,
        string accountType,
        RegistrationRequestDTO request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(authUserId) ||
            authUserId.Length > 128)
        {
            throw new ArgumentException(
                "Invalid AuthUserId.");
        }

        if (accountType != "client" &&
            accountType != "artist")
        {
            throw new ArgumentException(
                "Invalid account type.");
        }

        if (string.IsNullOrWhiteSpace(request.FullName) ||
            string.IsNullOrWhiteSpace(request.PhoneNumber))
        {
            throw new ArgumentException(
                "Registration details are missing.");
        }

        var clientExists = await _clientService
            .ExistsAsync(authUserId, cancellationToken);

        var artistExists = await _artistService
            .ExistsAsync(authUserId, cancellationToken);

        if (clientExists || artistExists)
        {
            throw new InvalidOperationException(
                "An account already exists for this user.");
        }

        switch (accountType)
        {
            case "client":
                await _clientService.CreateClientAsync(
                    authUserId,
                    request.FullName,
                    request.Email,
                    request.PhoneNumber,
                    cancellationToken);
                break;

            case "artist":
                await _artistService.CreateArtistAsync(
                    authUserId,
                    request.FullName,
                    request.PhoneNumber,
                    cancellationToken);
                break;
        }
    }
}