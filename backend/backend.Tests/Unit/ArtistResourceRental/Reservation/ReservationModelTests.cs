using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using ReservationModel = backend.Models.ArtistResourceRental.Reservation.Reservation;

namespace backend.Tests.Unit.ArtistResourceRental.Reservation;

public class ReservationModelTests
{
    private static readonly DateTimeOffset Start =
        new(2027, 6, 1, 14, 0, 0, TimeSpan.Zero);

    private static readonly DateTimeOffset End =
        Start.AddHours(1);

    private static ReservationModel CreateReservation()
    {
        return new ReservationModel(
            new ArtistId(1),
            new ResourceId(2),
            Start,
            End);
    }

    [Fact]
    public void Constructor_ValidReservation_SetsProperties()
    {
        var reservation = CreateReservation();

        Assert.Equal(new ArtistId(1), reservation.artistId);
        Assert.Equal(new ResourceId(2), reservation.resourceId);
        Assert.Equal(Start, reservation.reservationDateTime);
        Assert.Equal(End, reservation.endDateTime);
        Assert.Equal(ReservationStatus.Active, reservation.status);
        Assert.Null(reservation.note);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-15)]
    [InlineData(-60)]
    public void Constructor_InvalidEndTime_ThrowsException(int minutes)
    {
        var exception = Assert.Throws<ArgumentException>(() =>
            new ReservationModel(
                new ArtistId(1),
                new ResourceId(2),
                Start,
                Start.AddMinutes(minutes)));

        Assert.Equal("end", exception.ParamName);
    }

    [Theory]
    [InlineData(ReservationStatus.Active, true)]
    [InlineData(ReservationStatus.Cancelled, false)]
    [InlineData(ReservationStatus.CheckedOut, false)]
    public void IsActive_ReturnsExpectedResult(
        ReservationStatus status,
        bool expected)
    {
        var reservation = CreateReservation();
        reservation.status = status;

        Assert.Equal(expected, reservation.IsActive());
    }

    [Theory]
    [InlineData(-30, 30, true)]
    [InlineData(30, 90, true)]
    [InlineData(15, 45, true)]
    [InlineData(-30, 90, true)]
    [InlineData(0, 60, true)]
    [InlineData(-60, 0, false)]
    [InlineData(60, 120, false)]
    [InlineData(-60, -15, false)]
    [InlineData(75, 120, false)]
    public void Overlaps_ReturnsExpectedResult(
        int startOffset,
        int endOffset,
        bool expected)
    {
        var reservation = CreateReservation();

        var result = reservation.Overlaps(
            Start.AddMinutes(startOffset),
            Start.AddMinutes(endOffset));

        Assert.Equal(expected, result);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(150)]
    [InlineData(299)]
    [InlineData(300)]
    public void AddNote_ValidLength_SavesNote(int length)
    {
        var reservation = CreateReservation();
        var note = new string('a', length);

        reservation.AddNote(note);

        Assert.Equal(note, reservation.note);
    }

    [Theory]
    [InlineData(301)]
    [InlineData(500)]
    [InlineData(1000)]
    public void AddNote_ExceedsMaximumLength_ThrowsException(int length)
    {
        var reservation = CreateReservation();

        var exception = Assert.Throws<ArgumentException>(() =>
            reservation.AddNote(new string('a', length)));

        Assert.Equal(
            "Note can't be above 300 characters",
            exception.Message);

        Assert.Null(reservation.note);
    }

    [Fact]
    public void AddNote_ExistingNote_ReplacesNote()
    {
        var reservation = CreateReservation();

        reservation.AddNote("Original note");
        reservation.AddNote("Updated note");

        Assert.Equal("Updated note", reservation.note);
    }

    [Fact]
    public void AddNote_InvalidReplacement_PreservesExistingNote()
    {
        var reservation = CreateReservation();

        reservation.AddNote("Original note");

        Assert.Throws<ArgumentException>(() =>
            reservation.AddNote(new string('a', 301)));

        Assert.Equal("Original note", reservation.note);
    }
}