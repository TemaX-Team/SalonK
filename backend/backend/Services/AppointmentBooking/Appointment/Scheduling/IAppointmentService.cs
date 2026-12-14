
using backend.DTOs.AppointmentBooking.Appointment.Owner;

namespace backend.Services.AppointmentBooking.Appointment.Scheduling;

public interface IAppointmentService
{
    Task<ScheduleResponseDTO> GetScheduleAsync(
        DateOnly selectedDate,
        string view,
        CancellationToken cancellationToken = default);

    Task<AppointmentDetailsDTO?> GetAppointmentDetailsAsync(
        string appointmentId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// SLK-34: appointments still on (not cancelled or no-show) between two salon
    /// dates, inclusive, earliest first.
    /// </summary>
    Task<IReadOnlyList<AppointmentSummaryDTO>> GetActiveAppointmentsAsync(
        DateOnly startDate,
        DateOnly endDate,
        CancellationToken cancellationToken = default);
}
