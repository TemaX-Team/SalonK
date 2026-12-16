using backend.Models.ClientManagement.Waivers;

namespace backend.DTOs.ClientManagement.Waivers;

/// <summary>A waiver the client signed, with the exact text of the version signed.</summary>
public sealed record WaiverSignatureResponseDTO(
    uint WaiverSignatureId,
    uint WaiverId,
    uint WaiverVersionId,
    int VersionNumber,
    string TitleFr,
    string TitleEn,
    string BodyFr,
    string BodyEn,
    string SignedName,
    string Language,
    DateTimeOffset SignedAt)
{
    public static WaiverSignatureResponseDTO From(WaiverSignature signature)
    {
        var version = signature.WaiverVersion;
        return new(
            signature.WaiverSignatureId.Value,
            version.WaiverId.Value,
            signature.WaiverVersionId.Value,
            version.VersionNumber,
            version.TitleFr,
            version.TitleEn,
            version.BodyFr,
            version.BodyEn,
            signature.SignedName,
            signature.Language,
            signature.SignedAt);
    }
}
