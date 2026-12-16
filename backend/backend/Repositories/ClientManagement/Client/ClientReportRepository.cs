using backend.Data;
using backend.Models.ClientManagement;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.ClientManagement;

public class ClientReportRepository : IClientReportRepository
{
    private readonly SalonKDbContext _context;

    public ClientReportRepository(SalonKDbContext context)
    {
        _context = context;
    }

    public async Task CreateAsync(
        ClientReport report,
        CancellationToken cancellationToken = default)
    {
        _context.ClientReports.Add(report);

        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<ClientReport>> GetByClientIdAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default)
    {
        return await _context.ClientReports
            .AsNoTracking()
            .Where(r => r.ClientId == clientId)
            .OrderByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.ClientReportId)
            .ToListAsync(cancellationToken);
    }

    public Task<int> CountByClientIdAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default)
    {
        return _context.ClientReports
            .CountAsync(
                r => r.ClientId == clientId,
                cancellationToken);
    }

    public async Task<IReadOnlyDictionary<ClientId, int>>
        GetReportCountsAsync(
            CancellationToken cancellationToken = default)
    {
        return await _context.ClientReports
            .AsNoTracking()
            .GroupBy(report => report.ClientId)
            .Select(group => new
            {
                ClientId = group.Key,
                Count = group.Count()
            })
            .ToDictionaryAsync(
                item => item.ClientId,
                item => item.Count,
                cancellationToken);
    }
}