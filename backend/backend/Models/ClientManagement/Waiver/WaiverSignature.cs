namespace backend.Models.ClientManagement.Waivers;

/// <summary>
/// Fill out waiver: a client's electronic signature of one exact waiver version.
/// It belongs to the client, not to an appointment, so it is reused for every
/// later booking until the owner saves a new version of the waiver. Immutable:
/// the database refuses any UPDATE or DELETE on it (TR_WaiverSignatures_Immutable),
/// and a client signs a version at most once.
/// </summary>
public class WaiverSignature
{
    public WaiverSignatureId WaiverSignatureId { get; init; }

    public ClientId ClientId { get; init; }

    public WaiverVersionId WaiverVersionId { get; init; }

    /// <summary>The exact text the client signed.</summary>
    public WaiverVersion WaiverVersion { get; init; } = null!;

    /// <summary>The full name the client typed to sign.</summary>
    public string SignedName { get; init; } = string.Empty;

    /// <summary>The language the client read the waiver in: "fr" or "en".</summary>
    public string Language { get; init; } = string.Empty;

    public DateTimeOffset SignedAt { get; init; }
}
