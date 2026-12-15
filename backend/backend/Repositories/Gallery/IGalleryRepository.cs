using backend.Models.Gallery;

namespace backend.Repositories.Gallery;

public interface IGalleryRepository
{
    Task<List<GalleryImage>> GetAllAsync();

    Task<GalleryImage?> GetByIdAsync(Guid id);

    Task<GalleryImage> AddAsync(GalleryImage image);

    Task DeleteAsync(GalleryImage image);
}