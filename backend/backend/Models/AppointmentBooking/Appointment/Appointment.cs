using backend.Models.ClientManagement;
using backend.Models.ArtistResourceRental.Resource;
using backend.Models.AppointmentBooking.Services;

namespace backend.Models.AppointmentBooking.Appointments;

public class Appointment
{
    public AppointmentId AppointmentId { get; set; }

    public ClientId ClientId { get; set; }

    public ICollection<Resource> Resources { get; set; }
    = new List<Resource>();

    public Client Client { get; set; } = null!;

    public ICollection<Service> Services { get; set; }
        = new List<Service>();

    public DateTimeOffset AppointmentStartTime { get; set; }

    public decimal Duration { get; set; }

    public DateTimeOffset AppointmentEndTime =>
        AppointmentStartTime.AddMinutes((double)Duration);

    public DateTimeOffset BookedAt { get; set; }
        = DateTimeOffset.UtcNow;

    public AppointmentStatus Status { get; set; }
        = AppointmentStatus.Booked;

    public string? Notes { get; set; }

    public decimal TotalPrice { get; set; }
}
