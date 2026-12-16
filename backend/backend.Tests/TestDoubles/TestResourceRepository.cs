
using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.ArtistResourceRental.Resource;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;

namespace backend.Tests.TestDoubles;

public class TestResourceRepository : IResourceRepository
{
    public List<ResourceModel> Resources { get; } = new();

    public Task<ResourceModel> CreateAsync(
        ResourceModel resource,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var nextId = Resources
            .Select(r => r.resourceId.Value)
            .DefaultIfEmpty(0u)
            .Max() + 1u;

        resource.resourceId = new ResourceId(nextId);

        Resources.Add(resource);

        return Task.FromResult(resource);
    }

    public Task<IReadOnlyList<ResourceModel>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        IReadOnlyList<ResourceModel> result =
            Resources.ToList();

        return Task.FromResult(result);
    }

    public Task<ResourceModel?> GetByIdAsync(
        ResourceId resourceId,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(
            Resources.FirstOrDefault(
                r => r.resourceId == resourceId));
    }

    public Task<IReadOnlyList<ResourceModel>>
        GetAvailableResourcesByTypeAsynch(
            ResourceType resourceType,
            CancellationToken cancellationToken = default)
    {
        IReadOnlyList<ResourceModel> result = Resources
            .Where(r =>
                r.resourceType == resourceType &&
                r.availabilityStatus ==
                    ResourceAvailabilityStatus.Available)
            .ToList();

        return Task.FromResult(result);
    }

    public Task<bool> UpdateAvailabilityAsync(
        ResourceId resourceId,
        ResourceAvailabilityStatus availabilityStatus,
        CancellationToken cancellationToken = default)
    {
        var resource = Resources.FirstOrDefault(
            r => r.resourceId == resourceId);

        if (resource is null)
        {
            return Task.FromResult(false);
        }

        resource.availabilityStatus = availabilityStatus;

        return Task.FromResult(true);
    }
}
