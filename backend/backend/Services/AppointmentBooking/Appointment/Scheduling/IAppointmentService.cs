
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
}
