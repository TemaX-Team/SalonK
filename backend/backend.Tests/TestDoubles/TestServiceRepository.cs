using backend.Models.AppointmentBooking.Services;
using backend.Repositories.AppointmentBooking.Services;

namespace backend.Tests.TestDoubles;

public class TestServiceRepository : IServiceRepository
{
    public List<Service> Services { get; } = new();

    public Task<IReadOnlyList<Service>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        IReadOnlyList<Service> result = Services.ToList();
        return Task.FromResult(result);
    }

    public Task<Service?> FindByIdAsync(ServiceId serviceId, CancellationToken cancellationToken = default) =>
        Task.FromResult(Services.FirstOrDefault(s => s.ServiceId == serviceId));

    public Task<Service> AddAsync(Service service, CancellationToken cancellationToken = default)
    {
        if (service.ServiceId.Value == 0)
        {
            service.ServiceId = new ServiceId((uint)(Services.Count + 1));
        }

        Services.Add(service);
        return Task.FromResult(service);
    }
}
