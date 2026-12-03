
namespace backend.DTOs.Schedule;

public class ScheduleTimeSlotDTO
{
    public DateTimeOffset StartTime { get; set; }

    public DateTimeOffset EndTime { get; set; }

    public bool IsAvailable { get; set; }

    public string? UnavailabilityReason { get; set; }
}
