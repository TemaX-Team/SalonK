using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.Models.AppointmentBooking.Scheduling;

namespace backend.DTOs.AppointmentBooking.Scheduling;

/// <summary>SLK-34: a blocked date or date range, as the Owner sees it.</summary>
public class BlockedPeriodDTO
{
    public uint BlockedPeriodId { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    public string? Reason { get; set; }

    public static BlockedPeriodDTO From(BlockedPeriod period) => new()
    {
        BlockedPeriodId = period.BlockedPeriodId.Value,
        StartDate = period.StartDate,
        EndDate = period.EndDate,
        Reason = period.Reason,
    };
}

/// <summary>
/// SLK-34: the new blocked period, with the appointments it overlaps (the Owner
/// confirmed them; they stay booked and must be handled by the Owner).
/// </summary>
public sealed class CreatedBlockedPeriodDTO : BlockedPeriodDTO
{
    public List<AppointmentSummaryDTO> OverlappingAppointments { get; set; } = new();

    public static CreatedBlockedPeriodDTO From(
        BlockedPeriod period,
        IEnumerable<AppointmentSummaryDTO> overlappingAppointments) => new()
    {
        BlockedPeriodId = period.BlockedPeriodId.Value,
        StartDate = period.StartDate,
        EndDate = period.EndDate,
        Reason = period.Reason,
        OverlappingAppointments = overlappingAppointments.ToList(),
    };
}
