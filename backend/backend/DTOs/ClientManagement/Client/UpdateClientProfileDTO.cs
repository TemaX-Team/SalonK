using System.ComponentModel.DataAnnotations;

namespace backend.DTOs.ClientManagement;

public class UpdateClientProfileDTO
{
    [Required]
    [MaxLength(150)]
    public string FullName { get; set; } = string.Empty;

    [Required]
    [EmailAddress]
    [MaxLength(254)]
    public string Email { get; set; } = string.Empty;

    [MaxLength(16)]
    [RegularExpression(@"^(\+?[0-9]{7,15})?$")]
    public string? PhoneNumber { get; set; }

    [MaxLength(2000)]
    public string? Notes { get; set; }
}