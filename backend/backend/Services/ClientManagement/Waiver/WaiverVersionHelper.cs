using backend.DTOs.ClientManagement.Waivers;
using backend.Models.ClientManagement.Waivers;

namespace backend.Services.ClientManagement.Waivers;

/// <summary>Helpers for waiver versions, used by WaiverService.</summary>
public static class WaiverVersionHelper
{
    /// <summary>A new version of a waiver from the Owner's request, with its text trimmed.</summary>
    public static WaiverVersion NewVersion(
        WaiverId waiverId,
        int versionNumber,
        CreateWaiverDTO request,
        DateTimeOffset createdAt) => new()
    {
        WaiverId = waiverId,
        VersionNumber = versionNumber,
        TitleFr = request.TitleFr.Trim(),
        TitleEn = request.TitleEn.Trim(),
        BodyFr = request.BodyFr.Trim(),
        BodyEn = request.BodyEn.Trim(),
        CreatedAt = createdAt,
    };

    /// <summary>
    /// True when both versions have the same titles and bodies. Saving the same text
    /// again would make clients sign again for nothing.
    /// </summary>
    public static bool HasSameText(WaiverVersion current, WaiverVersion next) =>
        current.TitleFr == next.TitleFr &&
        current.TitleEn == next.TitleEn &&
        current.BodyFr == next.BodyFr &&
        current.BodyEn == next.BodyEn;
}
