
using backend.Models.ArtistResourceRental.Resource;

namespace backend.DTOs.ArtistResourceRental.Reservation
{
    public class CreateReservationRequestDTO
    {
        public DateTime StartTime;
        public int DurationMinutes;
        public ResourceType ResourceType;
    }
}
