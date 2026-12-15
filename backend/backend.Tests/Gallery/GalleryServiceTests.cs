using backend.Models.Gallery;
using backend.Repositories.Gallery;
using backend.Services.FileStorage;
using backend.Services.Gallery;
using Microsoft.Extensions.Logging.Abstractions;

namespace backend.Tests.Integrations.Gallery;

public class GalleryServiceTests
{
    private readonly FakeGalleryRepository _repository = new();
    private readonly FakeFileStorageService _storage = new();

    private GalleryService CreateService()
    {
        return new GalleryService(
            _repository,
            _storage,
            NullLogger<GalleryService>.Instance);
    }

    private static GalleryImage CreateImage()
    {
        return new GalleryImage
        {
            Id = Guid.NewGuid(),
            PublicId = "salonk/gallery/test",
            Url = "https://example.com/test.png",
            Description = "Larry",
            UploadedBy = "auth0|owner",
            CreatedAt = DateTime.UtcNow
        };
    }

    [Fact]
    public async Task GetAllAsync_ReturnsImages()
    {
        var image = CreateImage();

        _repository.Images.Add(image);

        var result = await CreateService().GetAllAsync();

        var response = Assert.Single(result);

        Assert.Equal(image.Id, response.Id);
        Assert.Equal(image.Url, response.Url);
        Assert.Equal(image.Description, response.Description);
        Assert.Equal(image.CreatedAt, response.CreatedAt);
    }

    [Fact]
    public async Task GetAllAsync_ReturnsEmptyList()
    {
        var result = await CreateService().GetAllAsync();

        Assert.Empty(result);
    }

    [Fact]
    public async Task UploadAsync_UploadsAndPersistsImage()
    {
        using var stream = new MemoryStream([1, 2, 3]);

        var response = await CreateService().UploadAsync(
            stream,
            "larry.png",
            "Larry",
            "auth0|owner");

        var image = Assert.Single(_repository.Images);

        Assert.Equal(response.Id, image.Id);
        Assert.Equal("Larry", image.Description);
        Assert.Equal("auth0|owner", image.UploadedBy);
        Assert.Equal(_storage.Result.PublicId, image.PublicId);
        Assert.Equal(_storage.Result.Url, image.Url);
        Assert.Equal(1, _storage.UploadCount);
        Assert.Empty(_storage.DeletedIds);
        Assert.NotEqual(Guid.Empty, image.Id);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task UploadAsync_NormalizesEmptyDescription(
        string? description)
    {
        using var stream = new MemoryStream([1, 2, 3]);

        var result = await CreateService().UploadAsync(
            stream,
            "larry.png",
            description,
            "auth0|owner");

        Assert.Null(result.Description);
    }

    [Fact]
    public async Task UploadAsync_TrimsDescription()
    {
        using var stream = new MemoryStream([1, 2, 3]);

        var result = await CreateService().UploadAsync(
            stream,
            "larry.png",
            "   Larry   ",
            "auth0|owner");

        Assert.Equal("Larry", result.Description);
    }

    [Fact]
    public async Task UploadAsync_DoesNotPersistWhenUploadFails()
    {
        _storage.FailUpload = true;

        using var stream = new MemoryStream([1, 2, 3]);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => CreateService().UploadAsync(
                stream,
                "larry.png",
                null,
                "auth0|owner"));

        Assert.Empty(_repository.Images);
        Assert.Empty(_storage.DeletedIds);
    }

    [Fact]
    public async Task UploadAsync_CleansUpWhenDatabaseFails()
    {
        _repository.FailAdd = true;

        using var stream = new MemoryStream([1, 2, 3]);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => CreateService().UploadAsync(
                stream,
                "larry.png",
                null,
                "auth0|owner"));

        Assert.Contains(
            _storage.Result.PublicId,
            _storage.DeletedIds);

