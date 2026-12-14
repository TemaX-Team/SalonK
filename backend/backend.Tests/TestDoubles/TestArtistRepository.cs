using backend.Models.ArtistResourceRental.Artist;
using backend.Repositories.ArtistResourceRental.Artist;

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

    public Task<Artist?> GetByIdAsync(
        ArtistId artistId,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        return Task.FromResult(
            Artists.FirstOrDefault(
                a => a.ArtistId == artistId));
    }

    public Task CreateAsync(
        Artist artist,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        Artists.Add(artist);

        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<Artist>> GetAuthorizedArtistsAsync(
    CancellationToken cancellationToken = default)
    {
        IReadOnlyList<Artist> result = Artists
            .Where(artist => artist.IsAuthorized)
            .OrderBy(artist => artist.Name)
            .ToList();

        return Task.FromResult(result);
    }
}