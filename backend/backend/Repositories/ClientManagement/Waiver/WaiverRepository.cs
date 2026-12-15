using backend.Data;
using backend.Models.ClientManagement.Waivers;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.ClientManagement.Waivers;

/// <summary>EF Core implementation of the waiver repository.</summary>
public sealed class WaiverRepository(SalonKDbContext db) : IWaiverRepository
{
    public async Task<IReadOnlyList<Waiver>> GetAllAsync(CancellationToken cancellationToken = default) =>
        await WaiversWithCurrentVersion()
            .OrderBy(w => w.WaiverId)
            .ToListAsync(cancellationToken);

    public Task<Waiver?> FindByIdAsync(WaiverId waiverId, CancellationToken cancellationToken = default) =>
        WaiversWithCurrentVersion()
            .SingleOrDefaultAsync(w => w.WaiverId == waiverId, cancellationToken);

    public async Task<IReadOnlyList<Waiver>> FindAllByIdAsync(
        IReadOnlyCollection<WaiverId> waiverIds,
        CancellationToken cancellationToken = default) =>
        await WaiversWithCurrentVersion()
            .Where(w => waiverIds.Contains(w.WaiverId))
            .OrderBy(w => w.WaiverId)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<WaiverVersion>?> GetVersionsAsync(
        WaiverId waiverId,
        CancellationToken cancellationToken = default)
    {
        if (!await db.Waivers.AnyAsync(w => w.WaiverId == waiverId, cancellationToken))
            return null;

        return await db.WaiverVersions
            .AsNoTracking()
            .Where(v => v.WaiverId == waiverId)
            .OrderByDescending(v => v.VersionNumber)
            .ToListAsync(cancellationToken);
    }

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

    /// <summary>
    /// Each waiver with only its newest version: a waiver edited many times costs
    /// no more to read than a new one. The history is read by GetVersionsAsync.
    /// </summary>
    private IQueryable<Waiver> WaiversWithCurrentVersion() =>
        db.Waivers
            .AsNoTracking()
            .Include(w => w.Versions.OrderByDescending(v => v.VersionNumber).Take(1));
}
