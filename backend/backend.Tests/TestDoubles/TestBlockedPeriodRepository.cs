using backend.Models.AppointmentBooking.Scheduling;
using backend.Repositories.AppointmentBooking.Scheduling;

namespace backend.Tests.TestDoubles;

/// <summary>
/// In-memory IBlockedPeriodRepository (SLK-34). Pass TestAppointmentRepository's
/// BlockedPeriods list to share it, so the schedule sees the same blocked dates.
/// </summary>
public class TestBlockedPeriodRepository(List<BlockedPeriod>? store = null) : IBlockedPeriodRepository
{
    private uint _nextId = 1;

    public List<BlockedPeriod> BlockedPeriods { get; } = store ?? new();

    public Task<IReadOnlyList<BlockedPeriod>> GetCurrentAndUpcomingBlockedPeriodsAsync(
        DateOnly date,
        CancellationToken cancellationToken = default)
    {
        IReadOnlyList<BlockedPeriod> result = BlockedPeriods
            .Where(b => b.EndDate >= date)
            .OrderBy(b => b.StartDate)
            .ThenBy(b => b.EndDate)
            .ToList();

        return Task.FromResult(result);
    }

    public Task<bool> IsAnyDateAlreadyBlockedAsync(
        DateOnly startDate,
        DateOnly endDate,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(BlockedPeriods.Any(b => b.StartDate <= endDate && b.EndDate >= startDate));

    public Task<BlockedPeriod> AddBlockedPeriodAsync(
        BlockedPeriod period,
        CancellationToken cancellationToken = default)
    {
        period.BlockedPeriodId = new BlockedPeriodId(_nextId++);
        BlockedPeriods.Add(period);
        return Task.FromResult(period);
    }

    public Task<bool> DeleteBlockedPeriodAsync(
        BlockedPeriodId blockedPeriodId,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(BlockedPeriods.RemoveAll(b => b.BlockedPeriodId == blockedPeriodId) > 0);
}
