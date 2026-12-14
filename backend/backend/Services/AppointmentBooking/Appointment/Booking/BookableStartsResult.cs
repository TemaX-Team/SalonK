namespace backend.Services.AppointmentBooking.Appointment.Booking;

/// <summary>Either the bookable start times or the reason they could not be listed.</summary>
public sealed record BookableStartsResult(IReadOnlyList<DateTimeOffset>? StartTimes, string? ErrorCode)
{
    public static BookableStartsResult Ok(IReadOnlyList<DateTimeOffset> startTimes) => new(startTimes, null);

    public static BookableStartsResult Fail(string errorCode) => new(null, errorCode);
}
