using backend.Authorization;
using backend.DTOs.ClientManagement.Waivers;
using backend.Models.ClientManagement;
using backend.Routing;
using backend.Services.AppointmentBooking.Appointment.Booking;
using backend.Services.ClientManagement;
using backend.Services.ClientManagement.Waivers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.ClientManagement.Waivers;

/// <summary>
/// Fill out waiver: the signed-in client's waivers. They see the waivers their
/// selected services require, sign them, and find every waiver they signed on
/// their profile. Only the client signs their own waivers.
/// </summary>
[ApiController]
[Authorize(Roles = Roles.Client)]
[Route(ApiRoutes.V1 + "/clients/me/waivers")]
public sealed class ClientWaiversController(
    IClientService clientService,
    WaiverSignatureService waiverSignatureService) : ControllerBase
{
    /// <summary>
    /// GET clients/me/waivers/required?serviceIds=1&amp;serviceIds=2: the current version
    /// of each waiver these services require, and whether the client already signed it.
    /// 400 SERVICES_REQUIRED or SERVICE_NOT_FOUND.
    /// </summary>
    [HttpGet("required")]
    public async Task<ActionResult<IReadOnlyList<RequiredWaiverDTO>>> GetRequiredWaivers(
        [FromQuery] List<uint>? serviceIds,
        CancellationToken cancellationToken)
    {
        var clientId = await SignedInClientIdAsync(cancellationToken);
        if (clientId is null)
            return ClientProfileNotFound();

        var result = await waiverSignatureService.GetRequiredWaiversAsync(
            clientId.Value, serviceIds ?? [], cancellationToken);

        return result.Outcome switch
        {
            RequiredWaiversOutcome.ServicesRequired => BadRequest(new { code = BookingErrorCodes.ServicesRequired }),
            RequiredWaiversOutcome.ServiceNotFound => BadRequest(new { code = BookingErrorCodes.ServiceNotFound }),
            _ => Ok(result.Waivers.Select(RequiredWaiverDTO.From).ToList()),
        };
    }

    /// <summary>
    /// POST clients/me/waivers/signatures: signs a waiver's current version (201).
    /// 200 with the first signature when it was already signed; 400 when information
    /// is missing; 404 WAIVER_NOT_FOUND; 409 WAIVER_VERSION_OUTDATED.
    /// </summary>
    [HttpPost("signatures")]
    public async Task<ActionResult<WaiverSignatureResponseDTO>> SignWaiver(
        [FromBody] SignWaiverDTO request,
        CancellationToken cancellationToken)
    {
        var clientId = await SignedInClientIdAsync(cancellationToken);
        if (clientId is null)
            return ClientProfileNotFound();

        var result = await waiverSignatureService.SignAsync(clientId.Value, request, cancellationToken);

        return result.Outcome switch
        {
            SignWaiverOutcome.WaiverNotFound => NotFound(new { code = WaiverSignatureErrorCodes.WaiverNotFound }),
            SignWaiverOutcome.VersionOutdated => Conflict(new { code = WaiverSignatureErrorCodes.VersionOutdated }),
            SignWaiverOutcome.AlreadySigned => Ok(WaiverSignatureResponseDTO.From(result.Signature!)),
            _ => StatusCode(StatusCodes.Status201Created, WaiverSignatureResponseDTO.From(result.Signature!)),
        };
    }

    /// <summary>GET clients/me/waivers/signatures: every waiver the client signed, newest first.</summary>
    [HttpGet("signatures")]
    public async Task<ActionResult<IReadOnlyList<WaiverSignatureResponseDTO>>> GetSignatures(
        CancellationToken cancellationToken)
    {
        var clientId = await SignedInClientIdAsync(cancellationToken);
        if (clientId is null)
            return ClientProfileNotFound();

        var signatures = await waiverSignatureService.GetSignaturesAsync(clientId.Value, cancellationToken);
        return Ok(signatures.Select(WaiverSignatureResponseDTO.From).ToList());
    }

    /// <summary>
    /// GET clients/me/waivers/pending: the waivers to sign before the client's upcoming
    /// appointments, soonest first (an appointment the owner booked by phone).
    /// </summary>
    [HttpGet("pending")]
    public async Task<ActionResult<IReadOnlyList<PendingWaiverDTO>>> GetPendingWaivers(
        CancellationToken cancellationToken)
    {
        var clientId = await SignedInClientIdAsync(cancellationToken);
        if (clientId is null)
            return ClientProfileNotFound();

        var pending = await waiverSignatureService.GetPendingWaiversAsync(clientId.Value, cancellationToken);
        return Ok(pending.Select(PendingWaiverDTO.From).ToList());
    }

    private async Task<ClientId?> SignedInClientIdAsync(CancellationToken cancellationToken) =>
        (await clientService.FindClientToBookForAsync(User, null, cancellationToken))?.ClientId;

    private NotFoundObjectResult ClientProfileNotFound() =>
        NotFound(new { code = ErrorCodes.ClientProfileNotFound });
}
