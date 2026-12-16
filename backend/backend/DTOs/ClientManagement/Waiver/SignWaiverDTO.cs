using System.ComponentModel.DataAnnotations;

namespace backend.DTOs.ClientManagement.Waivers;

/// <summary>
/// What a client sends to sign a waiver electronically (Fill out waiver). Every
/// field is required: the client ticks that they agree and types their full name.
/// They sign the exact version they read, in the language they read it in.
/// The name's length matches the WaiverSignatures table.
/// </summary>
public sealed class SignWaiverDTO
{
    public const int MaxSignedNameLength = 150;

    [Range(1, uint.MaxValue)]
    public uint WaiverId { get; set; }

    [Range(1, uint.MaxValue)]
    public uint WaiverVersionId { get; set; }

    [Required]
    [MaxLength(MaxSignedNameLength)]
    public string SignedName { get; set; } = string.Empty;

    /// <summary>The client ticked "I have read and agree to this waiver".</summary>
    [Range(typeof(bool), "true", "true", ErrorMessage = "The waiver must be agreed to.")]
    public bool Agreed { get; set; }

    /// <summary>The language the client read the waiver in: "fr" or "en".</summary>
    [Required]
    [RegularExpression("^(fr|en)$", ErrorMessage = "The language must be fr or en.")]
    public string Language { get; set; } = string.Empty;
}
