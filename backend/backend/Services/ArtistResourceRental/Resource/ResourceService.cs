using backend.Models.ArtistResourceRental.Resource;

namespace backend.Services.ArtistResourceRental.Resource
{
    public class ResourceService
    {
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
    }
}
