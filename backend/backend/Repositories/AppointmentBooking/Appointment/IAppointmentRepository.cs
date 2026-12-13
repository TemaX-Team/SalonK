using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.Models.AppointmentBooking.Scheduling;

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


    Task<IReadOnlyList<global::backend.Models.AppointmentBooking.Appointments.Appointment>>
        GetOverlappingResourceAppointmentsAsync(
            DateTime start,
            DateTime end,
            CancellationToken cancellationToken = default);

    /// <summary>
    /// Saves a new appointment (SLK-27 Book appointment) unless another
    /// appointment now overlaps it: bookings are saved one at a time and the
    /// overlap is checked again just before saving, so two clients who pick
    /// the same time at the same moment cannot both get it. Its services and
    /// resources are linked by id to the stored ones. False when it overlaps.
    /// </summary>
    Task<bool> TryAddAsync(
        global::backend.Models.AppointmentBooking.Appointments.Appointment appointment,
        CancellationToken cancellationToken = default);

}
