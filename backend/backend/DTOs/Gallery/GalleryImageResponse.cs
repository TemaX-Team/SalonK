namespace backend.DTOs.Gallery;

public record GalleryImageResponse(
    uint Id,
    string Url,
    string? Description,
    DateTime CreatedAt
);