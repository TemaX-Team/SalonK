using backend.Authorization;
using backend.DTOs.Clients;
using backend.Routing;
using backend.Services.Clients;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Authorize]
[Route(ApiRoutes.V1 + "/clients")]
[Route(ApiRoutes.V2 + "/clients")]
public class ClientsController : ControllerBase
{
    private readonly IClientService _clientService;

    public ClientsController(IClientService clientService)
    {
        _clientService = clientService;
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
}
