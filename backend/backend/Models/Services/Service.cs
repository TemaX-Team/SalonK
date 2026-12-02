
namespace backend.Models.Services;

public class Service
{
    public Guid ServiceId { get; set; } = Guid.NewGuid();

    public string NameFr { get; set; } = string.Empty;

    public string NameEn { get; set; } = string.Empty;

    public string? DescriptionFr { get; set; }

    public string? DescriptionEn { get; set; }

    public int DurationMinutes { get; set; }

    public decimal Price { get; set; }

    public bool IsActive { get; set; } = true;
}
