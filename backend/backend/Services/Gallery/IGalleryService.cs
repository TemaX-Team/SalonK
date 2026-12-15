using backend.DTOs.Gallery;

namespace backend.Services.Gallery;

public interface IGalleryService
{
    Task<List<GalleryImageResponse>> GetAllAsync();

    Task<GalleryImageResponse> UploadAsync(
        Stream stream,
        string fileName,
        string? description,
        string authUserId);

    Task<bool> DeleteAsync(
        uint id,
        string authUserId,
        bool isOwner);
}