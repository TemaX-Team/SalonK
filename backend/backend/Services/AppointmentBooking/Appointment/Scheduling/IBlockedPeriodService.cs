using backend.DTOs.AppointmentBooking.Scheduling;
using backend.Models.AppointmentBooking.Scheduling;

namespace backend.Services.AppointmentBooking.Appointment.Scheduling;

/// <summary>SLK-34 Manage appointment availability: the Owner's blocked dates.</summary>
public interface IBlockedPeriodService
{
    /// <summary>Blocked periods that have not ended yet (ending today or later), earliest first.</summary>
    Task<IReadOnlyList<BlockedPeriod>> GetUpcomingBlockedPeriodsAsync(CancellationToken cancellationToken = default);

    /// <summary>Blocks a future date or date range (request already checked by CreateBlockedPeriodDTO).</summary>
    Task<BlockedPeriodResult> CreateBlockedPeriodAsync(
        CreateBlockedPeriodDTO request,
        CancellationToken cancellationToken = default);

    /// <summary>Removes a blocked period. False when it does not exist.</summary>
    Task<bool> RemoveBlockedPeriodAsync(
        BlockedPeriodId blockedPeriodId,
        CancellationToken cancellationToken = default);
}
