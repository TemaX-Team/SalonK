using System.Security.Claims;
using backend.DTOs.AppointmentBooking.Appointment.Client;

namespace backend.Services.AppointmentBooking.Appointment.Booking;

public interface IAppointmentBookingService
{
    /// <summary>
    /// Books an appointment (SLK-27): for the signed-in client, or, when the
    /// owner is signed in, for the client with this id.
    /// </summary>
    Task<BookingResult> BookAsync(
        ClaimsPrincipal user,
        BookAppointmentRequestDTO request,
        string? clientId = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// The start times in the day or week (view) where the given services can
    /// be booked (SLK-27): free time, and a free chair/bed for each service.
    /// </summary>
    Task<BookableStartsResult> GetBookableStartsAsync(
        ClaimsPrincipal user,
        IReadOnlyCollection<string>? serviceIds,
        DateOnly date,
        string view,
        string? clientId = null,
        CancellationToken cancellationToken = default);
}
