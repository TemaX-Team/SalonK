using System.ComponentModel.DataAnnotations;

namespace backend.DTOs.ClientManagement.Waivers;

/// <summary>
/// What a client sends to sign a waiver electronically (Fill out waiver). Every
/// field is required: the client ticks that they agree and types their full name as
/// their signature. They sign the exact template version they read, in the language
/// they read it in. The signature's length matches the SignedWaivers table.
/// </summary>
public sealed class SignWaiverDTO
{
    public const int MaxSignatureLength = backend.Models.ClientManagement.Waivers.Signature.MaxLength;

    [Range(1, uint.MaxValue)]
    public uint WaiverId { get; set; }

    /// <summary>The version number of the waiver the client read.</summary>
    [Range(1, int.MaxValue)]
    public int TemplateVersion { get; set; }

    /// <summary>The full name the client typed to sign.</summary>
    [Required]
    [MaxLength(MaxSignatureLength)]
    public string Signature { get; set; } = string.Empty;

    /// <summary>The client ticked "I have read and agree to this waiver".</summary>
    [Range(typeof(bool), "true", "true", ErrorMessage = "The waiver must be agreed to.")]
    public bool Agreed { get; set; }

    /// <summary>The language the client read the waiver in: "fr" or "en".</summary>
    [Required]
    [RegularExpression("^(fr|en)$", ErrorMessage = "The language must be fr or en.")]
    public string Language { get; set; } = string.Empty;
}
