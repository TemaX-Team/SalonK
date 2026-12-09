
using backend.Data;
using backend.Models.Reservations.Resources;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.Reservations.Resource;

public class ResourceRepository : IResourceRepository
{
    private readonly SalonKDbContext _context;

    public ResourceRepository(SalonKDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<Models.Reservations.Resources.Resource>>
        GetAllAsync(
            CancellationToken cancellationToken = default)
    {
        return await _context.Resources
            .AsNoTracking()
            .OrderBy(r => r.resourceType)
            .ToListAsync(cancellationToken);
    }

    public async Task<Models.Reservations.Resources.Resource?>
        GetByIdAsync(
            ResourceId resourceId,
            CancellationToken cancellationToken = default)
    {
        return await _context.Resources
            .AsNoTracking()
            .FirstOrDefaultAsync(
                r => r.resourceId == resourceId,
                cancellationToken);
    }
}
