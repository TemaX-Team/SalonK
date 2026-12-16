using backend.Models.ClientManagement;

namespace backend.Repositories.ClientManagement;

public interface IClientReportRepository
{
    Task CreateAsync(
        ClientReport report,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ClientReport>> GetByClientIdAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default);

    Task<int> CountByClientIdAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default);

        Task<IReadOnlyDictionary<ClientId, int>> GetReportCountsAsync(
            CancellationToken cancellationToken = default);
}