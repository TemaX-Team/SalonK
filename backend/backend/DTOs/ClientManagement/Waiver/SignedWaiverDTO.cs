using backend.Models.ClientManagement.Waivers;

namespace backend.DTOs.ClientManagement.Waivers;

/// <summary>A waiver the client signed, with the exact text of the template version signed.</summary>
public sealed record SignedWaiverDTO(
    uint SignedWaiverId,
    uint WaiverId,
    int TemplateVersion,
    string TitleFr,
    string TitleEn,
    string BodyFr,
    string BodyEn,
    string Signature,
    string Language,
    DateTimeOffset SignedDate)
{
    public static SignedWaiverDTO From(SignedWaiver signedWaiver)
    {
        var version = signedWaiver.WaiverVersion;
        return new(
            signedWaiver.SignedWaiverId.Value,
            signedWaiver.WaiverId.Value,
            signedWaiver.TemplateVersion,
            version.TitleFr,
            version.TitleEn,
            version.BodyFr,
            version.BodyEn,
            signedWaiver.Signature.SignatureData,
            signedWaiver.Language,
            signedWaiver.SignedDate);
    }
}
