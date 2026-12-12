using backend.Authorization;
using backend.DTOs.ClientManagement;
using backend.DTOs.AppointmentBooking.Appointment.Client;
using backend.Routing;
using backend.Services.ClientManagement;
using backend.Services.AppointmentBooking.Appointment.Client;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.ClientManagement;

[ApiController]
[Authorize]
[Route(ApiRoutes.V1 + "/clients")]
[Route(ApiRoutes.V2 + "/clients")]
public class ClientsController : ControllerBase
{
    private readonly IClientService _clientService;
    private readonly IClientScheduleService _clientScheduleService;

    public ClientsController(
        IClientService clientService,
        IClientScheduleService clientScheduleService)
    {
        _clientService = clientService;
        _clientScheduleService = clientScheduleService;
    }

    /// <summary>GET clients/me: the signed-in client's own profile.</summary>
    [HttpGet("me")]
    [Authorize(Roles = Roles.Client)]
    public async Task<ActionResult<ClientProfileDTO>> GetMyProfile(
        CancellationToken cancellationToken = default)
    {
        var profile = await _clientService.GetMyProfileAsync(User, cancellationToken);

        return profile is null
            ? NotFound(new { code = ErrorCodes.ClientProfileNotFound })
            : Ok(profile);
    }

    /// <summary>GET clients/me/appointments: the signed-in client's own schedule.</summary>
    [HttpGet("me/appointments")]
    [Authorize(Roles = Roles.Client)]
    public async Task<ActionResult<IReadOnlyList<ClientAppointmentDTO>>> GetMyAppointments(
        CancellationToken cancellationToken = default)
    {
        var appointments = await _clientService.GetMyAppointmentsAsync(User, cancellationToken);

        return appointments is null
            ? NotFound(new { code = ErrorCodes.ClientProfileNotFound })
            : Ok(appointments);
    }

    /// <summary>
    /// GET clients/{clientId}/appointments?date=YYYY-MM-DD&amp;view=day|week: the salon
    /// schedule as this client sees it (SLK-39). Only the client themself may ask;
    /// anyone else gets 403. Browse only; nothing can be booked here.
    /// </summary>
    [HttpGet("{clientId}/appointments")]
    [Authorize(Roles = Roles.Client)]
    public async Task<ActionResult<ClientScheduleResponseDTO>> GetClientSchedule(
        string clientId,
        [FromQuery] DateOnly? date,
        [FromQuery] string view = "week",
        CancellationToken cancellationToken = default)
    {
        if (!await _clientService.CanViewClientAsync(User, clientId, cancellationToken))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { code = ErrorCodes.AccessDenied });
        }

        if (date is null)
        {
            return BadRequest(new { code = "SCHEDULE_DATE_REQUIRED" });
        }

        if (date.Value < DateOnly.MinValue.AddDays(7) ||
            date.Value > DateOnly.MaxValue.AddDays(-7))
        {
            return BadRequest(new { code = "INVALID_SCHEDULE_DATE" });
        }

        var normalizedView = view?.Trim().ToLowerInvariant() ?? string.Empty;
        if (normalizedView != "day" && normalizedView != "week")
        {
            return BadRequest(new { code = "INVALID_SCHEDULE_VIEW" });
        }

        var schedule = await _clientScheduleService.GetScheduleAsync(
            User, date.Value, normalizedView, cancellationToken);

        return schedule is null
            ? NotFound(new { code = ErrorCodes.ClientProfileNotFound })
            : Ok(schedule);
    }

    /// <summary>
    /// GET clients/{clientId}: the Owner can read any client; a client only their own.
    /// Anyone else gets 403, even for ids that do not exist, so valid ids are not revealed.
    /// </summary>
    [HttpGet("{clientId}")]
    public async Task<ActionResult<ClientProfileDTO>> GetClient(
        string clientId,
        CancellationToken cancellationToken = default)
    {
        if (!await _clientService.CanViewClientAsync(User, clientId, cancellationToken))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { code = ErrorCodes.AccessDenied });
        }

        var client = await _clientService.GetClientAsync(clientId, cancellationToken);

        return client is null ? NotFound(new { code = ErrorCodes.ClientProfileNotFound }) : Ok(client);
    }

[HttpGet]
[Authorize(Roles = Roles.Owner)]
public async Task<ActionResult<IReadOnlyList<OwnerClientSummaryDTO>>> SearchClients(
    [FromQuery] string? searchTerm,
    CancellationToken cancellationToken)
{
    var clients = await _clientService.SearchClientsAsync(
        searchTerm,
        cancellationToken);

    return Ok(clients);
}

[HttpGet("{clientId}/owner-profile")]
[Authorize(Roles = Roles.Owner)]
public async Task<ActionResult<OwnerClientProfileDTO>> GetOwnerClientProfile(
    string clientId,
    CancellationToken cancellationToken)
{
    var profile = await _clientService.GetOwnerClientProfileAsync(
        clientId,
        cancellationToken);

    if (profile is null)
    {
        return NotFound(new
        {
            code = ErrorCodes.ClientProfileNotFound
        });
    }

    return Ok(profile);
}

[HttpPut("{clientId}/owner-profile")]
[Authorize(Roles = Roles.Owner)]
public async Task<ActionResult<OwnerClientProfileDTO>> UpdateClientProfile(
    string clientId,
    [FromBody] UpdateClientProfileDTO request,
    CancellationToken cancellationToken)
{
    var profile = await _clientService.UpdateClientProfileAsync(
        clientId,
        request,
        cancellationToken);

    if (profile is null)
    {
        return NotFound(new
        {
            code = ErrorCodes.ClientProfileNotFound
        });
    }

    return Ok(profile);
}
}
