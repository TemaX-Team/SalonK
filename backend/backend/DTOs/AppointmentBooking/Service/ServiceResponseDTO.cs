using backend.Models.AppointmentBooking.Services;

namespace backend.DTOs.AppointmentBooking.Services;

/// <summary>
/// Public view of a Service (Figure 5-11) returned by ServiceController (Table 4-4).
/// Name and description are given in French and English (approved bilingual
/// change) so the page can follow the FR/EN toggle without a reload (US-12.5).
/// Descriptions are optional. Duration is in minutes (decision D7); price is
/// ServicePrice.amount.
/// </summary>
public sealed record ServiceResponseDTO(
    uint ServiceId,
    string NameFr,
    string NameEn,
    string? DescriptionFr,
    string? DescriptionEn,
    int Duration,
    decimal Price)
{
    public static ServiceResponseDTO From(Service service) =>
        new(service.ServiceId.Value,
            service.NameFr,
            service.NameEn,
            service.DescriptionFr,
            service.DescriptionEn,
            service.Duration.Duration,
            service.Price.Amount);
}
