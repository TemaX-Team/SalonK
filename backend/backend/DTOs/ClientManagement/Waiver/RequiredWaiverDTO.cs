using backend.Services.ClientManagement.Waivers;

namespace backend.DTOs.ClientManagement.Waivers;

/// <summary>
/// A waiver the selected services require: its current version, and whether the
/// signed-in client already signed that version (then SignedAt says when).
/// </summary>
public sealed record RequiredWaiverDTO(
    uint WaiverId,
    uint WaiverVersionId,
    int VersionNumber,
    string TitleFr,
    string TitleEn,
    string BodyFr,
    string BodyEn,
    bool Signed,
    DateTimeOffset? SignedAt)
{
    public static RequiredWaiverDTO From(RequiredWaiver required)
    {
        var current = required.Waiver.CurrentVersion;
        return new(
            required.Waiver.WaiverId.Value,
            current.WaiverVersionId.Value,
            current.VersionNumber,
            current.TitleFr,
            current.TitleEn,
            current.BodyFr,
            current.BodyEn,
            required.Signed,
            required.Signature?.SignedAt);
    }
}
