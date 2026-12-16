using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;
using backend.Repositories.ArtistResourceRental.Resource;
using backend.Models.ArtistResourceRental.Resource;

namespace backend.Services.ArtistResourceRental.Resource
{
    public class ResourceService : IResourceService
    {
        private readonly IResourceRepository _resourceRepository;

        public ResourceService(IResourceRepository resourceRepository)
        {
            _resourceRepository = resourceRepository;
        }

        public async Task<IReadOnlyList<ResourceModel>> GetAvailableResourcesByTypeAsync(
            ResourceType resourceType,
            CancellationToken cancellationToken = default)
        {
            return await _resourceRepository.GetAvailableResourcesByTypeAsynch(
                resourceType, cancellationToken);
        }

        public async Task<IReadOnlyList<ResourceModel>> GetAllAsync(
            CancellationToken cancellationToken = default)
        {
            return await _resourceRepository.GetAllAsync(cancellationToken);
        }

        public async Task<ResourceModel?> GetByIdAsync(
            ResourceId resourceId,
            CancellationToken cancellationToken = default)
        {
            return await _resourceRepository.GetByIdAsync(
                resourceId, cancellationToken);
        }

        public async Task<bool> UpdateAvailabilityAsync(
            ResourceId resourceId,
            ResourceAvailabilityStatus availabilityStatus,
            CancellationToken cancellationToken = default)
        {
            if (!Enum.IsDefined(availabilityStatus))
            {
                throw new ArgumentOutOfRangeException(
                    nameof(availabilityStatus));
            }

            return await _resourceRepository.UpdateAvailabilityAsync(
                resourceId,
                availabilityStatus,
                cancellationToken);
        }
        public async Task<ResourceModel> CreateAsync(
        ResourceType resourceType,
        CancellationToken cancellationToken = default)
        {
            if (!Enum.IsDefined(resourceType))
            {
                throw new ArgumentOutOfRangeException(
                    nameof(resourceType));
            }

            var resource = new ResourceModel
            {
                resourceType = resourceType,
                availabilityStatus =
                    ResourceAvailabilityStatus.Available
            };

            return await _resourceRepository.CreateAsync(
                resource,
                cancellationToken);
        }
    }
}