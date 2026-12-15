using System.ComponentModel.DataAnnotations;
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

    public Task<IReadOnlyList<BlockedPeriod>> GetUpcomingBlockedPeriodsAsync(
        CancellationToken cancellationToken = default) =>
        _repository.GetCurrentAndUpcomingBlockedPeriodsAsync(SalonToday(), cancellationToken);

    public async Task<BlockedPeriodResult> CreateBlockedPeriodAsync(
        CreateBlockedPeriodDTO request,
        CancellationToken cancellationToken = default)
    {
        ValidateRequest(request);

        var startDate = request.StartDate!.Value;
        var endDate = request.EndDate ?? startDate;

        if (startDate <= SalonToday())
        {
            return BlockedPeriodResult.Failed(BlockedPeriodErrorCodes.InPast);
        }

        if (await _repository.IsAnyDateAlreadyBlockedAsync(startDate, endDate, cancellationToken))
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

        // Checked again while holding the booking lock: a client may have booked one
        // of these days since the check above (or since the owner saw the warning).
        var outcome = await _repository.TryAddBlockedPeriodAsync(
            period,
            overlapping.Select(appointment => appointment.AppointmentId).ToList(),
            cancellationToken);

        if (outcome == BlockedPeriodSaveOutcome.AlreadyBlocked)
        {
            return BlockedPeriodResult.Failed(BlockedPeriodErrorCodes.AlreadyBlocked);
        }

        if (outcome == BlockedPeriodSaveOutcome.AppointmentsChanged)
        {
            // Show the owner the up-to-date list; nothing was saved.
            var current = await _appointmentService.GetActiveAppointmentsAsync(
                startDate,
                endDate,
                cancellationToken);

            return BlockedPeriodResult.Failed(BlockedPeriodErrorCodes.AppointmentsOverlap, current);
        }

        return BlockedPeriodResult.Created(period, overlapping);
    }

    public Task<bool> RemoveBlockedPeriodAsync(
        BlockedPeriodId blockedPeriodId,
        CancellationToken cancellationToken = default) =>
        _repository.DeleteBlockedPeriodAsync(blockedPeriodId, cancellationToken);

    /// <summary>
    /// Checks the request with CreateBlockedPeriodDTO's rules (start date required,
    /// end not before start, at most 366 days, reason length). The controller already
    /// rejects invalid requests with 400; this protects other callers.
    /// </summary>
    private static void ValidateRequest(CreateBlockedPeriodDTO request)
    {
        Validator.ValidateObject(request, new ValidationContext(request), validateAllProperties: true);
    }

    private DateOnly SalonToday() =>
        DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTime(_timeProvider.GetUtcNow(), SalonTimeZone).DateTime);
}
