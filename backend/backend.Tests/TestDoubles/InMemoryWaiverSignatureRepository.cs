using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;
using backend.Repositories.ClientManagement.Waivers;

namespace backend.Tests.TestDoubles;

/// <summary>
/// Keeps waiver signatures in a list, for unit tests without a database. Like
/// WaiverSignatureRepository, a signature is only ever added: never changed or removed.
/// </summary>
public sealed class InMemoryWaiverSignatureRepository(params WaiverSignature[] signatures) : IWaiverSignatureRepository
{
    private readonly List<WaiverSignature> _signatures = signatures.ToList();
    private uint _nextId = 500;

    /// <summary>Each signature TryAddAsync stored, in order.</summary>
    public List<WaiverSignature> Added { get; } = new();

    /// <summary>
    /// The next FindAsync finds nothing, as when a simultaneous request saves the
    /// signature just after it looked.
    /// </summary>
    public bool MissesTheNextFind { get; set; }

    public Task<IReadOnlyList<WaiverSignature>> GetByClientAsync(
        ClientId clientId,
        CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<WaiverSignature>>(_signatures
            .Where(s => s.ClientId == clientId)
            .OrderByDescending(s => s.SignedAt)
            .ToList());

    public Task<WaiverSignature?> FindAsync(
        ClientId clientId,
        WaiverVersionId waiverVersionId,
        CancellationToken cancellationToken = default)
    {
        if (MissesTheNextFind)
        {
            MissesTheNextFind = false;
            return Task.FromResult<WaiverSignature?>(null);
        }

        return Task.FromResult(_signatures.SingleOrDefault(s => s.ClientId == clientId && s.WaiverVersionId == waiverVersionId));
    }

    public Task<IReadOnlyList<WaiverSignature>> FindForVersionsAsync(
        ClientId clientId,
        IReadOnlyCollection<WaiverVersionId> waiverVersionIds,
        CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<WaiverSignature>>(_signatures
            .Where(s => s.ClientId == clientId && waiverVersionIds.Contains(s.WaiverVersionId))
            .ToList());

    public Task<WaiverSignature?> TryAddAsync(WaiverSignature signature, CancellationToken cancellationToken = default)
    {
        // Like the unique index: one signature per client and version.
        if (_signatures.Any(s => s.ClientId == signature.ClientId && s.WaiverVersionId == signature.WaiverVersionId))
            return Task.FromResult<WaiverSignature?>(null);

        var stored = new WaiverSignature
        {
            WaiverSignatureId = new WaiverSignatureId(_nextId++),
            ClientId = signature.ClientId,
            WaiverVersionId = signature.WaiverVersionId,
            WaiverVersion = signature.WaiverVersion,
            SignedName = signature.SignedName,
            Language = signature.Language,
            SignedAt = signature.SignedAt,
        };
        _signatures.Add(stored);
        Added.Add(stored);
        return Task.FromResult<WaiverSignature?>(stored);
    }

    /// <summary>A stored signature of this version by this client.</summary>
    public static WaiverSignature Signature(
        ClientId clientId,
        WaiverVersion version,
        DateTimeOffset signedAt,
        string signedName = "Maria Garcia",
        string language = "fr") => new()
    {
        WaiverSignatureId = new WaiverSignatureId(version.WaiverVersionId.Value * 100 + clientId.Value),
        ClientId = clientId,
        WaiverVersionId = version.WaiverVersionId,
        WaiverVersion = version,
        SignedName = signedName,
        Language = language,
        SignedAt = signedAt,
    };
}
