using backend.Models.ClientManagement.Waivers;

namespace backend.DTOs.ClientManagement.Waivers;

/// <summary>
/// A waiver with its current version. CreatedAt is when the waiver was first
/// added; UpdatedAt is when its current version was saved.
/// </summary>
public sealed record WaiverResponseDTO(
    uint WaiverId,
    bool Active,
    int VersionNumber,
    string TitleFr,
    string TitleEn,
    string BodyFr,
    string BodyEn,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    public static WaiverResponseDTO From(Waiver waiver)
    {
        var current = waiver.CurrentVersion;
        return new(
            waiver.WaiverId.Value,
            waiver.Active,
            current.VersionNumber,
            current.TitleFr,
            current.TitleEn,
            current.BodyFr,
            current.BodyEn,
            waiver.CreatedAt,
            current.CreatedAt);
    }
}
