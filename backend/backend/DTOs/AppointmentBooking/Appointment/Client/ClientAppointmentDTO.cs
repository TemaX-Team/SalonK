namespace backend.DTOs.AppointmentBooking.Appointment.Client;

/// <summary>One appointment on the signed-in client's own schedule.</summary>
public class ClientAppointmentDTO
{
    public string AppointmentId { get; set; } = string.Empty;

    public List<string> ServiceNamesFr { get; set; } = new();

    public List<string> ServiceNamesEn { get; set; } = new();

    public DateTimeOffset StartTime { get; set; }

    public DateTimeOffset EndTime { get; set; }

    public string Status { get; set; } = string.Empty;
}
