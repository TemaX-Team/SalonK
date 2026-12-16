using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Services;
using backend.Repositories.AppointmentBooking.Services;

namespace backend.Tests.TestDoubles;

public class TestServiceRepository : IServiceRepository
{
    public List<Service> Services { get; } = new();

    /// <summary>Appointments that use the services, for GetActiveAppointmentsAsync.</summary>
    public List<Appointment> Appointments { get; } = new();

    /// <summary>Each service saved by UpdateAsync, in order.</summary>
    public List<Service> Updated { get; } = new();

    /// <summary>The "now" GetActiveAppointmentsAsync was last asked with.</summary>
    public DateTimeOffset? ActiveAppointmentsAskedAt { get; private set; }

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

    /// <summary>Replaces the stored service with the same id (the stored object is not changed).</summary>
    public Task<Service?> UpdateAsync(Service service, CancellationToken cancellationToken = default)
    {
        var index = Services.FindIndex(s => s.ServiceId == service.ServiceId);
        if (index < 0)
            return Task.FromResult<Service?>(null);

        // Like the real repository, an edit never changes Active.
        service.Active = Services[index].Active;
        Services[index] = service;
        Updated.Add(service);
        return Task.FromResult<Service?>(service);
    }

    public Task<bool> SetActiveAsync(ServiceId serviceId, bool active, CancellationToken cancellationToken = default)
    {
        var service = Services.FirstOrDefault(s => s.ServiceId == serviceId);
        if (service is null)
            return Task.FromResult(false);

        service.Active = active;
        return Task.FromResult(true);
    }

    /// <summary>Like ServiceRepository: booked appointments with the service that have not ended.</summary>
    public Task<IReadOnlyList<Appointment>> GetActiveAppointmentsAsync(
        ServiceId serviceId,
        DateTimeOffset now,
        CancellationToken cancellationToken = default)
    {
        ActiveAppointmentsAskedAt = now;
        IReadOnlyList<Appointment> result = Appointments
            .Where(a => a.Status != AppointmentStatus.Cancelled
                        && a.Status != AppointmentStatus.NoShow
                        && a.AppointmentEndTime > now
                        && a.Services.Any(s => s.ServiceId == serviceId))
            .OrderBy(a => a.AppointmentStartTime)
            .ToList();
        return Task.FromResult(result);
    }
}
