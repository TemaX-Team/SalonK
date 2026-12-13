using backend.Authorization;
using backend.Routing;
using backend.Services.ArtistResourceRental.Artist;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers.ArtistResourceRental.Artist;

[ApiController]
[Authorize(Roles = "Artist")]
[Route($"{ApiRoutes.V1}/artists")]
public class ArtistController : ControllerBase
{
    private readonly IArtistService _artistService;

    public ArtistController(IArtistService artistService)
    {
        _artistService = artistService;
    }

    [HttpGet("me")]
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
}