namespace backend.Models.Gallery;

public class GalleryImage
{
    public uint Id { get; set; }

    public string PublicId { get; set; } = string.Empty;

    public string Url { get; set; } = string.Empty;

    public string? Description { get; set; }

    public string UploadedBy { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}