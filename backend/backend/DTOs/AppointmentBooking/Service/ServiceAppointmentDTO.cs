using AppointmentModel = backend.Models.AppointmentBooking.Appointments.Appointment;

namespace backend.DTOs.AppointmentBooking.Services;

/// <summary>
/// OWN-SLK-75: an active appointment that uses a service, shown to the Owner
/// before deactivating it. Deactivating keeps the appointment; this only tells
/// the Owner when it is, for whom, and every service it includes.
/// </summary>
public sealed record ServiceAppointmentDTO(
    uint AppointmentId,
    DateTimeOffset StartTime,
    DateTimeOffset EndTime,
    string ClientName,
    IReadOnlyList<ServiceNameDTO> Services)
{
    public static ServiceAppointmentDTO From(AppointmentModel appointment) =>
        new(appointment.AppointmentId.Value,
            appointment.AppointmentStartTime,
            appointment.AppointmentEndTime,
            appointment.Client.FullName,
            appointment.Services
                .OrderBy(service => service.ServiceId.Value)
                .Select(service => new ServiceNameDTO(service.ServiceId.Value, service.NameFr, service.NameEn))
                .ToList());
}

/// <summary>A service's name in French and English.</summary>
public sealed record ServiceNameDTO(uint ServiceId, string NameFr, string NameEn);
