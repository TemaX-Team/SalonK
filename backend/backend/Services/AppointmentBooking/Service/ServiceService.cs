using backend.Models.AppointmentBooking.Services;
using backend.Repositories.AppointmentBooking.Services;

namespace backend.Services.AppointmentBooking.Services;

/// <summary>
/// Business rules for browsing the service catalogue (Figure 4-4: ServiceService).
/// US-12.1: clients see only available services, and an unavailable service
/// cannot be selected (an inactive Service, Figure 5-11, is treated as not found).
/// </summary>
public sealed class ServiceService(IServiceRepository repository)
{
    public async Task<IReadOnlyList<Service>> GetAvailableServicesAsync(CancellationToken cancellationToken = default)
    {
        var services = await repository.GetAllAsync(cancellationToken);
        return services.Where(service => service.Active).ToList();
    }

    public async Task<Service?> GetServiceDetailsAsync(ServiceId serviceId, CancellationToken cancellationToken = default)
    {
        var service = await repository.FindByIdAsync(serviceId, cancellationToken);
        return service is { Active: true } ? service : null;
    }
}
