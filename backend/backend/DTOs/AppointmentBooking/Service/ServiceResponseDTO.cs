using backend.Models.AppointmentBooking.Services;
using backend.Models.ClientManagement.Waivers;

namespace backend.DTOs.AppointmentBooking.Services;

/// <summary>
/// Public view of a Service (Figure 5-11) returned by ServiceController (Table 4-4).
/// Name and description are given in French and English (approved bilingual
/// change) so the page can follow the FR/EN toggle without a reload (US-12.5).
/// Descriptions are optional. Duration is in minutes (decision D7); price is
/// ServicePrice.amount. Waivers are the ones a client must sign for the service,
/// with the titles of their current version.
/// </summary>
public sealed record ServiceResponseDTO(
    uint ServiceId,
    string NameFr,
    string NameEn,
    string? DescriptionFr,
    string? DescriptionEn,
    int Duration,
    decimal Price,
    IReadOnlyList<ServiceWaiverDTO> Waivers)
{
    public static ServiceResponseDTO From(Service service) =>
        new(service.ServiceId.Value,
            service.NameFr,
            service.NameEn,
            service.DescriptionFr,
            service.DescriptionEn,
            service.Duration.Duration,
            service.Price.Amount,
            service.RequiredWaivers
                .OrderBy(waiver => waiver.WaiverId.Value)
                .Select(ServiceWaiverDTO.From)
                .ToList());
}

/// <summary>A waiver the service requires, named by its current version.</summary>
public sealed record ServiceWaiverDTO(uint WaiverId, string TitleFr, string TitleEn)
{
    public static ServiceWaiverDTO From(Waiver waiver) =>
        new(waiver.WaiverId.Value, waiver.CurrentVersion.TitleFr, waiver.CurrentVersion.TitleEn);
}
