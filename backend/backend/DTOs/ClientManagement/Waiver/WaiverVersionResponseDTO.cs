using backend.Models.ClientManagement.Waivers;

namespace backend.DTOs.ClientManagement.Waivers;

/// <summary>One saved version of a waiver, as shown in its history.</summary>
public sealed record WaiverVersionResponseDTO(
    uint WaiverVersionId,
    uint WaiverId,
    int VersionNumber,
    string TitleFr,
    string TitleEn,
    string BodyFr,
    string BodyEn,
    DateTimeOffset CreatedAt)
{
    public static WaiverVersionResponseDTO From(WaiverVersion version) =>
        new(version.WaiverVersionId.Value,
            version.WaiverId.Value,
            version.VersionNumber,
            version.TitleFr,
            version.TitleEn,
            version.BodyFr,
            version.BodyEn,
            version.CreatedAt);
}
