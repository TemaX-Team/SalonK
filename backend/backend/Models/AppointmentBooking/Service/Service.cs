
using backend.Models.ArtistResourceRental.Resource;

namespace backend.Models.AppointmentBooking.Services;

public class Service
{
    public ServiceId ServiceId { get; set; }

    public string NameFr { get; set; } = string.Empty;
    public string NameEn { get; set; } = string.Empty;

    public string? DescriptionFr { get; set; }
    public string? DescriptionEn { get; set; }

    public ServiceDuration Duration { get; set; }
    public ServicePrice Price { get; set; }

    public bool Active { get; set; } = true;

    public List<ResourceType> resourceNeeded { get; set; } = new();
}
