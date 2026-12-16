using backend.Authorization;
using backend.DTOs.ClientManagement.Waivers;
using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;
using backend.Routing;
using backend.Services.AppointmentBooking.Appointment.Booking;
using backend.Services.ClientManagement;
using backend.Services.ClientManagement.Waivers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.ClientManagement.Waivers;

/// <summary>
/// WaiverController: the salon's waivers, under the team's versioned prefix.
/// Waivers are immutable, so there is no PUT or DELETE: editing a waiver is a
/// POST that saves its next version, and its history can always be read.
/// Every signed-in role (Owner, Artist, Client) can read waivers; only the Owner
/// adds or edits them. Fill out waiver: only the signed-in client sees the waivers
/// their services require, signs them, and finds their signed waivers on their profile.
/// </summary>
[ApiController]
[Authorize(Roles = Roles.Owner + "," + Roles.Artist + "," + Roles.Client)]
[Route(ApiRoutes.V1 + "/[controller]s")]
public sealed class WaiverController(
    WaiverService waiverService,
    IClientService clientService) : ControllerBase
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

    // ---- Fill out waiver: the signed-in client's waivers ----

    /// <summary>
    /// GET waivers/required?serviceIds=1&amp;serviceIds=2: the current version of each
    /// waiver these services require, and whether the client already signed it.
    /// 400 SERVICES_REQUIRED or SERVICE_NOT_FOUND.
    /// </summary>
    [HttpGet("required")]
    [Authorize(Roles = Roles.Client)]
    public async Task<ActionResult<IReadOnlyList<RequiredWaiverDTO>>> GetRequiredWaivers(
        [FromQuery] List<uint>? serviceIds,
        CancellationToken cancellationToken)
    {
        var clientId = await SignedInClientIdAsync(cancellationToken);
        if (clientId is null)
            return ClientProfileNotFound();

        var result = await waiverService.GetRequiredWaiversAsync(
            clientId.Value, serviceIds ?? [], cancellationToken);

        return result.Outcome switch
        {
            RequiredWaiversOutcome.ServicesRequired => BadRequest(new { code = BookingErrorCodes.ServicesRequired }),
            RequiredWaiversOutcome.ServiceNotFound => BadRequest(new { code = BookingErrorCodes.ServiceNotFound }),
            _ => Ok(result.Waivers.Select(RequiredWaiverDTO.From).ToList()),
        };
    }

    /// <summary>
    /// GET waivers/pending: the waivers to sign before the client's upcoming
    /// appointments, soonest first (an appointment the owner booked by phone).
    /// </summary>
    [HttpGet("pending")]
    [Authorize(Roles = Roles.Client)]
    public async Task<ActionResult<IReadOnlyList<PendingWaiverDTO>>> GetPendingWaivers(
        CancellationToken cancellationToken)
    {
        var clientId = await SignedInClientIdAsync(cancellationToken);
        if (clientId is null)
            return ClientProfileNotFound();

        var pending = await waiverService.GetPendingWaiversAsync(clientId.Value, cancellationToken);
        return Ok(pending.Select(PendingWaiverDTO.From).ToList());
    }

    /// <summary>GET waivers/signed: every waiver the client signed, newest first.</summary>
    [HttpGet("signed")]
    [Authorize(Roles = Roles.Client)]
    public async Task<ActionResult<IReadOnlyList<SignedWaiverDTO>>> GetSignedWaivers(
        CancellationToken cancellationToken)
    {
        var clientId = await SignedInClientIdAsync(cancellationToken);
        if (clientId is null)
            return ClientProfileNotFound();

        var signed = await waiverService.GetSignedWaiversAsync(clientId.Value, cancellationToken);
        return Ok(signed.Select(SignedWaiverDTO.From).ToList());
    }

    /// <summary>
    /// POST waivers/signed: records the client's signed waiver of a waiver's current
    /// version (201). 200 with the first signed waiver when it was already signed;
    /// 400 when information is missing; 404 WAIVER_NOT_FOUND; 409 WAIVER_VERSION_OUTDATED.
    /// </summary>
    [HttpPost("signed")]
    [Authorize(Roles = Roles.Client)]
    public async Task<ActionResult<SignedWaiverDTO>> RecordSignedWaiver(
        [FromBody] SignWaiverDTO request,
        CancellationToken cancellationToken)
    {
        var clientId = await SignedInClientIdAsync(cancellationToken);
        if (clientId is null)
            return ClientProfileNotFound();

        var result = await waiverService.RecordSignedWaiverAsync(clientId.Value, request, cancellationToken);

        return result.Outcome switch
        {
            SignWaiverOutcome.WaiverNotFound => NotFound(new { code = WaiverErrorCodes.WaiverNotFound }),
            SignWaiverOutcome.VersionOutdated => Conflict(new { code = WaiverErrorCodes.VersionOutdated }),
            SignWaiverOutcome.AlreadySigned => Ok(SignedWaiverDTO.From(result.SignedWaiver!)),
            _ => StatusCode(StatusCodes.Status201Created, SignedWaiverDTO.From(result.SignedWaiver!)),
        };
    }

    private async Task<ClientId?> SignedInClientIdAsync(CancellationToken cancellationToken) =>
        (await clientService.FindClientToBookForAsync(User, null, cancellationToken))?.ClientId;

    private NotFoundObjectResult ClientProfileNotFound() =>
        NotFound(new { code = ErrorCodes.ClientProfileNotFound });
}
