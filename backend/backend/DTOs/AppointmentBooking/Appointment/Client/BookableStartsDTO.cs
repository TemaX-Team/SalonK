namespace backend.DTOs.AppointmentBooking.Appointment.Client;

/// <summary>Start times the client can book for the chosen services (SLK-27).</summary>
public class BookableStartsDTO
{
    public List<DateTimeOffset> StartTimes { get; set; } = new();
}
