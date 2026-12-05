using System.ComponentModel.DataAnnotations;

namespace backend.DTOs.Registration;

public class RegistrationRequestDTO
{
    [Required]
    [MaxLength(150)]
    public string FullName { get; set; } = string.Empty;

    [Required]
    [EmailAddress]
    [MaxLength(254)]
    public string? Email { get; set; }

    
    [MaxLength(16)]
    [RegularExpression(@"^\+?[0-9]{7,15}$")]
    public string PhoneNumber { get; set; } = string.Empty;
}