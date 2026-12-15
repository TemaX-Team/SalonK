using backend.DTOs.Gallery;
using backend.Models.Gallery;
using backend.Repositories.Gallery;
using backend.Services.FileStorage;

namespace backend.Services.Gallery;

public class GalleryService : IGalleryService
{
    private readonly IGalleryRepository _galleryRepository;
    private readonly IFileStorageService _fileStorageService;
    private readonly ILogger<GalleryService> _logger;

    public GalleryService(
        IGalleryRepository galleryRepository,
        IFileStorageService fileStorageService,
        ILogger<GalleryService> logger)
    {
        _galleryRepository = galleryRepository;
        _fileStorageService = fileStorageService;
        _logger = logger;
    }

    public async Task<List<GalleryImageResponse>> GetAllAsync()
    {
        var images = await _galleryRepository.GetAllAsync();

        return images.Select(ToResponse).ToList();
    }

    public async Task<GalleryImageResponse> UploadAsync(
        Stream stream,
        string fileName,
        string? description,
        string authUserId)
    {
        var uploadResult = await _fileStorageService.UploadAsync(
            stream,
            fileName);

        var image = new GalleryImage
        {
            Id = Guid.NewGuid(),
            PublicId = uploadResult.PublicId,
            Url = uploadResult.Url,
            Description = string.IsNullOrWhiteSpace(description)
                ? null
                : description.Trim(),
            UploadedBy = authUserId,
            CreatedAt = DateTime.UtcNow
        };

        try
        {
            var savedImage = await _galleryRepository.AddAsync(image);

            return ToResponse(savedImage);
        }
        catch
        {
            try
            {
                await _fileStorageService.DeleteAsync(
                    uploadResult.PublicId);
            }
            catch (Exception cleanupException)
            {
                _logger.LogError(
                    cleanupException,
                    "Failed to clean up gallery image {PublicId}",
                    uploadResult.PublicId);
            }

            throw;
        }
    }

    public async Task<bool> DeleteAsync(
        Guid id,
        string authUserId,
        bool isOwner)
    {
        var image = await _galleryRepository.GetByIdAsync(id);

        if (image == null)
        {
            return false;
        }

        if (!isOwner && image.UploadedBy != authUserId)
        {
            throw new UnauthorizedAccessException(
                "You cannot delete another artist's image.");
        }

        await _fileStorageService.DeleteAsync(image.PublicId);

        await _galleryRepository.DeleteAsync(image);

        return true;
    }

    private static GalleryImageResponse ToResponse(
        GalleryImage image)
    {
        return new GalleryImageResponse(
            image.Id,
            image.Url,
            image.Description,
            image.CreatedAt);
    }
}