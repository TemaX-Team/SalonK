using backend.DTOs.Clients;
using backend.Models.Appointments;
using backend.Models.Clients;
using backend.Models.Reservations;

namespace backend.Utils;

/// <summary>Shared helpers for Client data: id parsing and DTO mapping.</summary>
public static class ClientUtils
{
    /// <summary>Parses a client id from the URL. Rejects non-numbers and 0.</summary>
    public static bool TryParseClientId(string? value, out ClientId clientId)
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
        NotificationPreference = client.NotificationPreference.ToString()
    };

    /// <summary>An appointment as the client sees it, with times in salon time.</summary>
    public static ClientAppointmentDTO ToAppointmentDTO(Appointment appointment) => new()
    {
        AppointmentId = appointment.AppointmentId.Value.ToString(),
        ServiceNamesFr = appointment.Services.Select(s => s.NameFr).ToList(),
        ServiceNamesEn = appointment.Services.Select(s => s.NameEn).ToList(),
        StartTime = SalonTime.ToSalonTime(appointment.AppointmentStartTime),
        EndTime = SalonTime.ToSalonTime(appointment.AppointmentEndTime),
        Status = appointment.Status.ToString()
    };

    /// <summary>Which artist reserved which chair/bed, in salon time. Notes stay private.</summary>
    public static ArtistReservationDTO ToArtistReservationDTO(Reservation reservation) => new()
    {
        ReservationId = reservation.ReservationId.Value.ToString(),
        ArtistName = reservation.Artist.Name,
        ResourceName = reservation.Resource.Name,
        ResourceType = reservation.Resource.Type.ToString(),
        StartTime = SalonTime.ToSalonTime(reservation.ReservationDateTime),
        EndTime = SalonTime.ToSalonTime(reservation.EndDateTime)
    };
}
