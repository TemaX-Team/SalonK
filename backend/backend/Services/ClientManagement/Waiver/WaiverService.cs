using backend.DTOs.ClientManagement.Waivers;
using backend.Models.ClientManagement.Waivers;
using backend.Repositories.ClientManagement.Waivers;

namespace backend.Services.ClientManagement.Waivers;

/// <summary>
/// Business rules for the Owner's waivers. Waivers are immutable: adding one saves
/// version 1, and editing one saves its next version. A saved version is never
/// changed or removed, so what a client signed always stays on record.
/// </summary>
public sealed class WaiverService(IWaiverRepository repository)
{
    public Task<IReadOnlyList<Waiver>> GetWaiversAsync(CancellationToken cancellationToken = default) =>
        repository.GetAllAsync(cancellationToken);

    public Task<Waiver?> GetWaiverAsync(WaiverId waiverId, CancellationToken cancellationToken = default) =>
        repository.FindByIdAsync(waiverId, cancellationToken);

    /// <summary>Every version of the waiver, newest first; null when the waiver is unknown.</summary>
    public async Task<IReadOnlyList<WaiverVersion>?> GetVersionsAsync(
        WaiverId waiverId,
        CancellationToken cancellationToken = default)
    {
        var waiver = await repository.FindByIdAsync(waiverId, cancellationToken);
        return waiver?.Versions.OrderByDescending(v => v.VersionNumber).ToList();
    }

    /// <summary>Adds a waiver from a request already checked by CreateWaiverDTO's rules.</summary>
    public Task<Waiver> CreateWaiverAsync(CreateWaiverDTO request, CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        var waiver = new Waiver
        {
            CreatedAt = now,
            Active = true,
            Versions = [NewVersion(default, 1, request, now)],
        };

        return repository.AddAsync(waiver, cancellationToken);
    }

    /// <summary>
    /// Edits a waiver by saving its next version. Earlier versions are left as they
    /// are. Saving the same text as the current version saves nothing, because it
    /// would make clients sign again for no change.
    /// </summary>
    public async Task<WaiverVersionResult> CreateVersionAsync(
        WaiverId waiverId,
        CreateWaiverDTO request,
        CancellationToken cancellationToken = default)
    {
        var waiver = await repository.FindByIdAsync(waiverId, cancellationToken);
        if (waiver is null)
            return new WaiverVersionResult(WaiverVersionOutcome.WaiverNotFound, null);

        var current = waiver.CurrentVersion;
        var next = NewVersion(waiverId, current.VersionNumber + 1, request, DateTimeOffset.UtcNow);
        if (SameText(current, next))
            return new WaiverVersionResult(WaiverVersionOutcome.Unchanged, waiver);

        var saved = await repository.AddVersionAsync(next, cancellationToken);
        if (!waiver.Versions.Contains(saved))
            waiver.Versions.Add(saved);

        return new WaiverVersionResult(WaiverVersionOutcome.Created, waiver);
    }

    private static WaiverVersion NewVersion(
        WaiverId waiverId,
        int versionNumber,
        CreateWaiverDTO request,
        DateTimeOffset createdAt) => new()
    {
        WaiverId = waiverId,
        VersionNumber = versionNumber,
        TitleFr = request.TitleFr.Trim(),
        TitleEn = request.TitleEn.Trim(),
        BodyFr = request.BodyFr.Trim(),
        BodyEn = request.BodyEn.Trim(),
        CreatedAt = createdAt,
    };

    private static bool SameText(WaiverVersion current, WaiverVersion next) =>
        current.TitleFr == next.TitleFr &&
        current.TitleEn == next.TitleEn &&
        current.BodyFr == next.BodyFr &&
        current.BodyEn == next.BodyEn;
}
