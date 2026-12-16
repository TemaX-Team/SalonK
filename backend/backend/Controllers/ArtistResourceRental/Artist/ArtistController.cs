using backend.Authorization;
using backend.DTOs.ArtistResourceRental.Artist;
using backend.Routing;
using backend.Services.ArtistResourceRental.Artist;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.ArtistResourceRental.Artist;

[ApiController]
[Authorize(Roles = Roles.Owner + "," + Roles.Artist)]
[Route(ApiRoutes.V1 + "/[controller]s")]
[Route(ApiRoutes.V2 + "/[controller]s")]
public class ArtistController : ControllerBase
{
    private readonly IArtistService _artistService;

    public ArtistController(IArtistService artistService)
    {
        _artistService = artistService;
    }

    [HttpGet("me")]
    [Authorize(Roles = "Artist")]
    [AllowUnapprovedArtist] // SLK-64: tells a pending artist that they are not approved yet.
    public async Task<IActionResult> GetCurrentArtist(
        CancellationToken cancellationToken = default)
    {
        var authUserId = User.GetAuthUserId();

        if (string.IsNullOrEmpty(authUserId))
        {
            return Unauthorized(new
            {
                code = "ARTIST_ACCESS_DENIED"
            });
        }

        var artist = await _artistService.GetByAuthUserIdAsync(
            authUserId,
            cancellationToken);

        if (artist is null)
        {
            return NotFound(new
            {
                code = "ARTIST_NOT_FOUND"
            });
        }

        if (!artist.IsAuthorized)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                new { code = ErrorCodes.ArtistNotAuthorized });
        }

        return Ok(new
        {
            artistId = artist.ArtistId.Value
        });
    }

    [HttpGet("authorized")]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<IReadOnlyList<ArtistSelectionDTO>>>
        GetAuthorizedArtists(
            CancellationToken cancellationToken = default)
    {
        var artists = await _artistService
            .GetAuthorizedArtistsAsync(cancellationToken);

        return Ok(artists);
    }

    [HttpGet]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<IReadOnlyList<OwnerArtistSummaryDTO>>>
        SearchArtists(
            [FromQuery] string? searchTerm,
            CancellationToken cancellationToken)
    {
        var artists = await _artistService.SearchArtistsAsync(
            searchTerm,
            cancellationToken);

        return Ok(artists);
    }

    [HttpGet("{artistId}/owner-profile")]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<OwnerArtistProfileDTO>>
        GetOwnerArtistProfile(
            string artistId,
            CancellationToken cancellationToken)
    {
        var profile =
            await _artistService.GetOwnerArtistProfileAsync(
                artistId,
                cancellationToken);

        if (profile is null)
        {
            return NotFound(new
            {
                code = ErrorCodes.ArtistProfileNotFound
            });
        }

        return Ok(profile);
    }

    /// <summary>
    /// SLK-64 Authorize artist: the owner approves (isAuthorized: true) or removes the
    /// approval of (false) an artist. Returns the updated profile, or 404.
    /// Existing reservations are kept either way.
    /// </summary>
    [HttpPut("{artistId}/authorization")]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<OwnerArtistProfileDTO>>
        SetArtistAuthorization(
            string artistId,
            [FromBody] SetArtistAuthorizationDTO request,
            CancellationToken cancellationToken)
    {
        var profile =
            await _artistService.SetArtistAuthorizationAsync(
                artistId,
                request.IsAuthorized!.Value,
                cancellationToken);

        if (profile is null)
        {
            return NotFound(new
            {
                code = ErrorCodes.ArtistProfileNotFound
            });
        }

        return Ok(profile);
    }

    [HttpPut("{artistId}/owner-profile")]
    [Authorize(Roles = Roles.Owner)]
    public async Task<ActionResult<OwnerArtistProfileDTO>>
        UpdateArtistProfile(
            string artistId,
            [FromBody] UpdateArtistProfileDTO request,
            CancellationToken cancellationToken)
    {
        var profile =
            await _artistService.UpdateArtistProfileAsync(
                artistId,
                request,
                cancellationToken);

        if (profile is null)
        {
            return NotFound(new
            {
                code = ErrorCodes.ArtistProfileNotFound
            });
        }

        return Ok(profile);
    }
}