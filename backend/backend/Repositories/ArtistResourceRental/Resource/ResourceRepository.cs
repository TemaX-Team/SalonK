using backend.Data;
using backend.Models.ArtistResourceRental.Resource;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.ArtistResourceRental.Resource;

public class ResourceRepository : IResourceRepository
{
    private readonly SalonKDbContext _context;

    public ResourceRepository(SalonKDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<global::backend.Models.ArtistResourceRental.Resource.Resource>>
        GetAllAsync(
            CancellationToken cancellationToken = default)
    {
        return await _context.Resources
            .AsNoTracking()
            .OrderBy(r => r.resourceType)
            .ToListAsync(cancellationToken);
    }

    public async Task<global::backend.Models.ArtistResourceRental.Resource.Resource?>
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

    public async Task<IReadOnlyList<global::backend.Models.ArtistResourceRental.Resource.Resource>>
        GetAvailableResourcesByTypeAsynch(
            ResourceType resourceType,
            CancellationToken cancellationToken = default)
    {
        return await _context.Resources
            .AsNoTracking()
            .Where(r =>
                r.availabilityStatus == ResourceAvailabilityStatus.Available
                && r.resourceType == resourceType)
            .ToListAsync(cancellationToken);
    }

    public async Task<bool> UpdateAvailabilityAsync(
        ResourceId resourceId,
        ResourceAvailabilityStatus availabilityStatus,
        CancellationToken cancellationToken = default)
    {
        var resource = await _context.Resources
            .FirstOrDefaultAsync(
                r => r.resourceId == resourceId,
                cancellationToken);

        if (resource is null)
        {
            return false;
        }

        resource.availabilityStatus = availabilityStatus;

        await _context.SaveChangesAsync(cancellationToken);

        return true;
    }
    public async Task<global::backend.Models.ArtistResourceRental.Resource.Resource>
    CreateAsync(
        global::backend.Models.ArtistResourceRental.Resource.Resource resource,
        CancellationToken cancellationToken = default)
    {
        _context.Resources.Add(resource);

        await _context.SaveChangesAsync(cancellationToken);

        return resource;
    }
}