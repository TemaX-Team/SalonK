using ArtistModel = backend.Models.ArtistResourceRental.Artist.Artist;
using backend.Models.ArtistResourceRental.Artist;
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

    Task<ArtistModel?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default);

    Task<ArtistModel?> GetByIdAsync(
        ArtistId artistId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ArtistSelectionDTO>> GetAuthorizedArtistsAsync(
        CancellationToken cancellationToken = default);
}