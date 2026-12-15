using backend.Models.ArtistResourceRental.Resource;

namespace backend.Services.ArtistResourceRental.Resource
{
    public interface IResourceService
    {
        Task<bool> UpdateAvailabilityAsync(
        ResourceId resourceId,
        ResourceAvailabilityStatus availabilityStatus,
        CancellationToken cancellationToken = default);
    }
}
