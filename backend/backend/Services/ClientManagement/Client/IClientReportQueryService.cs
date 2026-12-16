using backend.Models.ClientManagement;

namespace backend.Services.ClientManagement;

public interface IClientReportQueryService
{
    Task<int> CountByClientIdAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyDictionary<ClientId, int>> GetReportCountsAsync(
        CancellationToken cancellationToken = default);
}