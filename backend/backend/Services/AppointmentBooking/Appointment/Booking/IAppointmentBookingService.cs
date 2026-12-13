using System.Security.Claims;
using backend.DTOs.AppointmentBooking.Appointment.Client;

namespace backend.Services.AppointmentBooking.Appointment.Booking;

public interface IAppointmentBookingService
{
    /// <summary>Books an appointment for the signed-in client (SLK-27).</summary>
    Task<BookingResult> BookAsync(
        ClaimsPrincipal user,
        BookAppointmentRequestDTO request,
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
        CancellationToken cancellationToken = default);
}
