using backend.Models.Reservations.Artists;
using backend.Repositories.Reservations.Artists;

namespace backend.Tests.TestDoubles;

public class TestArtistRepository : IArtistRepository
{
    public List<Artist> Artists { get; } = new();

    public Task<Artist?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        return Task.FromResult(
            Artists.FirstOrDefault(
                a => a.AuthUserId == authUserId));
    }

    public Task CreateAsync(
        Artist artist,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        Artists.Add(artist);

        return Task.CompletedTask;
    }
}