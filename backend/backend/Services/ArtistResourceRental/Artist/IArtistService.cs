using backend.DTOs.ArtistResourceRental.Artist;

namespace backend.Services.ArtistResourceRental.Artist;

public interface IArtistService
{
    Task<bool> ExistsAsync(
        string authUserId,
        CancellationToken cancellationToken = default);

    Task CreateArtistAsync(
        string authUserId,
        string name,
        string email,
        string? phoneNumber,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<OwnerArtistSummaryDTO>> SearchArtistsAsync(
        string? searchTerm,
        CancellationToken cancellationToken = default);

    Task<OwnerArtistProfileDTO?> GetOwnerArtistProfileAsync(
        string artistId,
        CancellationToken cancellationToken = default);

    Task<OwnerArtistProfileDTO?> UpdateArtistProfileAsync(
        string artistId,
        UpdateArtistProfileDTO request,
        CancellationToken cancellationToken = default);
}