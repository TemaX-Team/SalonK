using backend.DTOs.AppointmentBooking.Appointment.Client;
using ClientModel = backend.Models.ClientManagement.Client;

namespace backend.Services.AppointmentBooking.Appointment.Booking;

/// <summary>
/// Sends the booking confirmation to the client. For now it only records it
/// (LoggingBookingConfirmationSender); the email/SMS services (Resend, Twilio)
/// plug in here later.
/// </summary>
public interface IBookingConfirmationSender
{
    Task SendAsync(
        ClientModel client,
        BookedAppointmentDTO appointment,
        CancellationToken cancellationToken = default);
}
