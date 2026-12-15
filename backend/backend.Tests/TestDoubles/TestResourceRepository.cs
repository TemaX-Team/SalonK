using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.ArtistResourceRental.Resource;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;

namespace backend.Tests.TestDoubles;

public class TestResourceRepository : IResourceRepository
{
    public List<ResourceModel> Resources { get; } = new();

    public Task<IReadOnlyList<ResourceModel>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        IReadOnlyList<ResourceModel> result = Resources.ToList();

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
}