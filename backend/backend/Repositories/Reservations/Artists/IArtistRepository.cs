using backend.Models.Reservations.Artists;

namespace backend.Repositories.Reservations.Artists;

public interface IArtistRepository
{
    Task<Artist?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default);

    Task CreateAsync(
        Artist artist,
        CancellationToken cancellationToken = default);
}