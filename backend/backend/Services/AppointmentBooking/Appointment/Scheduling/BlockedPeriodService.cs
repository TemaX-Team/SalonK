using backend.DTOs.AppointmentBooking.Scheduling;
using backend.Models.AppointmentBooking.Scheduling;
using backend.Repositories.AppointmentBooking.Scheduling;

namespace backend.Services.AppointmentBooking.Appointment.Scheduling;

/// <summary>
/// SLK-34 Manage appointment availability. The Owner blocks future dates; the
/// schedule (ScheduleAvailabilityCalculator) and booking already treat blocked
/// dates as unavailable, and removing a period makes its dates available again
/// unless something else (opening hours, appointments) still applies.
/// Appointments in a new period are reported, never cancelled: the Owner must
/// confirm first, and nothing is stored until then.
/// </summary>
public sealed class BlockedPeriodService : IBlockedPeriodService
{
    private static readonly TimeZoneInfo SalonTimeZone =
        TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

    private readonly IBlockedPeriodRepository _repository;
    private readonly IAppointmentService _appointmentService;
    private readonly TimeProvider _timeProvider;

    public BlockedPeriodService(
        IBlockedPeriodRepository repository,
        IAppointmentService appointmentService,
        TimeProvider? timeProvider = null)
    {
        _repository = repository;
        _appointmentService = appointmentService;
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    public Task<IReadOnlyList<BlockedPeriod>> GetUpcomingAsync(
        CancellationToken cancellationToken = default) =>
        _repository.GetEndingOnOrAfterAsync(SalonToday(), cancellationToken);

    public async Task<BlockedPeriodResult> CreateAsync(
        CreateBlockedPeriodDTO request,
        CancellationToken cancellationToken = default)
    {
        if (request.StartDate is null)
        {
            throw new ArgumentException("A start date is required.", nameof(request));
        }

        var startDate = request.StartDate.Value;
        var endDate = request.EndDate ?? startDate;

        if (endDate < startDate)
        {
            throw new ArgumentException("The end date cannot be before the start date.", nameof(request));
        }

        if (startDate <= SalonToday())
        {
            return BlockedPeriodResult.Failed(BlockedPeriodErrorCodes.InPast);
        }

        if (await _repository.AnyOverlappingAsync(startDate, endDate, cancellationToken))
        {
            return BlockedPeriodResult.Failed(BlockedPeriodErrorCodes.AlreadyBlocked);
        }

        var overlapping = await _appointmentService.GetActiveAppointmentsAsync(
            startDate,
            endDate,
            cancellationToken);

        if (overlapping.Count > 0 && !request.ConfirmOverlap)
        {
            return BlockedPeriodResult.Failed(
                BlockedPeriodErrorCodes.AppointmentsOverlap,
                overlapping);
        }

        var period = new BlockedPeriod
        {
            StartDate = startDate,
            EndDate = endDate,
            Reason = string.IsNullOrWhiteSpace(request.Reason) ? null : request.Reason.Trim(),
        };

        await _repository.AddAsync(period, cancellationToken);

        return BlockedPeriodResult.Created(period, overlapping);
    }

    public Task<bool> RemoveAsync(
        BlockedPeriodId blockedPeriodId,
        CancellationToken cancellationToken = default) =>
        _repository.RemoveAsync(blockedPeriodId, cancellationToken);

    private DateOnly SalonToday() =>
        DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTime(_timeProvider.GetUtcNow(), SalonTimeZone).DateTime);
}
