using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.Models.AppointmentBooking.Scheduling;
using AppointmentModel = backend.Models.AppointmentBooking.Appointments.Appointment;
using backend.Models.ArtistResourceRental.Resource;

namespace backend.Repositories.AppointmentBooking.Appointment;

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


    Task<IReadOnlyList<AppointmentModel>> GetOverlappingResourceAppointmentsAsync(
            DateTimeOffset start,
            DateTimeOffset end,
            CancellationToken cancellationToken = default);

    Task<List<ResourceId>> FindOverlappingResourceIdsAsync(
        List<ResourceId> resourceIds,
            DateTimeOffset start,
            DateTimeOffset end,
        CancellationToken cancellationToken = default);
}
