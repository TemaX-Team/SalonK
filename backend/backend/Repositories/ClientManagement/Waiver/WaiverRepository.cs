using backend.Data;
using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace backend.Repositories.ClientManagement.Waivers;

/// <summary>EF Core implementation of the waiver repository.</summary>
public sealed class WaiverRepository(SalonKDbContext db) : IWaiverRepository
{
    private const string OneSignedWaiverPerVersion = "IX_SignedWaivers_ClientId_WaiverId_TemplateVersion";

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

    public async Task<IReadOnlyList<SignedWaiver>> GetSignedWaiversAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default) =>
        await SignedWaiversWithVersion()
            .Where(s => s.ClientId == clientId)
            .OrderByDescending(s => s.SignedDate)
            .ThenByDescending(s => s.SignedWaiverId)
            .ToListAsync(cancellationToken);

    public Task<SignedWaiver?> FindSignedWaiverAsync(
        ClientId clientId,
        WaiverId waiverId,
        int templateVersion,
        CancellationToken cancellationToken = default) =>
        SignedWaiversWithVersion()
            .SingleOrDefaultAsync(
                s => s.ClientId == clientId && s.WaiverId == waiverId && s.TemplateVersion == templateVersion,
                cancellationToken);

    public async Task<IReadOnlyList<SignedWaiver>> GetSignedWaiversForAsync(
        ClientId clientId,
        IReadOnlyCollection<WaiverId> waiverIds,
        CancellationToken cancellationToken = default) =>
        await SignedWaiversWithVersion()
            .Where(s => s.ClientId == clientId && waiverIds.Contains(s.WaiverId))
            .ToListAsync(cancellationToken);

    /// <summary>
    /// Stores only the signed waiver row. The version it points to already exists and
    /// is immutable, so it is never inserted or updated here, even when the signed
    /// waiver carries a copy of it read elsewhere. The unique index keeps one signed
    /// waiver per client and template version: when it refuses the row, nothing is
    /// saved and null is returned.
    /// </summary>
    public async Task<SignedWaiver?> TryAddSignedWaiverAsync(
        SignedWaiver signedWaiver,
        CancellationToken cancellationToken = default)
    {
        var row = new SignedWaiver
        {
            ClientId = signedWaiver.ClientId,
            WaiverId = signedWaiver.WaiverId,
            TemplateVersion = signedWaiver.TemplateVersion,
            Signature = signedWaiver.Signature,
            Language = signedWaiver.Language,
            SignedDate = signedWaiver.SignedDate,
        };

        var entry = db.SignedWaivers.Add(row);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException error) when (error.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
            ConstraintName: OneSignedWaiverPerVersion,
        })
        {
            // Not retried by a later save in the same request.
            entry.State = EntityState.Detached;
            return null;
        }
        catch (DbUpdateException)
        {
            // Not retried either: the caller sees the error.
            entry.State = EntityState.Detached;
            throw;
        }

        var version = signedWaiver.WaiverVersion ?? await db.WaiverVersions
            .AsNoTracking()
            .SingleAsync(
                v => v.WaiverId == signedWaiver.WaiverId && v.VersionNumber == signedWaiver.TemplateVersion,
                cancellationToken);

        return new SignedWaiver
        {
            SignedWaiverId = row.SignedWaiverId,
            ClientId = row.ClientId,
            WaiverId = row.WaiverId,
            TemplateVersion = row.TemplateVersion,
            WaiverVersion = version,
            Signature = row.Signature,
            Language = row.Language,
            SignedDate = row.SignedDate,
        };
    }

    /// <summary>
    /// Each waiver with only its newest version: a waiver edited many times costs
    /// no more to read than a new one. The history is read by GetVersionsAsync.
    /// </summary>
    private IQueryable<Waiver> WaiversWithCurrentVersion() =>
        db.Waivers
            .AsNoTracking()
            .Include(w => w.Versions.OrderByDescending(v => v.VersionNumber).Take(1));

    private IQueryable<SignedWaiver> SignedWaiversWithVersion() =>
        db.SignedWaivers
            .AsNoTracking()
            .Include(s => s.WaiverVersion);
}
