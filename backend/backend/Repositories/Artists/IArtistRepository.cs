using backend.Models.Artists;

namespace backend.Repositories.Artists;

public interface IArtistRepository
{
    Task<Artist?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default);

    Task CreateAsync(
        Artist artist,
        CancellationToken cancellationToken = default);
}