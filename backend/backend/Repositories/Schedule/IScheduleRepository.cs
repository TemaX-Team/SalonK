
using backend.DTOs.Schedule;

namespace backend.Repositories.Schedule;

public interface IScheduleRepository
{
    Task<IReadOnlyList<AppointmentSummaryDTO>> GetAppointmentsAsync(
        DateTimeOffset startInclusive,
        DateTimeOffset endExclusive,
        CancellationToken cancellationToken = default);

    Task<AppointmentDetailsDTO?> GetAppointmentByIdAsync(
        string appointmentId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ScheduleTimeSlotDTO>> GetTimeSlotsAsync(
        DateTimeOffset startInclusive,
        DateTimeOffset endExclusive,
        CancellationToken cancellationToken = default);
}
