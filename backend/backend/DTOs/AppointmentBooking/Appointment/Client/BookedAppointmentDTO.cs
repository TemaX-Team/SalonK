namespace backend.DTOs.AppointmentBooking.Appointment.Client;

/// <summary>The booked appointment, as shown on the client's confirmation (SLK-27).</summary>
public class BookedAppointmentDTO
{
    public string AppointmentId { get; set; } = string.Empty;

    public DateTimeOffset StartTime { get; set; }

    public DateTimeOffset EndTime { get; set; }

    public int DurationMinutes { get; set; }

    public decimal TotalPrice { get; set; }

    public string Status { get; set; } = string.Empty;

    public List<BookedServiceDTO> Services { get; set; } = new();

    public string? Notes { get; set; }

    /// <summary>True once the confirmation was handed to the confirmation sender.</summary>
    public bool ConfirmationSent { get; set; }
}

public class BookedServiceDTO
{
    public string ServiceId { get; set; } = string.Empty;

    public string NameFr { get; set; } = string.Empty;

    public string NameEn { get; set; } = string.Empty;

    public int DurationMinutes { get; set; }

    public decimal Price { get; set; }
}