        Assert.Empty(_repository.Images);
    }

    [Fact]
    public async Task UploadAsync_PreservesOriginalErrorWhenCleanupFails()
    {
        _repository.FailAdd = true;
        _storage.FailDelete = true;

        using var stream = new MemoryStream([1, 2, 3]);

        var exception =
            await Assert.ThrowsAsync<InvalidOperationException>(
                () => CreateService().UploadAsync(
                    stream,
                    "larry.png",
                    null,
                    "auth0|owner"));

        Assert.Equal(
            "Database failure",
            exception.Message);
    }

    [Fact]
    public async Task DeleteAsync_ReturnsFalseWhenImageDoesNotExist()
    {
        var result = await CreateService().DeleteAsync(
            Guid.NewGuid(),
            "auth0|owner",
            true);

        Assert.False(result);
        Assert.Empty(_storage.DeletedIds);
    }

    [Fact]
    public async Task DeleteAsync_OwnerCanDeleteAnImage()
    {
        var image = CreateImage();

        _repository.Images.Add(image);

        var result = await CreateService().DeleteAsync(
            image.Id,
            "auth0|owner",
            true);

        Assert.True(result);
        Assert.Empty(_repository.Images);
        Assert.Contains(
            image.PublicId,
            _storage.DeletedIds);
    }

    [Fact]
    public async Task DeleteAsync_OwnerCanDeleteAnImageUploadedByAnotherUser()
    {
        var image = CreateImage();

        image.UploadedBy = "auth0|previous-owner";

        _repository.Images.Add(image);

        var result = await CreateService().DeleteAsync(
            image.Id,
            "auth0|current-owner",
            true);

        Assert.True(result);
        Assert.Empty(_repository.Images);
        Assert.Contains(
            image.PublicId,
            _storage.DeletedIds);
    }

    [Fact]
    public async Task DeleteAsync_PreservesDatabaseImageWhenStorageFails()
    {
        var image = CreateImage();

        _repository.Images.Add(image);

        _storage.FailDelete = true;

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => CreateService().DeleteAsync(
                image.Id,
                "auth0|owner",
                true));

        Assert.Single(_repository.Images);
    }

    // Repository test double

    private sealed class FakeGalleryRepository
        : IGalleryRepository
    {
        public List<GalleryImage> Images { get; } = [];

        public bool FailAdd { get; set; }

        public Task<List<GalleryImage>> GetAllAsync()
        {
            return Task.FromResult(
                Images.ToList());
        }

        public Task<GalleryImage?> GetByIdAsync(Guid id)
        {
            return Task.FromResult(
                Images.FirstOrDefault(
                    image => image.Id == id));
        }

        public Task<GalleryImage> AddAsync(
            GalleryImage image)
        {
            if (FailAdd)
            {
                throw new InvalidOperationException(
                    "Database failure");
            }

            Images.Add(image);

            return Task.FromResult(image);
        }

        public Task DeleteAsync(GalleryImage image)
        {
            Images.Remove(image);

            return Task.CompletedTask;
        }
    }

    // Cloudinary test double

    private sealed class FakeFileStorageService
        : IFileStorageService
    {
        public FileUploadResult Result { get; } = new(
            "salonk/gallery/test",
            "https://example.com/test.png");

        public List<string> DeletedIds { get; } = [];

        public int UploadCount { get; private set; }

        public bool FailUpload { get; set; }

        public bool FailDelete { get; set; }

        public Task<FileUploadResult> UploadAsync(
            Stream stream,
            string fileName)
        {
            UploadCount++;

            if (FailUpload)
            {
                throw new InvalidOperationException(
                    "Storage failure");
            }

            return Task.FromResult(Result);
        }

        public Task DeleteAsync(string publicId)
        {
            if (FailDelete)
            {
                throw new InvalidOperationException(
                    "Storage deletion failure");
            }

            DeletedIds.Add(publicId);

            return Task.CompletedTask;
        }
    }
}