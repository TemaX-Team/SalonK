
using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.Routing;
using backend.Services.AppointmentBooking.Appointment.Scheduling;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Authorize(Roles = "Owner")]
[Route(ApiRoutes.V1 + "/schedule")]
[Route(ApiRoutes.V2 + "/schedule")]
public class AppointmentController : ControllerBase
{
    private readonly IAppointmentService _scheduleService;

    public AppointmentController(IAppointmentService scheduleService)
    {
        _scheduleService = scheduleService;
    }

    [HttpGet]
    public async Task<ActionResult<ScheduleResponseDTO>> GetSchedule(
        [FromQuery] DateOnly? date,
        [FromQuery] string view = "day",
        CancellationToken cancellationToken = default)
    {
        if (date is null)
        {
            return BadRequest(new
            {
                code = "SCHEDULE_DATE_REQUIRED"
            });
        }

        if (date.Value < DateOnly.MinValue.AddDays(7) ||
            date.Value > DateOnly.MaxValue.AddDays(-7))
        {
            return BadRequest(new
            {
                code = "INVALID_SCHEDULE_DATE"
            });
        }

        string normalizedView = view?.Trim().ToLowerInvariant()
            ?? string.Empty;

        if (normalizedView != "day" &&
            normalizedView != "week")
        {
            return BadRequest(new
            {
                code = "INVALID_SCHEDULE_VIEW"
            });
        }

        var schedule = await _scheduleService.GetScheduleAsync(
            date.Value,
            normalizedView,
            cancellationToken);

        return Ok(schedule);
    }

    [HttpGet("appointments/{appointmentId}")]
    public async Task<ActionResult<AppointmentDetailsDTO>>
        GetAppointmentDetails(
            string appointmentId,
            CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(appointmentId))
        {
            return BadRequest(new
            {
                code = "INVALID_APPOINTMENT_ID"
            });
        }

        var appointment =
            await _scheduleService.GetAppointmentDetailsAsync(
                appointmentId,
                cancellationToken);

        if (appointment is null)
        {
            return NotFound(new
            {
                code = "APPOINTMENT_NOT_FOUND"
            });
        }

        return Ok(appointment);
    }
}
