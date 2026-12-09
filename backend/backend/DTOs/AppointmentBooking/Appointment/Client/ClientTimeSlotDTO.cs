namespace backend.DTOs.AppointmentBooking.Appointment.Client;

public class ClientTimeSlotDTO
{
    public DateTimeOffset StartTime { get; set; }

    public DateTimeOffset EndTime { get; set; }

    /// <summary>One of <see cref="ClientSlotStatus"/>.</summary>
    public string Status { get; set; } = ClientSlotStatus.Available;

    /// <summary>Set only when Status is MINE.</summary>
    public string? AppointmentId { get; set; }
}

/// <summary>
/// Slot statuses for clients. Other clients' bookings and blocked days are both
/// UNAVAILABLE, so no one else's details are revealed.
/// </summary>
public static class ClientSlotStatus
{
    public const string Available = "AVAILABLE";
    public const string Unavailable = "UNAVAILABLE";
    public const string Closed = "CLOSED";
    public const string Mine = "MINE";
}
