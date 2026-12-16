using backend.Authorization;
using backend.DTOs.ClientManagement;
using backend.DTOs.AppointmentBooking.Appointment.Client;
using backend.Routing;
using backend.Services.ClientManagement;
using backend.Services.AppointmentBooking.Appointment.Booking;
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
    /// <summary>
    /// SLK-27: the owner books for a client (e.g. by phone) with the same
    /// endpoints; CanViewClientAsync still keeps a client to their own id.
    /// </summary>
    private const string ClientOrOwner = Roles.Client + "," + Roles.Owner;

    private readonly IClientService _clientService;
    private readonly IClientScheduleService _clientScheduleService;
    private readonly IAppointmentBookingService _bookingService;
    private readonly IClientReportService _clientReportService;

    public ClientsController(
        IClientService clientService,
        IClientScheduleService clientScheduleService,
        IAppointmentBookingService bookingService,
        IClientReportService clientReportService)
    {
        _clientService = clientService;
        _clientScheduleService = clientScheduleService;
        _bookingService = bookingService;
        _clientReportService = clientReportService;
    }

    /// <summary>
    /// GET clients/{clientId}/appointments/bookable-starts?date=YYYY-MM-DD&amp;view=day|week&amp;serviceIds=1&amp;serviceIds=2:
    /// the times the booking page can offer for these services (SLK-27). Same
    /// checks as booking itself, including a free chair/bed for each service.
    /// </summary>
    [HttpGet("{clientId}/appointments/bookable-starts")]
    [Authorize(Roles = ClientOrOwner)]
    public async Task<ActionResult<BookableStartsDTO>> GetBookableStarts(
        string clientId,
        [FromQuery] DateOnly? date,
        [FromQuery] List<string>? serviceIds,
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

        var result = await _bookingService.GetBookableStartsAsync(
            User, serviceIds, date.Value, normalizedView, clientId, cancellationToken);

        if (result.StartTimes is not null)
        {
            return Ok(new BookableStartsDTO { StartTimes = result.StartTimes.ToList() });
        }

        var body = new { code = result.ErrorCode };

        return result.ErrorCode == ErrorCodes.ClientProfileNotFound
            ? NotFound(body)
            : BadRequest(body);
    }

    /// <summary>
    /// POST clients/{clientId}/appointments: books an appointment for this client
    /// (SLK-27 / UC02). The client books for themself, or the owner books for this client; others get 403.
    /// 201 with the appointment; 400/409 with a { code } when it cannot be booked.
    /// </summary>
    [HttpPost("{clientId}/appointments")]
    [Authorize(Roles = ClientOrOwner)]
    public async Task<ActionResult<BookedAppointmentDTO>> BookAppointment(
        string clientId,
        [FromBody] BookAppointmentRequestDTO request,
        CancellationToken cancellationToken = default)
    {
        if (!await _clientService.CanViewClientAsync(User, clientId, cancellationToken))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { code = ErrorCodes.AccessDenied });
        }

        var result = await _bookingService.BookAsync(User, request, clientId, cancellationToken);

        if (result.Succeeded)
        {
            return StatusCode(StatusCodes.Status201Created, result.Appointment);
        }

        var body = new { code = result.ErrorCode };

        return result.ErrorCode switch
        {
            ErrorCodes.ClientProfileNotFound => NotFound(body),
            BookingErrorCodes.ClientCannotBook => StatusCode(StatusCodes.Status403Forbidden, body),
            BookingErrorCodes.TimeUnavailable or BookingErrorCodes.NoResourceAvailable => Conflict(body),
            _ => BadRequest(body)
        };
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

    /// PUT clients/me: updates the signed-in client's own profile.

    [HttpPut("me")]
    [Authorize(Roles = Roles.Client)]
    public async Task<ActionResult<ClientProfileDTO>> UpdateMyProfile(
        [FromBody] UpdateOwnProfileDTO request,
        CancellationToken cancellationToken = default)
    {
        var profile = await _clientService.UpdateMyProfileAsync(
            User,
            request,
            cancellationToken);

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
    /// schedule as this client sees it (SLK-39). The client themself or the owner may ask;
    /// anyone else gets 403. Browse only; nothing can be booked here.
    /// </summary>
    [HttpGet("{clientId}/appointments")]
    [Authorize(Roles = ClientOrOwner)]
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
            User, date.Value, normalizedView, clientId, cancellationToken);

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


    [HttpGet("{clientId}/reports")]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<ClientReportsDTO>> GetClientReports(
        string clientId,
        CancellationToken cancellationToken)
    {
        var reports = await _clientReportService.GetReportsAsync(
            clientId,
            cancellationToken);

        if (reports is null)
        {
            return NotFound(new
            {
                code = ErrorCodes.ClientProfileNotFound
            });
        }

        return Ok(reports);
    }

    [HttpPost("{clientId}/reports")]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<ClientReportDTO>> CreateClientReport(
        string clientId,
        [FromBody] CreateClientReportDTO request,
        CancellationToken cancellationToken)
    {
        var report = await _clientReportService.CreateReportAsync(
            clientId,
            request,
            cancellationToken);

        if (report is null)
        {
            return NotFound(new
            {
                code = ErrorCodes.ClientProfileNotFound
            });
        }

        return StatusCode(
            StatusCodes.Status201Created,
            report);
    }
}
