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
/// Public, like the Public Website's service catalogue (Table 4-1; decision D6).
/// </summary>
[ApiController]
[AllowAnonymous]
[Route(ApiRoutes.V1 + "/services")]
public sealed class ServiceController(ServiceService serviceService) : ControllerBase
{
    /// <summary>Get All Services: the available (active) services.</summary>
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ServiceResponseDTO>>> GetAllServices(CancellationToken cancellationToken)
    {
        var services = await serviceService.GetAvailableServicesAsync(cancellationToken);
        return Ok(services.Select(ServiceResponseDTO.From).ToList());
    }

    /// <summary>Get Service Details: 404 when the service is unknown or unavailable (decision D5).</summary>
    [HttpGet("{serviceId}")]
    public async Task<ActionResult<ServiceResponseDTO>> GetServiceDetails(uint serviceId, CancellationToken cancellationToken)
    {
        var service = await serviceService.GetServiceDetailsAsync(new ServiceId(serviceId), cancellationToken);
        return service is null ? NotFound() : Ok(ServiceResponseDTO.From(service));
    }
}
