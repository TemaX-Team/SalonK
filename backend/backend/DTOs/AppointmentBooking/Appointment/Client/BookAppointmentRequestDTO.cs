namespace backend.DTOs.AppointmentBooking.Appointment.Client;

/// <summary>POST clients/{clientId}/appointments body (SLK-27 Book appointment).</summary>
public class BookAppointmentRequestDTO
{
    /// <summary>One or more service ids, in the order the client picked them.</summary>
    public List<string> ServiceIds { get; set; } = new();

    /// <summary>Start of the appointment; must fall on a 15-minute slot.</summary>
    public DateTimeOffset StartTime { get; set; }

    public string? Notes { get; set; }
}
