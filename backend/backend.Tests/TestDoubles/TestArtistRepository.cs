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
    public Task<List<Artist>> SearchArtistsAsync(
        string? searchTerm,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        IEnumerable<Artist> query = Artists;

        if (!string.IsNullOrWhiteSpace(searchTerm))
        {
            var term = searchTerm.Trim();

            query = query.Where(a =>
                a.Name.Contains(
                    term, StringComparison.OrdinalIgnoreCase) ||
                (a.Email?.Contains(
                    term, StringComparison.OrdinalIgnoreCase) ?? false) ||
                a.PhoneNumber.Contains(term));
        }

        return Task.FromResult(
            query.OrderBy(a => a.Name).ToList());
    }

    public Task<Artist?> GetTrackedByIdAsync(
        ArtistId artistId,
        CancellationToken cancellationToken = default)
    {
        return GetByIdAsync(artistId, cancellationToken);
    }

    public Task SaveChangesAsync(
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        return Task.CompletedTask;
    }
}