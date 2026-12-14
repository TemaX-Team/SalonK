using System.ComponentModel.DataAnnotations;

namespace backend.DTOs.ArtistResourceRental.Artist;

public class UpdateArtistProfileDTO
{
    [Required]
    [MaxLength(150)]
    [RegularExpression(@"^(?=.*\p{L})[\p{L}\p{M} .'\u2019\u00B7\p{Pd}]+\z")]
    public string Name { get; set; } = string.Empty;

    [Required]
    [EmailAddress]
    [MaxLength(254)]
    [RegularExpression(@"^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+\z")]
    public string Email { get; set; } = string.Empty;

    [MaxLength(10)]
    [RegularExpression(@"^[0-9]{10}$")]
    public string? PhoneNumber { get; set; }

    [MaxLength(2000)]
    public string? Notes { get; set; }
}