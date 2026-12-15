
using backend.Controllers.ArtistResourceRental.Reservation;
using backend.DTOs.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using backend.Services.ArtistResourceRental.Reservation;
using Microsoft.AspNetCore.Mvc;

namespace backend.Tests.Unit.ArtistResourceRental.Reservation;

public class ReservationControllerTests
{
    private readonly FakeReservationService _service = new();

    private ReservationController CreateController()
    {
        return new ReservationController(_service);
    }

    private static CreateReservationRequestDTO ValidRequest()
    {
        return new CreateReservationRequestDTO
        {
            StartTime = DateTimeOffset.UtcNow.AddDays(2),
            DurationMinutes = 60,
            ResourceType = ResourceType.Chair
        };
    }

    [Fact]
    public async Task AddReservation_Success_Returns201()
    {
        var controller = CreateController();

        var result = await controller.AddReservation(
            ValidRequest(),
            2);

        var response = Assert.IsType<ObjectResult>(
            result.Result);

        Assert.Equal(201, response.StatusCode);
        Assert.Same(_service.Response, response.Value);
    }

    [Fact]
    public async Task AddReservation_ForwardsArtistAndRequest()
    {
        var controller = CreateController();
        var request = ValidRequest();

        using var cancellation = new CancellationTokenSource();

        await controller.AddReservation(
            request,
            2,
            cancellation.Token);

        Assert.Equal((uint)2, _service.LastArtistId.Value);
        Assert.Same(request, _service.LastRequest);
        Assert.Equal(
            cancellation.Token,
            _service.LastCancellationToken);
    }

    [Theory]
    [InlineData("INVALID_START_TIME")]
    [InlineData("INVALID_DURATION")]
    [InlineData("RESERVATION_IN_PAST")]
    [InlineData("INVALID_RESOURCE_TYPE")]
    public async Task AddReservation_InvalidRequest_Returns400(
        string code)
    {
        _service.Failure = new ArgumentException(code);

        var result = await CreateController()
            .AddReservation(ValidRequest(), 2);

        var response =
            Assert.IsType<BadRequestObjectResult>(
                result.Result);

        Assert.Equal(code, ReadCode(response.Value));
    }

    [Theory]
    [InlineData("ARTIST_NOT_AUTHORIZED")]
    [InlineData("ARTIST_ACCESS_DENIED")]
    public async Task AddReservation_Forbidden_Returns403(
        string code)
    {
        _service.Failure =
            new UnauthorizedAccessException(code);

        var result = await CreateController()
            .AddReservation(ValidRequest(), 2);

        var response = Assert.IsType<ObjectResult>(
            result.Result);

        Assert.Equal(403, response.StatusCode);
        Assert.Equal(code, ReadCode(response.Value));
    }

    [Fact]
    public async Task AddReservation_MissingArtist_Returns404()
    {
        _service.Failure =
            new KeyNotFoundException("ARTIST_NOT_FOUND");

        var result = await CreateController()
            .AddReservation(ValidRequest(), 2);

        var response =
            Assert.IsType<NotFoundObjectResult>(
                result.Result);

        Assert.Equal(
            "ARTIST_NOT_FOUND",
            ReadCode(response.Value));
    }

    [Theory]
    [InlineData("NO_AVAILABLE_RESOURCES")]
    [InlineData("RESERVATION_CONFLICT")]
    public async Task AddReservation_Conflict_Returns409(
        string code)
    {
        _service.Failure =
            new InvalidOperationException(code);

        var result = await CreateController()
            .AddReservation(ValidRequest(), 2);

        var response =
            Assert.IsType<ConflictObjectResult>(
                result.Result);

        Assert.Equal(code, ReadCode(response.Value));
    }

