using backend.Models.Clients;
using backend.Repositories.Clients;

namespace backend.Tests.TestDoubles;

public class TestClientRepository : IClientRepository
{
    public List<Client> Clients { get; } = new();

    public Task<Client?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        return Task.FromResult(
            Clients.FirstOrDefault(
                c => c.AuthUserId == authUserId));
    }

    public Task CreateAsync(
        Client client,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        Clients.Add(client);

        return Task.CompletedTask;
    }
}