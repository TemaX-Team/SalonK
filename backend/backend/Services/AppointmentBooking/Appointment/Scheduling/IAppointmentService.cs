
using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.Models.ArtistResourceRental.Resource;
using AppointmentModel = backend.Models.AppointmentBooking.Appointments.Appointment;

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

    Task<IReadOnlyList<AppointmentModel>> GetOverlappingResourceAppointmentsAsync(
      DateTimeOffset start,
      DateTimeOffset end,
      CancellationToken cancellationToken = default);

  Task<List<ResourceId>> FindOverlappingResourceIdsAsync(
      List<ResourceId> resourceIds,
      DateTimeOffset start,
      DateTimeOffset end,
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
