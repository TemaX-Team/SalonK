using backend.Models.AppointmentBooking.Services;

namespace backend.Tests;

/// <summary>
/// Builds bilingual Service aggregates (Figure 5-11, with the approved FR/EN
/// name and description) for tests. An id of 0 lets the database generate it.
/// </summary>
internal static class TestServices
{
    public static Service Active(
        string nameFr,
        string? nameEn = null,
        string? descriptionFr = "Description",
        string? descriptionEn = "Description",
        int durationMinutes = 60,
        decimal price = 50.00m,
        uint id = 0) =>
        Build(nameFr, nameEn, descriptionFr, descriptionEn, durationMinutes, price, id, active: true);

    public static Service Inactive(
        string nameFr,
        string? nameEn = null,
        string? descriptionFr = "Description",
        string? descriptionEn = "Description",
        int durationMinutes = 60,
        decimal price = 50.00m,
        uint id = 0) =>
        Build(nameFr, nameEn, descriptionFr, descriptionEn, durationMinutes, price, id, active: false);

    private static Service Build(
        string nameFr,
        string? nameEn,
        string? descriptionFr,
        string? descriptionEn,
        int durationMinutes,
        decimal price,
        uint id,
        bool active) =>
        new()
        {
            ServiceId = new ServiceId(id),
            NameFr = nameFr,
            NameEn = nameEn ?? nameFr,
            DescriptionFr = descriptionFr,
            DescriptionEn = descriptionEn,
            Duration = new ServiceDuration(durationMinutes),
            Price = new ServicePrice(price),
            Active = active,
        };
}
