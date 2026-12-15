
using backend.DTOs.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Resource;
using backend.Services.ArtistResourceRental.Reservation;

namespace backend.Tests.Unit.ArtistResourceRental.Reservation;

public class ReservationServiceValidationTests
{
    private readonly ReservationService _service;

    private readonly ArtistId _artistId = new ArtistId(2);

    public ReservationServiceValidationTests()
    {
        // Invalid requests must fail before accessing dependencies.
        _service = new ReservationService(
            null!,
            null!,
            null!,
            null!);
    }

    private static DateTimeOffset FutureStart()
    {
        return new DateTimeOffset(
            DateTimeOffset.UtcNow.Date.AddDays(2)
                .AddHours(14),
            TimeSpan.Zero);
    }

    private static CreateReservationRequestDTO ValidRequest()
    {
        return new CreateReservationRequestDTO
        {
            StartTime = FutureStart(),
            DurationMinutes = 60,
            ResourceType = ResourceType.Chair
        };
    }

    [Fact]
    public async Task MakeReservation_NullRequest_ThrowsException()
    {
        await Assert.ThrowsAsync<ArgumentNullException>(
            () => _service.MakeReservationAsync(
                null!,
                _artistId));
    }

    [Fact]
    public async Task MakeReservation_NonUtcOffset_IsRejected()
    {
        var request = ValidRequest();

        request.StartTime = request.StartTime.ToOffset(
            TimeSpan.FromHours(-5));

        var exception = await Assert.ThrowsAsync<ArgumentException>(
            () => _service.MakeReservationAsync(
                request,
                _artistId));

        Assert.Equal(
            "INVALID_START_TIME",
            exception.Message);
    }

    [Fact]
    public async Task MakeReservation_PastDate_IsRejected()
    {
        var request = ValidRequest();

        request.StartTime =
            DateTimeOffset.UtcNow.AddDays(-1);

        var exception = await Assert.ThrowsAsync<ArgumentException>(
            () => _service.MakeReservationAsync(
                request,
                _artistId));

        Assert.Equal(
            "RESERVATION_IN_PAST",
            exception.Message);
    }

    [Fact]
    public async Task MakeReservation_DefaultDate_IsRejected()
    {
        var request = ValidRequest();

        request.StartTime = default;

        var exception = await Assert.ThrowsAsync<ArgumentException>(
            () => _service.MakeReservationAsync(
                request,
                _artistId));

        Assert.Equal(
            "RESERVATION_IN_PAST",
            exception.Message);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(7)]
    [InlineData(14)]
    [InlineData(16)]
    [InlineData(59)]
    public async Task MakeReservation_InvalidStartIncrement_IsRejected(
        int minutes)
    {
        var request = ValidRequest();

        request.StartTime = FutureStart()
            .AddMinutes(minutes);

        var exception = await Assert.ThrowsAsync<ArgumentException>(
            () => _service.MakeReservationAsync(
                request,
                _artistId));

        Assert.Equal(
            "INVALID_START_TIME_INCREMENT",
            exception.Message);
    }

    [Fact]
    public async Task MakeReservation_StartTimeWithSeconds_IsRejected()
    {
        var request = ValidRequest();

        request.StartTime = FutureStart()
            .AddSeconds(1);

        var exception = await Assert.ThrowsAsync<ArgumentException>(
            () => _service.MakeReservationAsync(
                request,
                _artistId));

        Assert.Equal(
            "INVALID_START_TIME_INCREMENT",
            exception.Message);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-15)]
    [InlineData(-60)]
    [InlineData(1)]
    [InlineData(17)]
    [InlineData(61)]
    public async Task MakeReservation_InvalidDuration_IsRejected(
        int duration)
    {
        var request = ValidRequest();

        request.DurationMinutes = duration;

        var exception = await Assert.ThrowsAsync<ArgumentException>(
            () => _service.MakeReservationAsync(
                request,
                _artistId));

        Assert.Equal(
            "INVALID_DURATION",
            exception.Message);
    }

    [Fact]
    public async Task MakeReservation_DurationOverflow_IsRejected()
    {
        var request = ValidRequest();

        request.StartTime = new DateTimeOffset(
            9999, 12, 31, 23, 45, 0,
            TimeSpan.Zero);

        request.DurationMinutes = 60;

        var exception = await Assert.ThrowsAsync<ArgumentException>(
            () => _service.MakeReservationAsync(
                request,
                _artistId));

        Assert.Equal(
            "INVALID_DURATION",
            exception.Message);
    }

    [Theory]
    [InlineData(99)]
    [InlineData(-1)]
    public async Task MakeReservation_InvalidResourceType_IsRejected(
        int resourceType)
    {
        var request = ValidRequest();

        request.ResourceType = (ResourceType)resourceType;

        var exception = await Assert.ThrowsAsync<ArgumentException>(
            () => _service.MakeReservationAsync(
                request,
                _artistId));

        Assert.Equal(
            "INVALID_RESOURCE_TYPE",
            exception.Message);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\t")]
    [InlineData("\n")]
    public async Task AddNote_EmptyNote_IsRejected(
        string? note)
    {
        var request = new AddReservationNoteRequestDTO
        {
            Note = note
        };

        var exception = await Assert.ThrowsAsync<ArgumentException>(
            () => _service.AddNoteAsync(
                _artistId,
                new backend.Models.ArtistResourceRental
                    .Reservation.ReservationId(1),
                request));

        Assert.Equal(
            "Note cannot be empty",
            exception.Message);
    }

    [Theory]
    [InlineData(301)]
    [InlineData(500)]
    [InlineData(1000)]
    public async Task AddNote_TooLong_IsRejected(
        int length)
    {
        var request = new AddReservationNoteRequestDTO
        {
            Note = new string('a', length)
        };

        var exception = await Assert.ThrowsAsync<ArgumentException>(
            () => _service.AddNoteAsync(
                _artistId,
                new backend.Models.ArtistResourceRental
                    .Reservation.ReservationId(1),
                request));

        Assert.Equal(
            "Note can't exceed 300 characters",
            exception.Message);
    }
}
