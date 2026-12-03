using backend.Domain;
using backend.Dtos;
using backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

/// <summary>
/// ServiceController (Figure 4-4, Table 4-4): browsing endpoints for US-12.1.
/// Public, like the Public Website's service catalogue (Table 4-1; decision D6).
/// </summary>
[ApiController]
[AllowAnonymous]
[Route("api/services")]
public sealed class ServiceController(ServiceService serviceService) : ControllerBase
{
    /// <summary>Get All Services: the available (active) services.</summary>
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ServiceResponseDto>>> GetAllServices(CancellationToken cancellationToken)
    {
        var services = await serviceService.GetAvailableServicesAsync(cancellationToken);
        return Ok(services.Select(ServiceResponseDto.From).ToList());
    }

    /// <summary>Get Service Details: 404 when the service is unknown or unavailable (decision D5).</summary>
    [HttpGet("{serviceId}")]
    public async Task<ActionResult<ServiceResponseDto>> GetServiceDetails(uint serviceId, CancellationToken cancellationToken)
    {
        var service = await serviceService.GetServiceDetailsAsync(new ServiceId(serviceId), cancellationToken);
        return service is null ? NotFound() : Ok(ServiceResponseDto.From(service));
    }
}
