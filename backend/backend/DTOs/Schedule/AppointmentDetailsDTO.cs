
namespace backend.DTOs.Schedule;

public class AppointmentDetailsDTO : AppointmentSummaryDTO
{
    public string? ClientPhoneNumber { get; set; }

    public string? AssignedArtistName { get; set; }

    public int DurationMinutes { get; set; }

    public decimal? TotalPrice { get; set; }

    public string? Notes { get; set; }
}
