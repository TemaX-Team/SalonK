using backend.Models.ClientManagement.Waivers;
using backend.Repositories.ClientManagement.Waivers;

namespace backend.Tests.TestDoubles;

/// <summary>
/// Keeps waivers and their versions in lists, for unit tests without a database.
/// Like WaiverRepository, reads return each waiver with only its newest version,
/// and GetVersionsAsync returns the whole history.
/// </summary>
public sealed class InMemoryWaiverRepository(params Waiver[] waivers) : IWaiverRepository
{
    private readonly List<Waiver> _waivers = waivers.ToList();
    private uint _nextVersionId = 100;

    public List<Waiver> Added { get; } = new();

    public List<WaiverVersion> AddedVersions { get; } = new();

    public Task<IReadOnlyList<Waiver>> GetAllAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<Waiver>>(_waivers.OrderBy(w => w.WaiverId.Value).Select(WithNewestVersion).ToList());

    public Task<Waiver?> FindByIdAsync(WaiverId waiverId, CancellationToken cancellationToken = default) =>
        Task.FromResult(_waivers.Where(w => w.WaiverId == waiverId).Select(WithNewestVersion).SingleOrDefault());

    public Task<IReadOnlyList<Waiver>> FindAllByIdAsync(
        IReadOnlyCollection<WaiverId> waiverIds,
        CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<Waiver>>(
            _waivers.Where(w => waiverIds.Contains(w.WaiverId)).Select(WithNewestVersion).ToList());

    public Task<IReadOnlyList<WaiverVersion>?> GetVersionsAsync(
        WaiverId waiverId,
        CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<WaiverVersion>?>(_waivers
            .SingleOrDefault(w => w.WaiverId == waiverId)?
            .Versions.OrderByDescending(v => v.VersionNumber).ToList());

    public Task<Waiver> AddAsync(Waiver waiver, CancellationToken cancellationToken = default)
    {
        waiver.WaiverId = new WaiverId((uint)_waivers.Count + 1);
        var versions = waiver.Versions
            .Select(v => Copy(v, waiver.WaiverId, new WaiverVersionId(_nextVersionId++)))
            .ToList();
        waiver.Versions = versions;
        _waivers.Add(waiver);
        Added.Add(waiver);
        return Task.FromResult(waiver);
    }

    public Task<WaiverVersion> AddVersionAsync(WaiverVersion version, CancellationToken cancellationToken = default)
    {
        var stored = Copy(version, version.WaiverId, new WaiverVersionId(_nextVersionId++));
        _waivers.Single(w => w.WaiverId == version.WaiverId).Versions.Add(stored);
        AddedVersions.Add(stored);
        return Task.FromResult(stored);
    }

    /// <summary>A stored waiver whose versions say "{title} v1", "{title} v2"…</summary>
    public static Waiver Waiver(uint id, string titleFr = "Décharge", bool active = true, int versions = 1) => new()
    {
        WaiverId = new WaiverId(id),
        CreatedAt = new DateTimeOffset(2026, 12, 1, 12, 0, 0, TimeSpan.Zero),
        Active = active,
        Versions = Enumerable.Range(1, versions).Select(number => new WaiverVersion
        {
            WaiverVersionId = new WaiverVersionId(id * 10 + (uint)number),
            WaiverId = new WaiverId(id),
            VersionNumber = number,
            TitleFr = titleFr,
            TitleEn = titleFr + " (EN)",
            BodyFr = $"{titleFr} v{number}",
            BodyEn = $"{titleFr} v{number} (EN)",
            CreatedAt = new DateTimeOffset(2026, 12, number, 12, 0, 0, TimeSpan.Zero),
        }).ToList(),
    };

    private static Waiver WithNewestVersion(Waiver waiver) => new()
    {
        WaiverId = waiver.WaiverId,
        CreatedAt = waiver.CreatedAt,
        Active = waiver.Active,
        Versions = [waiver.Versions.MaxBy(v => v.VersionNumber)!],
    };

    private static WaiverVersion Copy(WaiverVersion version, WaiverId waiverId, WaiverVersionId versionId) => new()
    {
        WaiverVersionId = versionId,
        WaiverId = waiverId,
        VersionNumber = version.VersionNumber,
        TitleFr = version.TitleFr,
        TitleEn = version.TitleEn,
        BodyFr = version.BodyFr,
        BodyEn = version.BodyEn,
        CreatedAt = version.CreatedAt,
    };
}
