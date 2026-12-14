using System.ComponentModel.DataAnnotations;

namespace backend.DTOs.ClientManagement.Waivers;

/// <summary>
/// What the Owner sends to add a waiver, or to save the next version of one.
/// Titles and text are required in French and English. Lengths match the
/// WaiverVersions table.
/// </summary>
public sealed class CreateWaiverDTO
{
    public const int MaxTitleLength = 150;
    public const int MaxBodyLength = 20000;

    [Required]
    [MaxLength(MaxTitleLength)]
    public string TitleFr { get; set; } = string.Empty;

    [Required]
    [MaxLength(MaxTitleLength)]
    public string TitleEn { get; set; } = string.Empty;

    [Required]
    [MaxLength(MaxBodyLength)]
    public string BodyFr { get; set; } = string.Empty;

    [Required]
    [MaxLength(MaxBodyLength)]
    public string BodyEn { get; set; } = string.Empty;
}
