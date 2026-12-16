using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;
using backend.Models.ArtistResourceRental.Resource;

namespace backend.Services.ArtistResourceRental.Resource
{
    public interface IResourceService
    {
        Task<IReadOnlyList<ResourceModel>> GetAvailableResourcesByTypeAsync(
            ResourceType resourceType,
            CancellationToken cancellationToken = default);

        Task<IReadOnlyList<ResourceModel>> GetAllAsync(
            CancellationToken cancellationToken = default);

        Task<ResourceModel?> GetByIdAsync(
            ResourceId resourceId,
            CancellationToken cancellationToken = default);

        Task<bool> UpdateAvailabilityAsync(
            ResourceId resourceId,
            ResourceAvailabilityStatus availabilityStatus,
            CancellationToken cancellationToken = default);
        Task<ResourceModel> CreateAsync(
            ResourceType resourceType,
            CancellationToken cancellationToken = default);
    }

}