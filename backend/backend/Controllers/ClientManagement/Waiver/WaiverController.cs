using backend.DTOs.ClientManagement.Waivers;
using backend.Models.ClientManagement.Waivers;
using backend.Routing;
using backend.Services.ClientManagement.Waivers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.ClientManagement.Waivers;

/// <summary>
/// WaiverController: the salon's waivers, under the team's versioned prefix.
/// Waivers are immutable, so there is no PUT or DELETE: editing a waiver is a
/// POST that saves its next version, and its history can always be read.
/// Every signed-in role (Owner, Artist, Client) can read waivers; only the Owner
/// adds or edits them.
/// </summary>
[ApiController]
[Authorize(Roles = Roles.Owner + "," + Roles.Artist + "," + Roles.Client)]
[Route(ApiRoutes.V1 + "/waivers")]
public sealed class WaiverController(WaiverService waiverService) : ControllerBase
{
    /// <summary>Error key returned when an edit has the same text as the current version.</summary>
    public const string UnchangedErrorKey = "waiver";

    /// <summary>Every waiver with its current version.</summary>
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<WaiverResponseDTO>>> GetWaivers(CancellationToken cancellationToken)
    {
        var waivers = await waiverService.GetWaiversAsync(cancellationToken);
        return Ok(waivers.Select(WaiverResponseDTO.From).ToList());
    }

    /// <summary>One waiver with its current version; 404 when unknown.</summary>
    [HttpGet("{waiverId}")]
    public async Task<ActionResult<WaiverResponseDTO>> GetWaiver(uint waiverId, CancellationToken cancellationToken)
    {
        var waiver = await waiverService.GetWaiverAsync(new WaiverId(waiverId), cancellationToken);
        return waiver is null ? NotFound() : Ok(WaiverResponseDTO.From(waiver));
    }

    /// <summary>The waiver's history: every version, newest first; 404 when unknown.</summary>
    [HttpGet("{waiverId}/versions")]
    public async Task<ActionResult<IReadOnlyList<WaiverVersionResponseDTO>>> GetWaiverVersions(
        uint waiverId,
        CancellationToken cancellationToken)
    {
        var versions = await waiverService.GetVersionsAsync(new WaiverId(waiverId), cancellationToken);
        return versions is null ? NotFound() : Ok(versions.Select(WaiverVersionResponseDTO.From).ToList());
    }

    /// <summary>Adds a waiver; its text is saved as version 1 (201 with its location).</summary>
    [HttpPost]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<WaiverResponseDTO>> CreateWaiver(
        [FromBody] CreateWaiverDTO request,
        CancellationToken cancellationToken)
    {
        var waiver = await waiverService.CreateWaiverAsync(request, cancellationToken);
        return CreatedAtAction(
            nameof(GetWaiver),
            new { waiverId = waiver.WaiverId.Value },
            WaiverResponseDTO.From(waiver));
    }

    /// <summary>
    /// Edits a waiver by saving its next version (201). 404 when the waiver is
    /// unknown; 400 when the text is the same as the current version.
    /// </summary>
    [HttpPost("{waiverId}/versions")]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<WaiverResponseDTO>> CreateWaiverVersion(
        uint waiverId,
        [FromBody] CreateWaiverDTO request,
        CancellationToken cancellationToken)
    {
        var result = await waiverService.CreateVersionAsync(new WaiverId(waiverId), request, cancellationToken);

        return result.Outcome switch
        {
            WaiverVersionOutcome.WaiverNotFound => NotFound(),
            WaiverVersionOutcome.Unchanged => BadRequest(new ValidationProblemDetails(
                new Dictionary<string, string[]>
                {
                    [UnchangedErrorKey] = ["The text is the same as the current version."],
                })),
            _ => CreatedAtAction(
                nameof(GetWaiver),
                new { waiverId },
                WaiverResponseDTO.From(result.Waiver!)),
        };
    }
}
