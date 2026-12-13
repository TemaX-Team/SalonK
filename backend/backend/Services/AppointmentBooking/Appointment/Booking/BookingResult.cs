using backend.DTOs.AppointmentBooking.Appointment.Client;

namespace backend.Services.AppointmentBooking.Appointment.Booking;

/// <summary>Either the booked appointment or the reason it could not be booked.</summary>
public sealed record BookingResult(BookedAppointmentDTO? Appointment, string? ErrorCode)
{
    public bool Succeeded => Appointment is not null;

    public static BookingResult Ok(BookedAppointmentDTO appointment) => new(appointment, null);

    public static BookingResult Fail(string errorCode) => new(null, errorCode);
}
