using backend.DTOs.ClientManagement;
using backend.DTOs.AppointmentBooking.Appointment.Client;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.ClientManagement;
using backend.Utils;

namespace backend.Mappers;

/// <summary>Maps Client data: the client id from the URL, and entities to DTOs.</summary>
public static class ClientMapper
{
    /// <summary>Parses a client id from the URL. Rejects non-numbers and 0.</summary>
    public static bool TryParseClientId(
        string? value,
        out ClientId clientId)
    {
        clientId = default;

        if (!uint.TryParse(value, out uint raw) || raw == 0)
        {
            return false;
        }

        clientId = new ClientId(raw);

        return true;
    }

    public static ClientProfileDTO ToProfileDTO(Client client) => new()
    {
        ClientId = client.ClientId.Value.ToString(),
        FullName = client.FullName,
        Email = client.Email,
        PhoneNumber = client.PhoneNumber,
        Status = client.Status.ToString(),
        CanBookRecurring = client.CanBookRecurring,
        NotificationPreference =
            client.NotificationPreference.ToString()
    };

    public static ClientAppointmentDTO ToAppointmentDTO(
        Appointment appointment) => new()
    {
        AppointmentId =
            appointment.AppointmentId.Value.ToString(),

        ServiceNamesFr =
            appointment.Services.Select(s => s.NameFr).ToList(),

        ServiceNamesEn =
            appointment.Services.Select(s => s.NameEn).ToList(),

        StartTime =
            SalonTime.ToSalonTime(appointment.AppointmentStartTime),

        EndTime =
            SalonTime.ToSalonTime(appointment.AppointmentEndTime),

        Status = appointment.Status.ToString()
    };

    // OWN-SLK-45

    public static OwnerClientSummaryDTO ToOwnerSummaryDTO(
        Client client) => new()
    {
        ClientId = client.ClientId.Value.ToString(),
        FullName = client.FullName,
        Email = client.Email,
        PhoneNumber = client.PhoneNumber
    };

    public static OwnerClientProfileDTO ToOwnerProfileDTO(
        Client client,
        IReadOnlyList<Appointment> appointments) => new()
    {
        ClientId = client.ClientId.Value.ToString(),
        FullName = client.FullName,
        Email = client.Email,
        PhoneNumber = client.PhoneNumber,
        Notes = client.Notes,

        AppointmentHistory = appointments
            .OrderByDescending(a => a.AppointmentStartTime)
            .Select(ToAppointmentDTO)
            .ToList()
    };
}