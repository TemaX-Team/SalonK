using backend.Mappers.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using ReservationModel = backend.Models.ArtistResourceRental.Reservation.Reservation;

namespace backend.Tests.Unit.ArtistResourceRental.Reservation;

public class ReservationMapperTests
{
    [Theory]
    [InlineData(ResourceType.Chair)]
    [InlineData(ResourceType.Bed)]
    public void ToReservationResponse_MapsAllProperties(
        ResourceType resourceType)
    {
        var start = new DateTimeOffset(
            2027, 6, 1, 14, 0, 0, TimeSpan.Zero);

        var end = start.AddHours(1);

        var reservation = new ReservationModel(
            new ArtistId(2),
            new ResourceId(3),
            start,
            end)
        {
            reservationId = new ReservationId(10)
        };

        var result = ReservationMapper.ToReservationResponse(
            reservation,
            resourceType);

        Assert.Equal(10u, result.ReservationId);
        Assert.Equal(3u, result.ResourceId);
        Assert.Equal(resourceType, result.ResourceType);
        Assert.Equal(start, result.StartTime);
        Assert.Equal(end, result.EndTime);
        Assert.Equal(ReservationStatus.Active, result.Status);
        Assert.Equal("RESERVATION_CREATED", result.Message);
    }

    [Theory]
    [InlineData(ReservationStatus.Active)]
    [InlineData(ReservationStatus.Cancelled)]
    [InlineData(ReservationStatus.CheckedOut)]
    public void ToReservationResponse_PreservesStatus(
        ReservationStatus status)
    {
        var start = new DateTimeOffset(
            2027, 6, 1, 14, 0, 0, TimeSpan.Zero);

        var reservation = new ReservationModel(
            new ArtistId(1),
            new ResourceId(1),
            start,
            start.AddHours(1))
        {
            status = status
        };

        var result = ReservationMapper.ToReservationResponse(
            reservation,
            ResourceType.Chair);

        Assert.Equal(status, result.Status);
    }
}