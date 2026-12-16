using System.ComponentModel.DataAnnotations;

namespace backend.DTOs.ArtistResourceRental.Artist;

/// <summary>SLK-64: the owner approves (true) or removes the approval of (false) an artist.</summary>
public sealed class SetArtistAuthorizationDTO
{
    [Required]
    public bool? IsAuthorized { get; set; }
}
