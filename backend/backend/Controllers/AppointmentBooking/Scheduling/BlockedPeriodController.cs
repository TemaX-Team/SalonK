using backend.DTOs.AppointmentBooking.Scheduling;
using backend.Models.AppointmentBooking.Scheduling;
using backend.Routing;
using backend.Services.AppointmentBooking.Appointment.Scheduling;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.AppointmentBooking.Scheduling;

/// <summary>
/// SLK-34 Manage appointment availability: the Owner lists, blocks and removes
/// unavailable dates. Errors come back as { code } like the other controllers.
/// </summary>
[ApiController]
[Authorize(Roles = Roles.Owner)]
[Route(ApiRoutes.V1 + "/blocked-periods")]
[Route(ApiRoutes.V2 + "/blocked-periods")]
public sealed class BlockedPeriodController(IBlockedPeriodService blockedPeriodService) : ControllerBase
{
    /// <summary>Get Blocked Periods: the ones that have not ended yet, earliest first.</summary>
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<BlockedPeriodDTO>>> GetBlockedPeriods(
        CancellationToken cancellationToken)
    {
        var periods = await blockedPeriodService.GetUpcomingBlockedPeriodsAsync(cancellationToken);
        return Ok(periods.Select(BlockedPeriodDTO.From).ToList());
    }

    /// <summary>
    /// Block Period: 201 with the period (and any confirmed overlapping appointments);
    /// 400 for a past date; 409 when already blocked, or when appointments overlap
    /// and confirmOverlap was not sent (the appointments are listed, nothing is stored).
    /// </summary>
    [HttpPost]
    public async Task<ActionResult<CreatedBlockedPeriodDTO>> CreateBlockedPeriod(
        [FromBody] CreateBlockedPeriodDTO request,
        CancellationToken cancellationToken)
    {
        var result = await blockedPeriodService.CreateBlockedPeriodAsync(request, cancellationToken);

        if (result is { Succeeded: true, BlockedPeriod: not null })
        {
            return CreatedAtAction(
                nameof(GetBlockedPeriods),
                CreatedBlockedPeriodDTO.From(result.BlockedPeriod, result.OverlappingAppointments));
        }

        if (result.ErrorCode == BlockedPeriodErrorCodes.InPast)
        {
            return BadRequest(new { code = result.ErrorCode });
        }

        if (result.ErrorCode == BlockedPeriodErrorCodes.AppointmentsOverlap)
        {
            return Conflict(new
            {
                code = result.ErrorCode,
                overlappingAppointments = result.OverlappingAppointments,
            });
        }

        return Conflict(new { code = result.ErrorCode });
    }

    /// <summary>Remove Blocked Period: 204, or 404 when it does not exist.</summary>
    [HttpDelete("{blockedPeriodId}")]
    public async Task<IActionResult> RemoveBlockedPeriod(
        uint blockedPeriodId,
        CancellationToken cancellationToken)
    {
        var removed = await blockedPeriodService.RemoveBlockedPeriodAsync(
            new BlockedPeriodId(blockedPeriodId),
            cancellationToken);

        return removed
            ? NoContent()
            : NotFound(new { code = BlockedPeriodErrorCodes.NotFound });
    }
}
