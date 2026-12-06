namespace backend.DTOs.Clients;

/// <summary>A chair or bed reserved by an artist. Display only: clients cannot book with artists.</summary>
public class ArtistReservationDTO
{
    public string ReservationId { get; set; } = string.Empty;

    public string ArtistName { get; set; } = string.Empty;

    public string ResourceName { get; set; } = string.Empty;

    /// <summary>"Chair" or "Bed".</summary>
    public string ResourceType { get; set; } = string.Empty;

    public DateTimeOffset StartTime { get; set; }

    public DateTimeOffset EndTime { get; set; }
}
