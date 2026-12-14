using backend.Models.AppointmentBooking.Scheduling;

namespace backend.Repositories.AppointmentBooking.Scheduling;

/// <summary>SLK-34: storage for the Owner's blocked periods.</summary>
public interface IBlockedPeriodRepository
{
    /// <summary>Periods whose end date is on or after the given date, earliest first.</summary>
    Task<IReadOnlyList<BlockedPeriod>> GetCurrentAndUpcomingBlockedPeriodsAsync(
        DateOnly date,
        CancellationToken cancellationToken = default);

    /// <summary>Whether any stored period shares a date with startDate..endDate (inclusive).</summary>
    Task<bool> IsAnyDateAlreadyBlockedAsync(
        DateOnly startDate,
        DateOnly endDate,
        CancellationToken cancellationToken = default);

    Task<BlockedPeriod> AddBlockedPeriodAsync(
        BlockedPeriod period,
        CancellationToken cancellationToken = default);

    /// <summary>Deletes the period. False when it does not exist.</summary>
    Task<bool> DeleteBlockedPeriodAsync(
        BlockedPeriodId blockedPeriodId,
        CancellationToken cancellationToken = default);
}
