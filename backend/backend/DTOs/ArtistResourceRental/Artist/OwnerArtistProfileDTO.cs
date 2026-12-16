namespace backend.DTOs.ArtistResourceRental.Artist;

public class OwnerArtistProfileDTO
{
    public string ArtistId { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string? Email { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;

    public string? Notes { get; set; }

    /// <summary>SLK-64: false while the owner has not approved the artist.</summary>
    public bool IsAuthorized { get; set; }
}