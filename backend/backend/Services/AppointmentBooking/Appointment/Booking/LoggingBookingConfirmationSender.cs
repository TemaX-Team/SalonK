using backend.DTOs.AppointmentBooking.Appointment.Client;
using ClientModel = backend.Models.ClientManagement.Client;

namespace backend.Services.AppointmentBooking.Appointment.Booking;

/// <summary>Records that a confirmation was sent, without contacting the client yet.</summary>
public sealed class LoggingBookingConfirmationSender : IBookingConfirmationSender
{
    private readonly ILogger<LoggingBookingConfirmationSender> _logger;

    public LoggingBookingConfirmationSender(ILogger<LoggingBookingConfirmationSender> logger)
    {
        _logger = logger;
    }

    public Task SendAsync(
        ClientModel client,
        BookedAppointmentDTO appointment,
        CancellationToken cancellationToken = default)
    {
        // No email or phone number in the log: only ids and the channel.
        if (!_logger.IsEnabled(LogLevel.Information))
        {
            return Task.CompletedTask;
        }

        _logger.LogInformation(
            "Booking confirmation for client {ClientId} by {Channel}: appointment {AppointmentId} at {StartTime}.",
            client.ClientId.Value,
            client.NotificationPreference,
            appointment.AppointmentId,
            appointment.StartTime);

        return Task.CompletedTask;
    }
}
