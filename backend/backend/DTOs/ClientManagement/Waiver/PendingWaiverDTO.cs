using backend.Services.ClientManagement.Waivers;

namespace backend.DTOs.ClientManagement.Waivers;

/// <summary>
/// A waiver the signed-in client still has to sign: its current version, and
/// NeededBy, the start of the first upcoming appointment that requires it.
/// </summary>
public sealed record PendingWaiverDTO(
    uint WaiverId,
    uint WaiverVersionId,
    int VersionNumber,
    string TitleFr,
    string TitleEn,
    string BodyFr,
    string BodyEn,
    DateTimeOffset NeededBy)
{
    public static PendingWaiverDTO From(PendingWaiver pending)
    {
        var current = pending.Waiver.CurrentVersion;
        return new(
            pending.Waiver.WaiverId.Value,
            current.WaiverVersionId.Value,
            current.VersionNumber,
            current.TitleFr,
            current.TitleEn,
            current.BodyFr,
            current.BodyEn,
            pending.NeededBy);
    }
}
