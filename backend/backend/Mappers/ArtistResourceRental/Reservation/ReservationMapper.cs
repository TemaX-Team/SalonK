using backend.DTOs.ArtistResourceRental.Reservation;
using ReservationModel = backend.Models.ArtistResourceRental.Reservation.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using backend.Models.ArtistResourceRental.Reservation;

namespace backend.Mappers.ArtistResourceRental.Reservation
{
    public class ReservationMapper
    {
        public static ReservationResponseDTO ToReservationResponse(ReservationModel reservation, ResourceType resourceType) => new()
        {
            ReservationId = reservation.reservationId.Value,
            ResourceId = reservation.resourceId.Value,
            StartTime = reservation.reservationDateTime,
            EndTime = reservation.endDateTime,
            Status = reservation.status,
            ResourceType = resourceType,
            Message = "RESERVATION_CREATED"
        };
    }
}
