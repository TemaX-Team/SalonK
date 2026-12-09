namespace backend.Models.AppointmentBooking.Scheduling;

public class BlockedPeriod
{
    public BlockedPeriodId BlockedPeriodId { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    public string? Reason { get; set; }
}