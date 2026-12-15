using System.Security.Claims;
using backend.Controllers;
using backend.DTOs.Gallery;
using backend.Services.Gallery;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace backend.Tests.Gallery;

public class GalleryControllerTests
{
    private readonly FakeGalleryService _service = new();

    private GalleryController CreateController(
        string? userId = "auth0|owner",
        string role = "Owner")
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.Role, role)
        };

        if (userId is not null)
        {
            claims.Add(
                new Claim(
                    ClaimTypes.NameIdentifier,
                    userId));

            claims.Add(
                new Claim("sub", userId));
        }

        return new GalleryController(_service)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(
                        new ClaimsIdentity(
                            claims,
                            "Test"))
                }
            }
        };
    }

    private static IFormFile CreateFile(
        string contentType = "image/png",
        int size = 10)
    {
        return new FormFile(
            new MemoryStream(new byte[size]),
            0,
            size,
            "file",
            "larry.png")
        {
            Headers = new HeaderDictionary(),
            ContentType = contentType
        };
    }

    [Fact]
    public async Task GetAll_ReturnsOk()
    {
        var result = await CreateController().GetAll();

        var response =
            Assert.IsType<OkObjectResult>(result);

        Assert.IsType<List<GalleryImageResponse>>(
            response.Value);
    }

    [Fact]
    public async Task Upload_ReturnsCreated()
    {
        var result = await CreateController().Upload(
            CreateFile(),
            "Larry");

        var response =
            Assert.IsAssignableFrom<ObjectResult>(
                result);

        Assert.Equal(201, response.StatusCode);
        Assert.True(_service.UploadCalled);
        Assert.Equal("Larry", _service.LastDescription);
        Assert.Equal(
            "auth0|owner",
            _service.LastAuthUserId);
    }

    [Fact]
    public async Task Upload_ReturnsUnauthorizedWithoutIdentity()
    {
        var result = await CreateController(null).Upload(
            CreateFile(),
            null);

        Assert.IsAssignableFrom<UnauthorizedResult>(
            result is UnauthorizedObjectResult
                ? new UnauthorizedResult()
                : result);

        Assert.False(_service.UploadCalled);
    }

    [Fact]
    public async Task Upload_RejectsMissingFile()
    {
        var result = await CreateController().Upload(
            null!,
            null);

        Assert.IsType<BadRequestObjectResult>(
            result);

        Assert.False(_service.UploadCalled);
    }

    [Fact]
    public async Task Upload_RejectsEmptyFile()
    {
        var result = await CreateController().Upload(
            CreateFile(size: 0),
            null);

        Assert.IsType<BadRequestObjectResult>(
            result);

        Assert.False(_service.UploadCalled);
    }

    [Fact]
    public async Task Upload_RejectsOversizedFile()
    {
        var result = await CreateController().Upload(
            CreateFile(
                size: 5 * 1024 * 1024 + 1),
            null);

        Assert.IsType<BadRequestObjectResult>(
            result);

        Assert.False(_service.UploadCalled);
    }

    [Theory]
    [InlineData("text/plain")]
    [InlineData("application/pdf")]
    [InlineData("image/gif")]
    public async Task Upload_RejectsInvalidContentType(
        string contentType)
    {
        var result = await CreateController().Upload(
            CreateFile(contentType),
            null);

        Assert.IsType<BadRequestObjectResult>(
            result);

        Assert.False(_service.UploadCalled);
    }

    [Theory]
    [InlineData("image/png")]
    [InlineData("image/jpeg")]
    [InlineData("image/webp")]
    public async Task Upload_AcceptsSupportedContentTypes(
        string contentType)
    {
        var result = await CreateController().Upload(
            CreateFile(contentType),
            null);

        var response =
            Assert.IsAssignableFrom<ObjectResult>(
                result);

        Assert.Equal(201, response.StatusCode);
        Assert.True(_service.UploadCalled);
    }

    [Fact]
    public async Task Upload_AcceptsNullDescription()
    {
        var result = await CreateController().Upload(
            CreateFile(),
            null);

        var response =
            Assert.IsAssignableFrom<ObjectResult>(
                result);

        Assert.Equal(201, response.StatusCode);
        Assert.Null(_service.LastDescription);
    }

    [Fact]
    public async Task Upload_RejectsLongDescription()
    {
        var result = await CreateController().Upload(
            CreateFile(),
            new string('a', 501));

        Assert.IsType<BadRequestObjectResult>(
            result);

        Assert.False(_service.UploadCalled);
    }

    [Fact]
    public async Task Delete_ReturnsNoContent()
    {
        var id = Guid.NewGuid();

        var result = await CreateController().Delete(id);

        Assert.IsType<NoContentResult>(result);
        Assert.True(_service.DeleteCalled);
        Assert.True(_service.LastIsOwner);
        Assert.Equal(id, _service.LastDeletedId);
    }

    [Fact]
    public async Task Delete_ReturnsUnauthorizedWithoutIdentity()
    {
        var result = await CreateController(null).Delete(
            Guid.NewGuid());

        Assert.True(
            result is UnauthorizedResult ||
            result is UnauthorizedObjectResult);

        Assert.False(_service.DeleteCalled);
    }

    [Fact]
    public async Task Delete_ReturnsNotFound()
    {
        _service.DeleteResult = false;

        var result = await CreateController().Delete(
            Guid.NewGuid());

        Assert.True(
            result is NotFoundResult ||
            result is NotFoundObjectResult);
    }

    // Gallery service test double

    private sealed class FakeGalleryService
        : IGalleryService
    {
        public bool UploadCalled { get; private set; }

        public bool DeleteCalled { get; private set; }

        public bool DeleteResult { get; set; } = true;

        public bool LastIsOwner { get; private set; }

        public Guid LastDeletedId { get; private set; }

        public string? LastDescription { get; private set; }

        public string? LastAuthUserId { get; private set; }

        public Task<List<GalleryImageResponse>> GetAllAsync()
        {
            return Task.FromResult(
                new List<GalleryImageResponse>());
        }

        public Task<GalleryImageResponse> UploadAsync(
            Stream stream,
            string fileName,
            string? description,
            string authUserId)
        {
            UploadCalled = true;

            LastDescription = description;

            LastAuthUserId = authUserId;

            return Task.FromResult(
                new GalleryImageResponse(
                    Guid.NewGuid(),
                    "https://example.com/larry.png",
                    description,
                    DateTime.UtcNow));
        }

        public Task<bool> DeleteAsync(
            Guid id,
            string authUserId,
            bool isOwner)
        {
            DeleteCalled = true;

            LastDeletedId = id;

            LastIsOwner = isOwner;

            LastAuthUserId = authUserId;

            return Task.FromResult(
                DeleteResult);
        }
    }
}