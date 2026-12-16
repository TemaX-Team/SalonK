using backend.Data;
using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace backend.Repositories.ClientManagement.Waivers;

/// <summary>
/// EF Core implementation of the waiver signature repository. Signatures are
/// read with the waiver version they are for, so the exact text signed can be shown.
/// </summary>
public sealed class WaiverSignatureRepository(SalonKDbContext db) : IWaiverSignatureRepository
{
    private const string OneSignaturePerVersion = "IX_WaiverSignatures_ClientId_WaiverVersionId";

    public async Task<IReadOnlyList<WaiverSignature>> GetByClientAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default) =>
        await WithVersion()
            .Where(s => s.ClientId == clientId)
            .OrderByDescending(s => s.SignedAt)
            .ThenByDescending(s => s.WaiverSignatureId)
            .ToListAsync(cancellationToken);

    public Task<WaiverSignature?> FindAsync(
        ClientId clientId,
        WaiverVersionId waiverVersionId,
        CancellationToken cancellationToken = default) =>
        WithVersion()
            .SingleOrDefaultAsync(
                s => s.ClientId == clientId && s.WaiverVersionId == waiverVersionId,
                cancellationToken);

    public async Task<IReadOnlyList<WaiverSignature>> FindForVersionsAsync(
        ClientId clientId,
        IReadOnlyCollection<WaiverVersionId> waiverVersionIds,
        CancellationToken cancellationToken = default) =>
        await WithVersion()
            .Where(s => s.ClientId == clientId && waiverVersionIds.Contains(s.WaiverVersionId))
            .ToListAsync(cancellationToken);

    /// <summary>
    /// Stores only the signature row. The version it points to already exists and is
    /// immutable, so it is never inserted or updated here, even when the signature
    /// carries a copy of it read elsewhere. The unique index keeps one signature per
    /// client and version: when it refuses the row, nothing is saved and null is returned.
    /// </summary>
    public async Task<WaiverSignature?> TryAddAsync(WaiverSignature signature, CancellationToken cancellationToken = default)
    {
        var row = new WaiverSignature
        {
            ClientId = signature.ClientId,
            WaiverVersionId = signature.WaiverVersionId,
            SignedName = signature.SignedName,
            Language = signature.Language,
            SignedAt = signature.SignedAt,
        };

        var entry = db.WaiverSignatures.Add(row);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException error) when (error.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
            ConstraintName: OneSignaturePerVersion,
        })
        {
            // Not retried by a later save in the same request.
            entry.State = EntityState.Detached;
            return null;
        }

        var version = signature.WaiverVersion ?? await db.WaiverVersions
            .AsNoTracking()
            .SingleAsync(v => v.WaiverVersionId == signature.WaiverVersionId, cancellationToken);

        return new WaiverSignature
        {
            WaiverSignatureId = row.WaiverSignatureId,
            ClientId = row.ClientId,
            WaiverVersionId = row.WaiverVersionId,
            WaiverVersion = version,
            SignedName = row.SignedName,
            Language = row.Language,
            SignedAt = row.SignedAt,
        };
    }

    private IQueryable<WaiverSignature> WithVersion() =>
        db.WaiverSignatures
            .AsNoTracking()
            .Include(s => s.WaiverVersion);
}
