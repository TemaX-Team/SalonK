
using backend.Models.ArtistResourceRental.Resource;

namespace backend.DTOs.ArtistResourceRental.Reservation;

public class ResourceScheduleDTO
{
    public uint ResourceId { get; set; }
    public ResourceType ResourceType { get; set; }
    public ResourceAvailabilityStatus AvailabilityStatus { get; set; }

    public List<ResourceOccupancyDTO> Occupancies { get; set; } = new();
}
