
using backend.Models.Clients;
using backend.Models.Services;

namespace backend.Models.Appointments;

public class Appointment
{
    public Guid AppointmentId { get; set; } = Guid.NewGuid();

    public Guid ClientId { get; set; }

    public Client Client { get; set; } = null!;

    public ICollection<Service> Services { get; set; }
        = new List<Service>();

    public DateTimeOffset StartTime { get; set; }

    public DateTimeOffset EndTime { get; set; }

    public AppointmentStatus Status { get; set; }
        = AppointmentStatus.Pending;

    public string? Notes { get; set; }

    public decimal TotalPrice { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
        = DateTimeOffset.UtcNow;

    public DateTimeOffset UpdatedAt { get; set; }
        = DateTimeOffset.UtcNow;
}
