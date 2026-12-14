using backend.Data;
using backend.Models.AppointmentBooking.Scheduling;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.AppointmentBooking.Scheduling;

/// <summary>EF Core implementation of IBlockedPeriodRepository (SLK-34).</summary>
public sealed class BlockedPeriodRepository(SalonKDbContext db) : IBlockedPeriodRepository
{
    public async Task<IReadOnlyList<BlockedPeriod>> GetEndingOnOrAfterAsync(
        DateOnly date,
        CancellationToken cancellationToken = default) =>
        await db.BlockedPeriods
            .AsNoTracking()
            .Where(b => b.EndDate >= date)
            .OrderBy(b => b.StartDate)
            .ThenBy(b => b.EndDate)
            .ToListAsync(cancellationToken);

    public Task<bool> AnyOverlappingAsync(
        DateOnly startDate,
        DateOnly endDate,
        CancellationToken cancellationToken = default) =>
        db.BlockedPeriods.AnyAsync(
            b => b.StartDate <= endDate && b.EndDate >= startDate,
            cancellationToken);

    public async Task<BlockedPeriod> AddAsync(
        BlockedPeriod period,
        CancellationToken cancellationToken = default)
    {
        db.BlockedPeriods.Add(period);
        await db.SaveChangesAsync(cancellationToken);
        return period;
    }

    public async Task<bool> RemoveAsync(
        BlockedPeriodId blockedPeriodId,
        CancellationToken cancellationToken = default)
    {
        var deleted = await db.BlockedPeriods
            .Where(b => b.BlockedPeriodId == blockedPeriodId)
            .ExecuteDeleteAsync(cancellationToken);

        return deleted > 0;
    }
}
