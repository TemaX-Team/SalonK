namespace backend.Repositories.AppointmentBooking.Scheduling;

/// <summary>SLK-34: what happened when a blocked period was saved.</summary>
public enum BlockedPeriodSaveOutcome
{
    Added,

    /// <summary>Part of the period was blocked meanwhile. Nothing was saved.</summary>
    AlreadyBlocked,

    /// <summary>An appointment the owner was not shown was booked meanwhile. Nothing was saved.</summary>
    AppointmentsChanged,
}
