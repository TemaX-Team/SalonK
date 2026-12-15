
namespace backend.DTOs.ArtistResourceRental.Reservation;

public class ResourceOccupancyDTO
{
    public uint ReferenceId { get; set; }
    //If appointment with Kelly vs Reservation
    public string Source { get; set; } = string.Empty;
    public DateTimeOffset StartTime { get; set; }
    public DateTimeOffset EndTime { get; set; }
    public bool IsMine { get; set; }
}
