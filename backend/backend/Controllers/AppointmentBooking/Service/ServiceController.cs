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
/// decision D6). Adding, editing, deactivating and reactivating a service
/// (OWN-SLK-75) are for the Owner only. [AllowAnonymous] sits on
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
            return UnknownWaiver();
        }

        return CreatedAtAction(
            nameof(GetServiceDetails),
            new { serviceId = service.ServiceId.Value },
            ServiceResponseDTO.From(service));
    }

    /// <summary>OWN-SLK-75: the Owner's list, with deactivated services and whether each is active.</summary>
    [HttpGet("manage")]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<IReadOnlyList<ServiceResponseDTO>>> GetOwnerServices(CancellationToken cancellationToken)
    {
        var services = await serviceService.GetAllServicesAsync(cancellationToken);
        return Ok(services.Select(ServiceResponseDTO.From).ToList());
    }

    /// <summary>
    /// OWN-SLK-75 Edit service: the Owner replaces a service's information (same
    /// rules as Add Service). 404 when unknown; 400 when a chosen waiver does not
    /// exist or was retired (one the service already required may stay).
    /// </summary>
    [HttpPut("{serviceId}")]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<ServiceResponseDTO>> UpdateService(
        uint serviceId,
        [FromBody] CreateServiceDTO request,
        CancellationToken cancellationToken)
    {
        var result = await serviceService.UpdateServiceAsync(new ServiceId(serviceId), request, cancellationToken);
        return result.Status switch
        {
            UpdateServiceStatus.Updated => Ok(ServiceResponseDTO.From(result.Service!)),
            UpdateServiceStatus.UnknownWaiver => UnknownWaiver(),
            _ => NotFound(),
        };
    }

    /// <summary>
    /// OWN-SLK-75: the active appointments (not cancelled or no-show, not over yet) that use the
    /// service, shown before deactivating it. 404 when the service is unknown.
    /// </summary>
    [HttpGet("{serviceId}/active-appointments")]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<IReadOnlyList<ServiceAppointmentDTO>>> GetActiveAppointments(
        uint serviceId,
        CancellationToken cancellationToken)
    {
        var appointments = await serviceService.GetActiveAppointmentsAsync(new ServiceId(serviceId), cancellationToken);
        return appointments is null
            ? NotFound()
            : Ok(appointments.Select(ServiceAppointmentDTO.From).ToList());
    }

    /// <summary>
    /// OWN-SLK-75 Deactivate service: clients can no longer see or book it. It is
    /// not deleted and its appointments are kept. 204, or 404 when unknown.
    /// </summary>
    [HttpPost("{serviceId}/deactivate")]
    [Authorize(Roles = Roles.Owner)]
    public async Task<IActionResult> DeactivateService(uint serviceId, CancellationToken cancellationToken) =>
        await serviceService.DeactivateServiceAsync(new ServiceId(serviceId), cancellationToken)
            ? NoContent()
            : NotFound();

    /// <summary>OWN-SLK-75 Reactivate service: clients can see and book it again. 204, or 404 when unknown.</summary>
    [HttpPost("{serviceId}/reactivate")]
    [Authorize(Roles = Roles.Owner)]
    public async Task<IActionResult> ReactivateService(uint serviceId, CancellationToken cancellationToken) =>
        await serviceService.ReactivateServiceAsync(new ServiceId(serviceId), cancellationToken)
            ? NoContent()
            : NotFound();

    private BadRequestObjectResult UnknownWaiver() =>
        BadRequest(new ValidationProblemDetails(new Dictionary<string, string[]>
        {
            [nameof(CreateServiceDTO.WaiverIds)] = ["Unknown or retired waiver."],
        }));
}
