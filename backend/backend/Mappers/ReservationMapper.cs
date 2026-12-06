using backend.DTOs.Clients;
using backend.Models.Reservations;
using backend.Utils;

namespace backend.Mappers;

/// <summary>Maps Reservation entities to DTOs.</summary>
public static class ReservationMapper
{
    /// <summary>Which artist reserved which chair/bed, in salon time. Notes stay private.</summary>
    public static ArtistReservationDTO ToArtistReservationDTO(Reservation reservation) => new()
    {
        ReservationId = reservation.ReservationId.Value.ToString(),
        ArtistName = reservation.Artist.Name,
        ResourceName = reservation.Resource.Name,
        ResourceType = reservation.Resource.Type.ToString(),
        StartTime = SalonTime.ToSalonTime(reservation.ReservationDateTime),
        EndTime = SalonTime.ToSalonTime(reservation.EndDateTime)
    };
}
