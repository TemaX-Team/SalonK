namespace backend.DTOs.ArtistResourceRental.Reservation;

public class ReservationDetailsDTO
{
    public uint ReservationId { get; set; }
    public uint ResourceId { get; set; }
    public string ResourceType { get; set; } = string.Empty;
    public DateTimeOffset StartTime { get; set; }
    public DateTimeOffset EndTime { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Note { get; set; }
    public string ArtistName { get; set; } = string.Empty;
}