namespace backend.Services.AppointmentBooking.Appointment.Scheduling;

/// <summary>SLK-34: error codes the frontend translates.</summary>
public static class BlockedPeriodErrorCodes
{
    /// <summary>Only future dates can be blocked (today counts as the past).</summary>
    public const string InPast = "BLOCKED_PERIOD_IN_PAST";

    /// <summary>Part of the period is already blocked.</summary>
    public const string AlreadyBlocked = "BLOCKED_PERIOD_ALREADY_BLOCKED";

    /// <summary>Appointments fall in the period and the Owner has not confirmed yet.</summary>
    public const string AppointmentsOverlap = "APPOINTMENTS_OVERLAP";

    public const string NotFound = "BLOCKED_PERIOD_NOT_FOUND";
}
