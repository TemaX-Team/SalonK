namespace backend.Models.AppointmentBooking.Services;

public readonly record struct ServicePrice
{
    public decimal Amount { get; }

    public ServicePrice(decimal amount)
    {
        if (amount < 0)
        {
            throw new ArgumentOutOfRangeException(
                nameof(amount),
                "Service price cannot be negative.");
        }

        Amount = amount;
    }
}
