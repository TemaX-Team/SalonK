using backend.Data;
using backend.Models.ClientManagement.Waivers;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.ClientManagement.Waivers;

/// <summary>EF Core implementation of the waiver repository.</summary>
public sealed class WaiverRepository(SalonKDbContext db) : IWaiverRepository
{
    public async Task<IReadOnlyList<Waiver>> GetAllAsync(CancellationToken cancellationToken = default) =>
        await WaiversWithVersions()
            .OrderBy(w => w.WaiverId)
            .ToListAsync(cancellationToken);

    public Task<Waiver?> FindByIdAsync(WaiverId waiverId, CancellationToken cancellationToken = default) =>
        WaiversWithVersions()
            .SingleOrDefaultAsync(w => w.WaiverId == waiverId, cancellationToken);

    public async Task<IReadOnlyList<Waiver>> FindByIdsAsync(
        IReadOnlyCollection<WaiverId> waiverIds,
        CancellationToken cancellationToken = default) =>
        await WaiversWithVersions()
            .Where(w => waiverIds.Contains(w.WaiverId))
            .OrderBy(w => w.WaiverId)
            .ToListAsync(cancellationToken);

    public async Task<Waiver> AddAsync(Waiver waiver, CancellationToken cancellationToken = default)
    {
        db.Waivers.Add(waiver);
        await db.SaveChangesAsync(cancellationToken);
        return waiver;
    }

    public async Task<WaiverVersion> AddVersionAsync(WaiverVersion version, CancellationToken cancellationToken = default)
    {
        db.WaiverVersions.Add(version);
        await db.SaveChangesAsync(cancellationToken);
        return version;
    }

    private IQueryable<Waiver> WaiversWithVersions() =>
        db.Waivers
            .AsNoTracking()
            .Include(w => w.Versions);
}
