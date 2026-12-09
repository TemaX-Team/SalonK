using backend.DTOs.Schedule;
using backend.Models.Schedule;

namespace backend.Repositories.Schedule;

public interface IAppointmentRepository
{
    Task<IReadOnlyList<AppointmentSummaryDTO>> GetAppointmentsAsync(
        DateTimeOffset startInclusive,
        DateTimeOffset endExclusive,
        CancellationToken cancellationToken = default);

    Task<AppointmentDetailsDTO?> GetAppointmentByIdAsync(
        string appointmentId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<BlockedPeriod>> GetBlockedPeriodsAsync(
        DateTimeOffset startInclusive,
        DateTimeOffset endExclusive,
        CancellationToken cancellationToken = default);
}
