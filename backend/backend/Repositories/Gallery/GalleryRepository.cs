using backend.Data;
using backend.Models.Gallery;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.Gallery;

public class GalleryRepository : IGalleryRepository
{
    private readonly SalonKDbContext _context;

    public GalleryRepository(SalonKDbContext context)
    {   
        _context = context;
    }

    public async Task<List<GalleryImage>> GetAllAsync()
    {
        return await _context.GalleryImages
            .AsNoTracking()
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync();
    }

    public async Task<GalleryImage?> GetByIdAsync(uint id)
    {
        return await _context.GalleryImages
            .FirstOrDefaultAsync(x => x.Id == id);
    }

    public async Task<GalleryImage> AddAsync(GalleryImage image)
    {
        _context.GalleryImages.Add(image);
        await _context.SaveChangesAsync();

        return image;
    }

    public async Task DeleteAsync(GalleryImage image)
    {
        _context.GalleryImages.Remove(image);
        await _context.SaveChangesAsync();
    }
}