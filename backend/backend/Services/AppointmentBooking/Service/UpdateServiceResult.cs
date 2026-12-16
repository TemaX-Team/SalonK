using backend.Models.AppointmentBooking.Services;

namespace backend.Services.AppointmentBooking.Services;

/// <summary>What came of the Owner's edit of a service (OWN-SLK-75).</summary>
public enum UpdateServiceStatus
{
    Updated,
    NotFound,
    UnknownWaiver,
}

/// <summary>The outcome of ServiceService.UpdateServiceAsync; Service is set only when Updated.</summary>
public sealed record UpdateServiceResult(UpdateServiceStatus Status, Service? Service = null)
{
    public static UpdateServiceResult NotFound { get; } = new(UpdateServiceStatus.NotFound);

    public static UpdateServiceResult UnknownWaiver { get; } = new(UpdateServiceStatus.UnknownWaiver);

    public static UpdateServiceResult Updated(Service service) => new(UpdateServiceStatus.Updated, service);
}
