using backend.Models.Clients;

namespace backend.Repositories.Clients;

public interface IClientRepository
{
    Task<Client?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default);

    Task CreateAsync(
        Client client,
        CancellationToken cancellationToken = default);
}