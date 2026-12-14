namespace backend.Models.ArtistResourceRental.Artist;

public class Artist
{
    public ArtistId ArtistId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string? Email { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;

    public string? Notes { get; set; }

    public bool IsAuthorized { get; set; } = false;

    public string? AuthUserId { get; set; }
}