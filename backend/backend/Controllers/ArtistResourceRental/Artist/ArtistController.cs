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