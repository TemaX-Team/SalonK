using backend.DTOs.AppointmentBooking.Services;
using backend.Models.AppointmentBooking.Services;
using backend.Repositories.AppointmentBooking.Services;

namespace backend.Services.AppointmentBooking.Services;

/// <summary>
/// Business rules for browsing the service catalogue (Figure 4-4: ServiceService).
/// US-12.1: clients see only available services, and an unavailable service
/// cannot be selected (an inactive Service, Figure 5-11, is treated as not found).
/// Add Service: the Owner creates a service, which starts active.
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

    /// <summary>
    /// Creates a service from a request already checked by CreateServiceDTO's rules.
    /// Text is trimmed, a blank description is stored as none, and each needed
    /// resource type is kept once.
    /// </summary>
    public Task<Service> CreateServiceAsync(CreateServiceDTO request, CancellationToken cancellationToken = default)
    {
        var service = new Service
        {
            NameFr = request.NameFr.Trim(),
            NameEn = request.NameEn.Trim(),
            DescriptionFr = BlankToNull(request.DescriptionFr),
            DescriptionEn = BlankToNull(request.DescriptionEn),
            Duration = new ServiceDuration(request.Duration),
            Price = new ServicePrice(request.Price),
            Active = true,
            resourceNeeded = (request.ResourcesNeeded ?? []).Distinct().ToList(),
        };

        return repository.AddAsync(service, cancellationToken);
    }

    private static string? BlankToNull(string? text) =>
        string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}
