using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;

namespace backend.Repositories.ClientManagement.Waivers;

/// <summary>
/// Persistence port for waivers, their versions and the waivers clients signed.
/// Versions and signed waivers can only be added: there is no method to change or
/// remove one. Waivers are returned with only their current (newest) version;
/// GetVersionsAsync reads the whole history. Signed waivers are read with the
/// version they are for, so the exact text signed can be shown.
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

    /// <summary>Every waiver the client signed, newest first.</summary>
    Task<IReadOnlyList<SignedWaiver>> GetSignedWaiversAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default);

    /// <summary>The client's signed waiver of this template version, if they signed it.</summary>
    Task<SignedWaiver?> FindSignedWaiverAsync(
        ClientId clientId,
        WaiverId waiverId,
        int templateVersion,
        CancellationToken cancellationToken = default);

    /// <summary>The client's signed waivers of these waivers, any version.</summary>
    Task<IReadOnlyList<SignedWaiver>> GetSignedWaiversForAsync(
        ClientId clientId,
        IReadOnlyCollection<WaiverId> waiverIds,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Stores a signed waiver and returns it with its id. A client signs a template
    /// version once: when they already signed it, nothing is saved and null is returned.
    /// </summary>
    Task<SignedWaiver?> TryAddSignedWaiverAsync(
        SignedWaiver signedWaiver,
        CancellationToken cancellationToken = default);
}
