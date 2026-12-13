using ArtistModel = global::backend.Models.ArtistResourceRental.Artist.Artist;
using backend.Models.ArtistResourceRental.Artist;

namespace backend.Repositories.ArtistResourceRental.Artist;

public interface IArtistRepository
{
    Task<ArtistModel?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default);

    Task CreateAsync(
        ArtistModel artist,
        CancellationToken cancellationToken = default);

    Task<ArtistModel?> GetByIdAsync(
        ArtistId artistId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ArtistModel>> GetAuthorizedArtistsAsync(
        CancellationToken cancellationToken = default);
}