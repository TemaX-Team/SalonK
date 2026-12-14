using System.Text.Json.Serialization;
using backend.Models.ArtistResourceRental.Resource;

namespace backend.DTOs.ArtistResourceRental.Reservation
{
    public class CreateReservationRequestDTO
    {
        [JsonRequired]
        public DateTimeOffset StartTime { get; set; }

        [JsonRequired]
        public int DurationMinutes { get; set; }

        [JsonRequired]
        public ResourceType ResourceType { get; set; }
    }
}