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
    public async Task<List<ArtistModel>> SearchArtistsAsync(
        string? searchTerm,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Artists.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(searchTerm))
        {
            var term = searchTerm.Trim().ToLower();

            query = query.Where(a =>
                a.Name.ToLower().Contains(term) ||
                (a.Email != null &&
                    a.Email.ToLower().Contains(term)) ||
                a.PhoneNumber.Contains(term));
        }

        return await query
            .OrderBy(a => a.Name)
            .ToListAsync(cancellationToken);
    }

    public Task<ArtistModel?> GetTrackedByIdAsync(
        ArtistId artistId,
        CancellationToken cancellationToken = default)
    {
        return _context.Artists
            .FirstOrDefaultAsync(
                a => a.ArtistId == artistId,
                cancellationToken);
    }

    public async Task SaveChangesAsync(
        CancellationToken cancellationToken = default)
    {
        await _context.SaveChangesAsync(cancellationToken);
    }
}