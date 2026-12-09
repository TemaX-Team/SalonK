
namespace backend.Models.AppointmentBooking.Scheduling;

public class BlockedPeriod
{
    public Guid BlockedPeriodId { get; set; }
        = Guid.NewGuid();

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    public string? Reason { get; set; }
}
