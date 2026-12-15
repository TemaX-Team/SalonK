using backend.Models.AppointmentBooking.Services;

namespace backend.Repositories.AppointmentBooking.Services;

/// <summary>Persistence port for the Service aggregate (Figure 4-4: ServiceRepository).</summary>
public interface IServiceRepository
{
    Task<IReadOnlyList<Service>> GetAllAsync(CancellationToken cancellationToken = default);

    Task<Service?> FindByIdAsync(ServiceId serviceId, CancellationToken cancellationToken = default);

    /// <summary>Stores a new service and returns it with its generated id.</summary>
    Task<Service> AddAsync(Service service, CancellationToken cancellationToken = default);
}
