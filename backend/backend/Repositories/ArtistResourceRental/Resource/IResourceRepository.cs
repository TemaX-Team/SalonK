using backend.Models.ArtistResourceRental.Resource;

namespace backend.Repositories.ArtistResourceRental.Resource;

public interface IResourceRepository
{
    Task<IReadOnlyList<global::backend.Models.ArtistResourceRental.Resource.Resource>>
        GetAllAsync(
            CancellationToken cancellationToken = default);

    Task<global::backend.Models.ArtistResourceRental.Resource.Resource?>
        GetByIdAsync(
            ResourceId resourceId,
            CancellationToken cancellationToken = default);

    Task<IReadOnlyList<global::backend.Models.ArtistResourceRental.Resource.Resource>>
        GetAvailableResourcesByTypeAsynch(
            ResourceType resourceType,
            CancellationToken cancellationToken = default);

    Task<bool> UpdateAvailabilityAsync(
        ResourceId resourceId,
        ResourceAvailabilityStatus availabilityStatus,
        CancellationToken cancellationToken = default);

    Task<global::backend.Models.ArtistResourceRental.Resource.Resource>
    CreateAsync(
        global::backend.Models.ArtistResourceRental.Resource.Resource resource,
        CancellationToken cancellationToken = default);
}