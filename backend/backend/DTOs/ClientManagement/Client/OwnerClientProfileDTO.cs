using backend.DTOs.AppointmentBooking.Appointment.Client;

namespace backend.DTOs.ClientManagement;

public class OwnerClientProfileDTO
{
    public string ClientId { get; set; } = string.Empty;

    public string FullName { get; set; } = string.Empty;

    public string? Email { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;

    public string? Notes { get; set; }

    public bool IsFlagged { get; set; }

    public IReadOnlyList<ClientAppointmentDTO> AppointmentHistory
        { get; set; } = new List<ClientAppointmentDTO>();
}