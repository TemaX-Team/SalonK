namespace backend.Models.AppointmentBooking.Services;

public readonly record struct ServiceDuration
{
    public int Duration { get; }

    public ServiceDuration(int duration)
    {
        if (duration <= 0)
        {
            throw new ArgumentOutOfRangeException(
                nameof(duration),
                "Service duration must be positive.");
        }

        Duration = duration;
    }
}
