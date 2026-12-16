using backend.DTOs.ArtistResourceRental.Artist;
using ArtistModel = backend.Models.ArtistResourceRental.Artist.Artist;

namespace backend.Mappers.ArtistResourceRental.Artist;

public static class ArtistMapper
{
    public static OwnerArtistSummaryDTO ToOwnerSummary(
        ArtistModel artist)
    {
        return new OwnerArtistSummaryDTO
        {
            ArtistId = artist.ArtistId.Value.ToString(),
            Name = artist.Name,
            Email = artist.Email,
            PhoneNumber = artist.PhoneNumber,
            IsAuthorized = artist.IsAuthorized
        };
    }

    public static OwnerArtistProfileDTO ToOwnerProfile(
        ArtistModel artist)
    {
        return new OwnerArtistProfileDTO
        {
            ArtistId = artist.ArtistId.Value.ToString(),
            Name = artist.Name,
            Email = artist.Email,
            PhoneNumber = artist.PhoneNumber,
            Notes = artist.Notes,
            IsAuthorized = artist.IsAuthorized
        };
    }
}