namespace backend.Models.ClientManagement.Waivers;

/// <summary>
/// A waiver a service can require (Client Management &amp; Consent). This is only
/// the waiver's identity: what it says is in its versions, which are never changed.
/// Editing a waiver saves its next version, so every earlier version stays on
/// record. Services point to the waiver, so they always ask for its current version.
/// </summary>
public class Waiver
{
    public WaiverId WaiverId { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    /// <summary>Whether services can still require it. Never changes a version.</summary>
    public bool Active { get; set; } = true;

    public List<WaiverVersion> Versions { get; set; } = new();

    /// <summary>The version clients are asked to sign: the highest version number.</summary>
    public WaiverVersion CurrentVersion => Versions.MaxBy(version => version.VersionNumber)!;
}
