
using backend.Models.ArtistResourceRental.Resource;

namespace backend.DTOs.ArtistResourceRental.Reservation
{
    public class CreateReservationRequestDTO
    {
        public DateTimeOffset StartTime { get; set; }
        public int DurationMinutes { get; set; }
        public ResourceType ResourceType { get; set; }
    }
}
