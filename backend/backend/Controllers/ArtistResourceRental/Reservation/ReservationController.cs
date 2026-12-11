
using backend.DTOs.ArtistResourceRental.Reservation;
using backend.Routing;
using backend.Services.ArtistResourceRental.Reservation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.ArtistResourceRental.Reservation;

[ApiController]
[Authorize(Roles = "Owner,Artist")]
[Route($"{ApiRoutes.V1}/reservation")]
public class ReservationController : ControllerBase
{
    private readonly IReservationService _reservationService;

    public ReservationController(
        IReservationService reservationService)
    {
        _reservationService = reservationService;
    }

    [HttpGet("schedule")]
    public async Task<ActionResult<IReadOnlyList<ResourceScheduleDTO>>>
        GetSchedule(
            [FromQuery] DateTime start,
            [FromQuery] DateTime end,
            CancellationToken cancellationToken)
    {
        if (start.Kind != DateTimeKind.Utc ||
            end.Kind != DateTimeKind.Utc ||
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
            .GetReservationDetailsAsync(
                reservationId,
                cancellationToken);

        if (reservation is null)
        {
            return NotFound(new
            {
                code = "RESERVATION_NOT_FOUND"
            });
        }

        return Ok(reservation);
    }
}
