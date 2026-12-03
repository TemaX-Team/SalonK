using backend.Domain;

namespace backend.Dtos;

/// <summary>
/// Public view of a Service (Figure 5-11) returned by ServiceController (Table 4-4).
/// Duration is in minutes (decision D7); price is ServicePrice.amount.
/// </summary>
public sealed record ServiceResponseDto(
    uint ServiceId,
    string Name,
    string Description,
    int Duration,
    decimal Price)
{
    public static ServiceResponseDto From(Service service) =>
        new(service.ServiceId.Value,
            service.Name,
            service.Description,
            service.Duration.Minutes,
            service.Price.Amount);
}
