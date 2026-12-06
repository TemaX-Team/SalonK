using backend.Models.Clients;
using backend.Repositories.Clients;

namespace backend.Services.Clients;

public class ClientService : IClientService
{
    private readonly IClientRepository _clientRepository;

    public ClientService(IClientRepository clientRepository)
    {
        _clientRepository = clientRepository;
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
}