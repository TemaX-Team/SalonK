using backend.Models.ClientManagement;
using backend.Repositories.ClientManagement;

namespace backend.Services.ClientManagement;

public class ClientReportQueryService : IClientReportQueryService
{
    private readonly IClientReportRepository _repository;

    public ClientReportQueryService(
        IClientReportRepository repository)
    {
        _repository = repository;
    }

    public Task<int> CountByClientIdAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default)
    {
        return _repository.CountByClientIdAsync(
            clientId,
            cancellationToken);
    }

    public Task<IReadOnlyDictionary<ClientId, int>> GetReportCountsAsync(
        CancellationToken cancellationToken = default)
    {
        return _repository.GetReportCountsAsync(
            cancellationToken);
    }
}