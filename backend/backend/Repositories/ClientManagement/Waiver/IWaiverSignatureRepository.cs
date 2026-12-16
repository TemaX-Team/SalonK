using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;

namespace backend.Repositories.ClientManagement.Waivers;

/// <summary>
/// Persistence port for waiver signatures. A signature can only be added: there is
/// no method to change or remove one. A client signs a waiver version at most once.
/// </summary>
public interface IWaiverSignatureRepository
{
    /// <summary>Every signature of the client, newest first, with the version signed.</summary>
    Task<IReadOnlyList<WaiverSignature>> GetByClientAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default);

    /// <summary>The client's signature of this version, or null.</summary>
    Task<WaiverSignature?> FindAsync(
        ClientId clientId,
        WaiverVersionId waiverVersionId,
        CancellationToken cancellationToken = default);

    /// <summary>The client's signatures among these versions.</summary>
    Task<IReadOnlyList<WaiverSignature>> FindForVersionsAsync(
        ClientId clientId,
        IReadOnlyCollection<WaiverVersionId> waiverVersionIds,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Stores a new signature and returns it with its id. Null when the client already
    /// signed this version, such as when a simultaneous request (a double-click) saved
    /// it first: there is only ever one signature per client and version.
    /// </summary>
    Task<WaiverSignature?> TryAddAsync(WaiverSignature signature, CancellationToken cancellationToken = default);
}
