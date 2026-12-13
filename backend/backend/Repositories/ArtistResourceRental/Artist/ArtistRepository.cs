using ArtistModel = global::backend.Models.ArtistResourceRental.Artist.Artist;
using backend.Data;
using backend.Models.ArtistResourceRental.Artist;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.ArtistResourceRental.Artist;

public class ArtistRepository : IArtistRepository
{
    private readonly SalonKDbContext _context;

    public ArtistRepository(SalonKDbContext context)
    {
        _context = context;
    }

    public Task<ArtistModel?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default)
    {
        return _context.Artists
            .FirstOrDefaultAsync(
                a => a.AuthUserId == authUserId,
                cancellationToken);
    }

    public async Task CreateAsync(
        ArtistModel artist,
        CancellationToken cancellationToken = default)
    {
        _context.Artists.Add(artist);

        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<ArtistModel?> GetByIdAsync(
    ArtistId artistId,
    CancellationToken cancellationToken = default)
    {
        return await _context.Artists
            .AsNoTracking()
            .FirstOrDefaultAsync(
                a => a.ArtistId == artistId,
                cancellationToken);
    }

    public async Task<IReadOnlyList<ArtistModel>>
    GetAuthorizedArtistsAsync(
        CancellationToken cancellationToken = default)
    {
        return await _context.Artists
            .AsNoTracking()
            .Where(artist => artist.IsAuthorized)
            .OrderBy(artist => artist.Name)
            .ToListAsync(cancellationToken);
    }
}