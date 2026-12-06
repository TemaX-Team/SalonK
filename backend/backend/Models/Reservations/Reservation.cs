using backend.Models.Artists;
using backend.Models.Resources;

namespace backend.Models.Reservations;

/// <summary>An artist's reservation of a chair or bed (DDD: Reservation aggregate).</summary>
public class Reservation
{
    public ReservationId ReservationId { get; set; }

    public ArtistId ArtistId { get; set; }

    public Artist Artist { get; set; } = null!;

    public ResourceId ResourceId { get; set; }

    public Resource Resource { get; set; } = null!;

    public DateTimeOffset ReservationDateTime { get; set; }

    public DateTimeOffset EndDateTime { get; set; }

    public string? Notes { get; set; }

    public ReservationStatus Status { get; set; } = ReservationStatus.Active;
}
