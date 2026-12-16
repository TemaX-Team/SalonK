using backend.Models.ClientManagement;
using backend.Repositories.ClientManagement;

namespace backend.Tests.TestDoubles;

public class TestClientReportRepository : IClientReportRepository
{
    public List<ClientReport> Reports { get; } = new();

    public Task CreateAsync(
        ClientReport report,
        CancellationToken cancellationToken = default)
    {
        Reports.Add(report);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<ClientReport>> GetByClientIdAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default)
    {
        IReadOnlyList<ClientReport> reports = Reports
            .Where(r => r.ClientId == clientId)
            .OrderByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.ClientReportId.Value)
            .ToList();

        return Task.FromResult(reports);
    }

    public Task<int> CountByClientIdAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(
            Reports.Count(r => r.ClientId == clientId));
    }

    public Task<IReadOnlyDictionary<ClientId, int>> GetReportCountsAsync(
        CancellationToken cancellationToken = default)
    {
        IReadOnlyDictionary<ClientId, int> counts = Reports
            .GroupBy(r => r.ClientId)
            .ToDictionary(g => g.Key, g => g.Count());

        return Task.FromResult(counts);
    }
}