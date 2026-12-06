using backend.Data;
using backend.Models.Reservations.Artists;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.Reservations.Artists;

public class ArtistRepository : IArtistRepository
{
    private readonly SalonKDbContext _context;

    public ArtistRepository(SalonKDbContext context)
    {
        _context = context;
    }

    public Task<Artist?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default)
    {
        return _context.Artists
            .FirstOrDefaultAsync(
                a => a.AuthUserId == authUserId,
                cancellationToken);
    }

    public async Task CreateAsync(
        Artist artist,
        CancellationToken cancellationToken = default)
    {
        _context.Artists.Add(artist);

        await _context.SaveChangesAsync(cancellationToken);
    }
}