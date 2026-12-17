namespace backend.Models.ClientManagement.Waivers;

/// <summary>
/// Fill out waiver: a waiver a client signed, recorded on their profile
/// (Client.recordSignedWaiver in the DDD). It is for one exact template version
/// (waiverId and templateVersion) and belongs to the client, not to an appointment,
/// so it is reused for every later booking until the owner saves a new version.
/// Immutable: the database refuses any UPDATE or DELETE on it
/// (TR_SignedWaivers_Immutable), and a client signs a version at most once.
/// </summary>
public class SignedWaiver
{
    public SignedWaiverId SignedWaiverId { get; init; }

    public ClientId ClientId { get; init; }

    public WaiverId WaiverId { get; init; }

    /// <summary>The version number of the waiver that was signed.</summary>
    public int TemplateVersion { get; init; }

    /// <summary>The exact text the client signed (waiverId and templateVersion).</summary>
    public WaiverVersion WaiverVersion { get; init; } = null!;

    public Signature Signature { get; init; }

    /// <summary>The language the client read the waiver in: "fr" or "en".</summary>
    public string Language { get; init; } = string.Empty;

    public DateTimeOffset SignedDate { get; init; }
}
