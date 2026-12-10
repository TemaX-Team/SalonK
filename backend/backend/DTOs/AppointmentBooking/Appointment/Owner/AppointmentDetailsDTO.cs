namespace backend.DTOs.AppointmentBooking.Appointment.Owner;

public class AppointmentDetailsDTO : AppointmentSummaryDTO
{
    public string? ClientPhoneNumber { get; set; }

    public int DurationMinutes { get; set; }

    public decimal? TotalPrice { get; set; }

    public string? Notes { get; set; }
}
