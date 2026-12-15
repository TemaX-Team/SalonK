using backend.Data;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Scheduling;
using backend.Repositories.AppointmentBooking.Appointment;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.AppointmentBooking.Scheduling;

/// <summary>EF Core implementation of IBlockedPeriodRepository (SLK-34).</summary>
public sealed class BlockedPeriodRepository(SalonKDbContext db) : IBlockedPeriodRepository
{
    private static readonly TimeZoneInfo SalonTimeZone =
        TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

    public async Task<IReadOnlyList<BlockedPeriod>> GetCurrentAndUpcomingBlockedPeriodsAsync(
        DateOnly date,
        CancellationToken cancellationToken = default) =>
        await db.BlockedPeriods
            .AsNoTracking()
            .Where(b => b.EndDate >= date)
            .OrderBy(b => b.StartDate)
            .ThenBy(b => b.EndDate)
            .ToListAsync(cancellationToken);

    public Task<bool> IsAnyDateAlreadyBlockedAsync(
        DateOnly startDate,
        DateOnly endDate,
        CancellationToken cancellationToken = default) =>
        db.BlockedPeriods.AnyAsync(
            b => b.StartDate <= endDate && b.EndDate >= startDate,
            cancellationToken);

    public async Task<BlockedPeriodSaveOutcome> TryAddBlockedPeriodAsync(
        BlockedPeriod period,
        IReadOnlyCollection<string> shownAppointmentIds,
        CancellationToken cancellationToken = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

        // Same lock as AppointmentRepository.TryAddAppointmentAsync: a booking being saved right
        // now finishes first, and one that starts now waits until this one is done.
        await db.Database.ExecuteSqlRawAsync(
            "SELECT pg_advisory_xact_lock({0})",
            new object[] { AppointmentRepository.ScheduleLockKey },
            cancellationToken);

        if (await IsAnyDateAlreadyBlockedAsync(period.StartDate, period.EndDate, cancellationToken))
        {
            return BlockedPeriodSaveOutcome.AlreadyBlocked;
        }

        var startUtc = SalonMidnight(period.StartDate).ToUniversalTime();
        var endUtc = SalonMidnight(period.EndDate.AddDays(1)).ToUniversalTime();

        var appointmentIds = await db.Appointments
            .Where(a =>
                a.Status != AppointmentStatus.Cancelled &&
                a.Status != AppointmentStatus.NoShow &&
                a.AppointmentStartTime < endUtc &&
                a.AppointmentStartTime.AddMinutes((double)a.Duration) > startUtc)
            .Select(a => a.AppointmentId)
            .ToListAsync(cancellationToken);

        if (appointmentIds.Exists(id => !shownAppointmentIds.Contains(id.Value.ToString())))
        {
            return BlockedPeriodSaveOutcome.AppointmentsChanged;
        }

        db.BlockedPeriods.Add(period);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return BlockedPeriodSaveOutcome.Added;
    }

    private static DateTimeOffset SalonMidnight(DateOnly date)
    {
        var local = date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
        return new DateTimeOffset(local, SalonTimeZone.GetUtcOffset(local));
    }

    public async Task<bool> DeleteBlockedPeriodAsync(
        BlockedPeriodId blockedPeriodId,
        CancellationToken cancellationToken = default)
    {
        var deleted = await db.BlockedPeriods
            .Where(b => b.BlockedPeriodId == blockedPeriodId)
            .ExecuteDeleteAsync(cancellationToken);

        return deleted > 0;
    }
}
