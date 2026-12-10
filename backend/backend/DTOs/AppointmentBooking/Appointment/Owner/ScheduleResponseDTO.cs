
namespace backend.DTOs.AppointmentBooking.Appointment.Owner;

public class ScheduleResponseDTO
{
    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    public string TimeZone { get; set; } = "America/Toronto";

    public List<AppointmentSummaryDTO> Appointments { get; set; } = new();

    public List<ScheduleTimeSlotDTO> TimeSlots { get; set; } = new();
}
