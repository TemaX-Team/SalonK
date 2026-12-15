using backend.Models.AppointmentBooking.Services;
using backend.Routing;
using backend.DTOs.AppointmentBooking.Services;
using backend.Services.AppointmentBooking.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.AppointmentBooking.Services;

/// <summary>
/// ServiceController (Figure 4-4, Table 4-4): browsing endpoints for US-12.1,
/// under the team's versioned prefix (Routing/ApiRoutes.cs; approved departure from
/// the unversioned /api/services in Table 4-4).
/// Browsing is public, like the Public Website's service catalogue (Table 4-1;
/// decision D6). Adding a service is for the Owner only. [AllowAnonymous] sits on
/// the browsing actions, not the class: on the class it would also open the
/// Owner-only actions to everyone.
/// </summary>
[ApiController]
[Authorize]
[Route(ApiRoutes.V1 + "/services")]
public sealed class ServiceController(ServiceService serviceService) : ControllerBase
{
    /// <summary>Get All Services: the available (active) services.</summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<IReadOnlyList<ServiceResponseDTO>>> GetAllServices(CancellationToken cancellationToken)
    {
        var services = await serviceService.GetAvailableServicesAsync(cancellationToken);
        return Ok(services.Select(ServiceResponseDTO.From).ToList());
    }

    /// <summary>Get Service Details: 404 when the service is unknown or unavailable (decision D5).</summary>
    [HttpGet("{serviceId}")]
    [AllowAnonymous]
    public async Task<ActionResult<ServiceResponseDTO>> GetServiceDetails(uint serviceId, CancellationToken cancellationToken)
    {
        var service = await serviceService.GetServiceDetailsAsync(new ServiceId(serviceId), cancellationToken);
        return service is null ? NotFound() : Ok(ServiceResponseDTO.From(service));
    }

    /// <summary>
    /// Add Service: the Owner creates a new, active service (201 with its location).
    /// 400 when a chosen waiver does not exist or was retired.
    /// </summary>
    [HttpPost]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<ServiceResponseDTO>> CreateService(
        [FromBody] CreateServiceDTO request,
        CancellationToken cancellationToken)
    {
        var service = await serviceService.CreateServiceAsync(request, cancellationToken);
        if (service is null)
        {
            return BadRequest(new ValidationProblemDetails(new Dictionary<string, string[]>
            {
                [nameof(CreateServiceDTO.WaiverIds)] = ["Unknown or retired waiver."],
            }));
        }

        return CreatedAtAction(
            nameof(GetServiceDetails),
            new { serviceId = service.ServiceId.Value },
            ServiceResponseDTO.From(service));
    }
}
