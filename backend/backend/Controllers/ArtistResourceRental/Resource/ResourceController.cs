using backend.DTOs.ArtistResourceRental.Resource;
using backend.Models.ArtistResourceRental.Resource;
using backend.Routing;
using backend.Services.ArtistResourceRental.Resource;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.ArtistResourceRental.Resource;

[Route($"{ApiRoutes.V1}/[controller]")]
[ApiController]
[Authorize(Roles = Roles.Owner)]
public class ResourceController : ControllerBase
{
    private readonly IResourceService _resourceService;

    public ResourceController(
        IResourceService resourceService)
    {
        _resourceService = resourceService;
    }

    [HttpPatch("{resourceId}/availability")]
    public async Task<IActionResult> UpdateAvailability(
        uint resourceId,
        [FromBody] UpdateResourceAvailabilityDTO request,
        CancellationToken cancellationToken)
    {
        if (request.AvailabilityStatus is not { } status ||
            !Enum.IsDefined(status))
        {
            return BadRequest(new
            {
                code = "INVALID_AVAILABILITY_STATUS"
            });
        }

        var updated = await _resourceService
            .UpdateAvailabilityAsync(
                new ResourceId(resourceId),
                status,
                cancellationToken);

        if (!updated)
        {
            return NotFound(new
            {
                code = "RESOURCE_NOT_FOUND"
            });
        }

        return NoContent();
    }

    [HttpPost]
    public async Task<IActionResult> CreateResource(
    [FromBody] CreateResourceDTO request,
    CancellationToken cancellationToken)
    {
        if (request.ResourceType is not { } resourceType ||
            !Enum.IsDefined(resourceType))
        {
            return BadRequest(new
            {
                code = "INVALID_RESOURCE_TYPE"
            });
        }

        var resource = await _resourceService.CreateAsync(
            resourceType,
            cancellationToken);

        return StatusCode(
            StatusCodes.Status201Created,
            new
            {
                resourceId = resource.resourceId.Value,
                resourceType = resource.resourceType,
                availabilityStatus = resource.availabilityStatus
            });
    }
}