namespace backend.Services.FileStorage;

public record FileUploadResult(
    string PublicId,
    string Url
);