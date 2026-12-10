using backend.Models.ArtistResourceRental.Resource;
using backend.Models.ArtistResourceRental.Artist;

namespace backend.Models.ArtistResourceRental.Reservation
{
    public class Reservation
    {
        public ReservationId reservationId { get; set; }
        public ArtistId artistId { get; set; }
        public ResourceId resourceId { get; set; }
        public DateTime reservationDateTime { get; set; }
        public DateTime endDateTime { get; set; }
        public string? note { get; set; }
        public ReservationStatus status { get; set; }
    }
}
