
using backend.DTOs.Schedule;

namespace backend.Services.Schedule;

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