    [Fact]
    public async Task AddReservation_UnexpectedException_Propagates()
    {
        _service.Failure =
            new InvalidOperationException("Unexpected");

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => CreateController()
                .AddReservation(ValidRequest(), 2));
    }

    [Fact]
    public async Task AddNote_Success_Returns200()
    {
        var request = new AddReservationNoteRequestDTO
        {
            Note = "Prepare the chair."
        };

        var result = await CreateController()
            .AddNote(request, 2, 10);

        var response = Assert.IsType<OkObjectResult>(
            result.Result);

        Assert.Same(_service.Response, response.Value);

        Assert.Equal((uint)2, _service.LastArtistId.Value);
        Assert.Equal((uint)10, _service.LastReservationId.Value);
        Assert.Same(request, _service.LastNoteRequest);
    }

    [Theory]
    [InlineData("INVALID_NOTE")]
    [InlineData("NOTE_TOO_LONG")]
    public async Task AddNote_InvalidNote_Returns400(
        string code)
    {
        _service.Failure = new ArgumentException(code);

        var result = await CreateController()
            .AddNote(
                new AddReservationNoteRequestDTO(),
                2,
                10);

        var response =
            Assert.IsType<BadRequestObjectResult>(
                result.Result);

        Assert.Equal(code, ReadCode(response.Value));
    }

    [Theory]
    [InlineData("ARTIST_NOT_AUTHORIZED")]
    [InlineData("RESERVATION_ACCESS_DENIED")]
    public async Task AddNote_Forbidden_Returns403(
        string code)
    {
        _service.Failure =
            new UnauthorizedAccessException(code);

        var result = await CreateController()
            .AddNote(
                new AddReservationNoteRequestDTO(),
                2,
                10);

        var response =
            Assert.IsType<ObjectResult>(
                result.Result);

        Assert.Equal(403, response.StatusCode);
        Assert.Equal(code, ReadCode(response.Value));
    }

    [Theory]
    [InlineData("RESERVATION_NOT_FOUND")]
    [InlineData("ARTIST_NOT_FOUND")]
    [InlineData("RESOURCE_NOT_FOUND")]
    public async Task AddNote_MissingEntity_Returns404(
        string code)
    {
        _service.Failure =
            new KeyNotFoundException(code);

        var result = await CreateController()
            .AddNote(
                new AddReservationNoteRequestDTO(),
                2,
                10);

        var response =
            Assert.IsType<NotFoundObjectResult>(
                result.Result);

        Assert.Equal(code, ReadCode(response.Value));
    }

    private static string? ReadCode(object? value)
    {
        return value?
            .GetType()
            .GetProperty("code")?
            .GetValue(value)?
            .ToString();
    }

    private sealed class FakeReservationService
        : IReservationService
    {
        public Exception? Failure { get; set; }

        public ReservationResponseDTO Response { get; } = new();

        public ArtistId LastArtistId { get; private set; }

        public ReservationId LastReservationId { get; private set; }

        public CreateReservationRequestDTO? LastRequest
        {
            get;
            private set;
        }

        public AddReservationNoteRequestDTO? LastNoteRequest
        {
            get;
            private set;
        }

        public CancellationToken LastCancellationToken
        {
            get;
            private set;
        }

        public Task<ReservationResponseDTO> MakeReservationAsync(
            CreateReservationRequestDTO req,
            ArtistId artistId,
            CancellationToken cancellationToken = default)
        {
            LastArtistId = artistId;
            LastRequest = req;
            LastCancellationToken = cancellationToken;

            return Failure is null
                ? Task.FromResult(Response)
                : Task.FromException<ReservationResponseDTO>(
                    Failure);
        }

        public Task<ReservationResponseDTO> AddNoteAsync(
            ArtistId artistId,
            ReservationId reservationId,
            AddReservationNoteRequestDTO req,
            CancellationToken cancellationToken = default)
        {
            LastArtistId = artistId;
            LastReservationId = reservationId;
            LastNoteRequest = req;

            return Failure is null
                ? Task.FromResult(Response)
                : Task.FromException<ReservationResponseDTO>(
                    Failure);
        }

        public Task<IReadOnlyList<ResourceScheduleDTO>>
            GetResourceScheduleAsync(
                DateTimeOffset start,
                DateTimeOffset end,
                CancellationToken cancellationToken = default)
        {
            return Task.FromResult<IReadOnlyList<ResourceScheduleDTO>>(
                Array.Empty<ResourceScheduleDTO>());
        }

        public Task<ReservationDetailsDTO?>
            GetReservationDetailsAsync(
                uint reservationId,
                CancellationToken cancellationToken = default)
        {
            return Task.FromResult<ReservationDetailsDTO?>(null);
        }

        public Task<ResourceOccupancy> GetResourceOccupancyAsync(
            DateTime start,
            DateTime end,
            CancellationToken cancellationToken = default)
        {
            return Task.FromResult(ResourceOccupancy.None);
        }
    }
}
