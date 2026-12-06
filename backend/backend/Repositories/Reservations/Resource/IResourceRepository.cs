
using backend.Models.Reservations.Resources;

namespace backend.Repositories.Reservations.Resource;

public interface IResourceRepository
{
    Task<IReadOnlyList<Models.Reservations.Resources.Resource>>
        GetAllAsync(
            CancellationToken cancellationToken = default);

    Task<Models.Reservations.Resources.Resource?>
        GetByIdAsync(
            ResourceId resourceId,
            CancellationToken cancellationToken = default);
}
