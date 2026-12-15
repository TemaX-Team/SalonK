using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
namespace backend.DTOs.ArtistResourceRental.Reservation
{
    public class ReservationResponseDTO
    {
        public uint ReservationId { get; set; }
        public uint ResourceId { get; set; }
        public ResourceType ResourceType { get; set; }
        public DateTimeOffset StartTime { get; set; }
        public DateTimeOffset EndTime { get; set; }
        public ReservationStatus Status { get; set; }
        public string? Message { get; set; }
    }
}
