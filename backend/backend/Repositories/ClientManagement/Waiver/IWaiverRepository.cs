using backend.Models.ClientManagement.Waivers;

namespace backend.Repositories.ClientManagement.Waivers;

/// <summary>
/// Persistence port for waivers and their versions. Versions can only be added:
/// there is no method to change or remove one. Waivers are returned with only
/// their current (newest) version; GetVersionsAsync reads the whole history.
/// </summary>
public interface IWaiverRepository
{
    Task<IReadOnlyList<Waiver>> GetAllAsync(CancellationToken cancellationToken = default);

    Task<Waiver?> FindByIdAsync(WaiverId waiverId, CancellationToken cancellationToken = default);

    /// <summary>The waivers among these ids that exist; unknown ids are left out.</summary>
    Task<IReadOnlyList<Waiver>> FindAllByIdAsync(
        IReadOnlyCollection<WaiverId> waiverIds,
        CancellationToken cancellationToken = default);

    /// <summary>Every version of the waiver, newest first; null when the waiver is unknown.</summary>
    Task<IReadOnlyList<WaiverVersion>?> GetVersionsAsync(
        WaiverId waiverId,
        CancellationToken cancellationToken = default);

    /// <summary>Stores a new waiver with its first version and returns it with its ids.</summary>
    Task<Waiver> AddAsync(Waiver waiver, CancellationToken cancellationToken = default);

    /// <summary>Stores the next version of an existing waiver and returns it with its id.</summary>
    Task<WaiverVersion> AddVersionAsync(WaiverVersion version, CancellationToken cancellationToken = default);
}
