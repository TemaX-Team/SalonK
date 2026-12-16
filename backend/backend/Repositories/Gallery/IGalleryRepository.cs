using backend.Models.Gallery;

namespace backend.Repositories.Gallery;

public interface IGalleryRepository
{
    Task<List<GalleryImage>> GetAllAsync();

    Task<GalleryImage?> GetByIdAsync(uint id);

    Task<GalleryImage> AddAsync(GalleryImage image);

    Task DeleteAsync(GalleryImage image);
}