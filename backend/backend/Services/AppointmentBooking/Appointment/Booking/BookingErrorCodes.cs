namespace backend.Services.AppointmentBooking.Appointment.Booking;

/// <summary>Error codes returned in { code } bodies by the booking endpoint (SLK-27).</summary>
public static class BookingErrorCodes
{
    public const string ServicesRequired = "SERVICES_REQUIRED";
    public const string ServiceNotFound = "SERVICE_NOT_FOUND";
    public const string InvalidStartTime = "INVALID_START_TIME";
    public const string NotesTooLong = "NOTES_TOO_LONG";
    public const string TimeUnavailable = "TIME_UNAVAILABLE";
    public const string NoResourceAvailable = "NO_RESOURCE_AVAILABLE";
    public const string ClientCannotBook = "CLIENT_CANNOT_BOOK";

    /// <summary>Fill out waiver: a required waiver's current version is not signed by the client.</summary>
    public const string WaiversNotSigned = "WAIVERS_NOT_SIGNED";
}
