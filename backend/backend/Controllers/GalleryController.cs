using backend.Authorization;
using backend.Services.Gallery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/gallery")]
public class GalleryController : ControllerBase
{
    private readonly IGalleryService _galleryService;

    private const long MaxFileSize = 5 * 1024 * 1024;

    private static readonly HashSet<string> AllowedContentTypes =
        new(StringComparer.OrdinalIgnoreCase)
        {
            "image/jpeg",
            "image/png",
            "image/webp"
        };

    public GalleryController(IGalleryService galleryService)
    {
        _galleryService = galleryService;
    }

    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetAll()
    {
        var images = await _galleryService.GetAllAsync();

        return Ok(images);
    }

    [HttpPost]
    [Authorize(Roles = "Owner")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxFileSize + 64 * 1024)]
    public async Task<IActionResult> Upload(
        [FromForm] IFormFile file,
        [FromForm] string? description)
    {
        var authUserId = User.GetAuthUserId();

        if (string.IsNullOrWhiteSpace(authUserId))
        {
            return Unauthorized("User identity is missing.");
        }

        if (file == null || file.Length == 0)
        {
            return BadRequest("No image provided.");
        }

        if (file.Length > MaxFileSize)
        {
            return BadRequest("The image must not exceed 5 MB.");
        }

        if (!AllowedContentTypes.Contains(file.ContentType))
        {
            return BadRequest(
                "Only JPEG, PNG and WebP images are allowed.");
        }

        if (description != null && description.Length > 500)
        {
            return BadRequest(
                "Description must not exceed 500 characters.");
        }

        using var stream = file.OpenReadStream();

        var image = await _galleryService.UploadAsync(
            stream,
            file.FileName,
            description,
            authUserId);

        return StatusCode(
            StatusCodes.Status201Created,
            image);
    }

    [HttpDelete("{id:long}")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> Delete(uint id)
    {
        var authUserId = User.GetAuthUserId();

        if (string.IsNullOrWhiteSpace(authUserId))
        {
            return Unauthorized("User identity is missing.");
        }

        var isOwner = User.IsInRole("Owner");

        try
        {
            var deleted = await _galleryService.DeleteAsync(
                id,
                authUserId,
                isOwner);

            if (!deleted)
            {
                return NotFound("Gallery image not found.");
            }

            return NoContent();
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }
}