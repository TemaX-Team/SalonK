
using backend.Authorization;
using backend.Routing;
using backend.DTOs.ArtistResourceRental.Artist;
using backend.Services.ArtistResourceRental.Artist;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.ArtistResourceRental.Artist;

[ApiController]
[Authorize(Roles = "Owner,Artist")]
[Route($"{ApiRoutes.V1}/artists")]
public class ArtistController : ControllerBase
{
    private readonly IArtistService _artistService;

    public ArtistController(IArtistService artistService)
    {
        _artistService = artistService;
    }

    [HttpGet("me")]
    [Authorize(Roles = "Artist")]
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
                new { code = "ARTIST_NOT_AUTHORIZED" });
        }

        return Ok(new
        {
            artistId = artist.ArtistId.Value
        });
    }

    [HttpGet]
    [Authorize(Roles = "Owner")]
    public async Task<ActionResult<IReadOnlyList<ArtistSelectionDTO>>>
        GetAuthorizedArtists(
            CancellationToken cancellationToken = default)
    {
        var artists = await _artistService
            .GetAuthorizedArtistsAsync(cancellationToken);

        return Ok(artists);
    }
}
