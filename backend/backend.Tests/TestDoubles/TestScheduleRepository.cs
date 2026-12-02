
using backend.DTOs.Schedule;
using backend.Repositories.Schedule;

namespace backend.Tests.TestDoubles;

public class TestScheduleRepository : IScheduleRepository
{
    public List<AppointmentDetailsDTO> Appointments { get; } = new();

    public List<ScheduleTimeSlotDTO> TimeSlots { get; } = new();

    public Task<IReadOnlyList<AppointmentSummaryDTO>> GetAppointmentsAsync(
        DateTimeOffset startInclusive,
        DateTimeOffset endExclusive,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        IReadOnlyList<AppointmentSummaryDTO> result = Appointments
            .Where(appointment =>
                appointment.StartTime < endExclusive &&
                appointment.EndTime > startInclusive)
            .Cast<AppointmentSummaryDTO>()
            .ToList();

        return Task.FromResult(result);
    }

    public Task<AppointmentDetailsDTO?> GetAppointmentByIdAsync(
        string appointmentId,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var appointment = Appointments.FirstOrDefault(
            appointment => appointment.AppointmentId == appointmentId);

        return Task.FromResult(appointment);
    }

    public Task<IReadOnlyList<ScheduleTimeSlotDTO>> GetTimeSlotsAsync(
        DateTimeOffset startInclusive,
        DateTimeOffset endExclusive,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        IReadOnlyList<ScheduleTimeSlotDTO> result = TimeSlots
            .Where(slot =>
                slot.StartTime < endExclusive &&
                slot.EndTime > startInclusive)
            .ToList();

        return Task.FromResult(result);
    }
}
