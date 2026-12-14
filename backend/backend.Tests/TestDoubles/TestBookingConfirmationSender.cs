using backend.DTOs.AppointmentBooking.Appointment.Client;
using backend.Services.AppointmentBooking.Appointment.Booking;
using ClientModel = backend.Models.ClientManagement.Client;

namespace backend.Tests.TestDoubles;

/// <summary>Keeps the confirmations instead of sending them.</summary>
public class TestBookingConfirmationSender : IBookingConfirmationSender
{
    public List<(ClientModel Client, BookedAppointmentDTO Appointment)> Sent { get; } = new();

    public Task SendAsync(
        ClientModel client,
        BookedAppointmentDTO appointment,
        CancellationToken cancellationToken = default)
    {
        Sent.Add((client, appointment));
        return Task.CompletedTask;
    }
}
