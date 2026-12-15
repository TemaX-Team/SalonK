
using backend.DTOs.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Artist;
using backend.Routing;
using backend.Services.ArtistResourceRental.Reservation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.ArtistResourceRental.Reservation;

[ApiController]
[Authorize(Roles = "Owner,Artist")]
[Route($"{ApiRoutes.V1}/reservations")]
public class ReservationController : ControllerBase
{
    private readonly IReservationService _reservationService;

    public ReservationController(
        IReservationService reservationService)
    {
        _reservationService = reservationService;
    }


   [HttpGet("schedule")]
    public async Task<ActionResult<IReadOnlyList<ResourceScheduleDTO>>> GetSchedule(
        [FromQuery] DateTimeOffset start,
        [FromQuery] DateTimeOffset end,
        CancellationToken cancellationToken)
    {
        if (start.Offset != TimeSpan.Zero ||
            end.Offset != TimeSpan.Zero ||
            end <= start)
        {
            return BadRequest(new
            {
                code = "INVALID_SCHEDULE_RANGE"
            });
        }

        var schedule = await _reservationService
            .GetResourceScheduleAsync(
                start,
                end,
                cancellationToken);

        return Ok(schedule);
    }

    [HttpGet("{reservationId}")]
    [Authorize(Roles = "Owner,Artist")]
    public async Task<ActionResult<ReservationDetailsDTO>>
    GetReservationDetails(
        uint reservationId,
        CancellationToken cancellationToken)
    {
        var reservation = await _reservationService
            .GetReservationDetailsAsync(reservationId, cancellationToken);

        if (reservation is null)
        {
            return NotFound(new
            {
                code = "RESERVATION_NOT_FOUND"
            });
        }

        return Ok(reservation);
    }

    [HttpPost("{artistId}")]
    [Authorize(Roles = "Artist, Owner")]
    public async Task<ActionResult<ReservationResponseDTO>> AddReservation(
    [FromBody] CreateReservationRequestDTO createReservationRequest,
    [FromRoute] uint artistId,
    CancellationToken cancellationToken = default)
    {
        try
        {
            var response = await _reservationService.MakeReservationAsync(
                createReservationRequest,
                new ArtistId(artistId),
                cancellationToken);

            return StatusCode(StatusCodes.Status201Created, response);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { code = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                new { code = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { code = ex.Message });
        }
        catch (InvalidOperationException ex)
            when (ex.Message is "NO_AVAILABLE_RESOURCES"
                or "RESERVATION_CONFLICT")
        {
            return Conflict(new { code = ex.Message });
        }
    }

    [HttpPut("{artistId}/{reservationId}/note")]
    [Authorize(Roles = "Owner, Artist")]
    public async Task<ActionResult<ReservationResponseDTO>> AddNote(
    [FromBody] AddReservationNoteRequestDTO addReservationNoteRequest,
    [FromRoute] uint artistId,
    [FromRoute] uint reservationId,
    CancellationToken cancellationToken = default)
    {
        try
        {
            var response = await _reservationService.AddNoteAsync(
                new ArtistId(artistId),
                new Models.ArtistResourceRental.Reservation.ReservationId(reservationId),
                addReservationNoteRequest,
                cancellationToken);

            return Ok(response);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { code = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                new { code = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { code = ex.Message });
        }
    }
}
