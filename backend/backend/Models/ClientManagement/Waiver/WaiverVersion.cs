namespace backend.Models.ClientManagement.Waivers;

/// <summary>
/// What a waiver says at one point in time, in French and English. Immutable:
/// its values are only set when it is created, there is no endpoint to change or
/// delete one, and the database refuses any UPDATE or DELETE on it
/// (TR_WaiverVersions_Immutable). A client's signature will point to the exact
/// version they signed.
/// </summary>
public class WaiverVersion
{
    public WaiverVersionId WaiverVersionId { get; init; }

    public WaiverId WaiverId { get; init; }

    /// <summary>1 for the first version, then 2, 3… for each edit.</summary>
    public int VersionNumber { get; init; }

    public string TitleFr { get; init; } = string.Empty;
    public string TitleEn { get; init; } = string.Empty;

    public string BodyFr { get; init; } = string.Empty;
    public string BodyEn { get; init; } = string.Empty;

    public DateTimeOffset CreatedAt { get; init; }
}
