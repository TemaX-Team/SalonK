using backend.Models.ArtistResourceRental.Resource;
using backend.Models.ArtistResourceRental.Artist;

namespace backend.Models.ArtistResourceRental.Reservation
{
    public class Reservation
    {
        public ReservationId reservationId { get; set; }
        public ArtistId artistId { get; set; }
        public ResourceId resourceId { get; set; }
        public DateTimeOffset reservationDateTime { get; set; }
        public DateTimeOffset endDateTime { get; set; }
        public string? note { get; set; }
        public ReservationStatus status { get; set; }
        public Reservation()
        {

        }
        public Reservation(ArtistId artistId, ResourceId resourceId, DateTimeOffset start, DateTimeOffset end)
        {
            if (end <= start)
            {
                throw new ArgumentException(
                    "End date cannot be earlier than start date.",
                    nameof(end));
            }
            this.artistId = artistId;
            this.resourceId = resourceId;
            this.reservationDateTime = start;
            this.endDateTime = end;
            this.status = ReservationStatus.Active;
        }
        public bool IsActive()
        {
            return status == ReservationStatus.Active;
        }

        public bool Overlaps(DateTimeOffset start, DateTimeOffset end)
        {
            return start < this.endDateTime && end > this.reservationDateTime;
        }

        public void AddNote(string note)
        {
            if(note.Length > 300)
            {
                throw new ArgumentException("Note can't be above 300 characters");
            }
            this.note = note;
        }


    }
}
