namespace backend.DTOs.AppointmentBooking.Appointment.Client;

/// <summary>The salon schedule as a client sees it (SLK-39).</summary>
public class ClientScheduleResponseDTO
{
    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    public List<ClientTimeSlotDTO> TimeSlots { get; set; } = new();

    /// <summary>The client's own appointments in the period.</summary>
    public List<ClientAppointmentDTO> MyAppointments { get; set; } = new();
}
