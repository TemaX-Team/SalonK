namespace backend.Services.FileStorage;

public interface IFileStorageService
{
    Task<FileUploadResult> UploadAsync(
        Stream stream,
        string fileName
    );

    Task DeleteAsync(string publicId);
}