
namespace backend.DTOs.ArtistResourceRental.Reservation;

public class ResourceOccupancyDTO
{
    public uint ReferenceId { get; set; }
    //If appointment with Kelly vs Reservation
    public string Source { get; set; } = string.Empty;
    public DateTime StartTime { get; set; }
    public DateTime EndTime { get; set; }
    public bool IsMine { get; set; }
}
