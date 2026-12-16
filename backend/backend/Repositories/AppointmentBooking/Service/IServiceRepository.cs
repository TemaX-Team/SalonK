using AppointmentModel = backend.Models.AppointmentBooking.Appointments.Appointment;
using backend.Models.AppointmentBooking.Services;

namespace backend.Repositories.AppointmentBooking.Services;

/// <summary>Persistence port for the Service aggregate (Figure 4-4: ServiceRepository).</summary>
public interface IServiceRepository
{
    Task<IReadOnlyList<Service>> GetAllAsync(CancellationToken cancellationToken = default);

    Task<Service?> FindByIdAsync(ServiceId serviceId, CancellationToken cancellationToken = default);

    /// <summary>Stores a new service and returns it with its generated id.</summary>
    Task<Service> AddAsync(Service service, CancellationToken cancellationToken = default);

    /// <summary>
    /// Saves an edited service over the stored one with the same id: every field,
    /// the resources it needs and the waivers it requires. Never changes Active: only
    /// SetActiveAsync does. Null when no such service.
    /// </summary>
    Task<Service?> UpdateAsync(Service service, CancellationToken cancellationToken = default);

    /// <summary>
    /// Deactivates or reactivates a service. It is never deleted. False when no such service.
    /// </summary>
    Task<bool> SetActiveAsync(ServiceId serviceId, bool active, CancellationToken cancellationToken = default);

    /// <summary>
    /// The active appointments that use the service: not cancelled or no-show, and not over at <paramref name="now"/>
    /// (one in progress counts), earliest first, with their client and every service.
    /// </summary>
    Task<IReadOnlyList<AppointmentModel>> GetActiveAppointmentsAsync(
        ServiceId serviceId,
        DateTimeOffset now,
        CancellationToken cancellationToken = default);
}
