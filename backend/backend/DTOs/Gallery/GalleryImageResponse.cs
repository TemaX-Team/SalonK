namespace backend.DTOs.Gallery;

public record GalleryImageResponse(
    Guid Id,
    string Url,
    string? Description,
    DateTime CreatedAt
);