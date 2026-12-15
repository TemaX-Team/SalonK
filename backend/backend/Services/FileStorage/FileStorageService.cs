using CloudinaryDotNet;
using CloudinaryDotNet.Actions;

namespace backend.Services.FileStorage;

public class FileStorageService : IFileStorageService
{
    private readonly Cloudinary _cloudinary;

    public FileStorageService(Cloudinary cloudinary)
    {
        _cloudinary = cloudinary;
    }

    public async Task<FileUploadResult> UploadAsync(
        Stream stream,
        string fileName)
    {
        var uploadParams = new ImageUploadParams
        {
            File = new FileDescription(fileName, stream),
            PublicId = $"salonk/gallery/{Guid.NewGuid()}"
        };

        var result = await _cloudinary.UploadAsync(uploadParams);

        if (result.Error != null)
        {
            throw new InvalidOperationException(
                result.Error.Message);
        }

        return new FileUploadResult(
            result.PublicId,
            result.SecureUrl.ToString()
        );
    }

    public async Task DeleteAsync(string publicId)
    {
        var deleteParams = new DeletionParams(publicId)
        {
            Invalidate = true
        };

        var result = await _cloudinary.DestroyAsync(deleteParams);

        if (result.Error != null ||
            (result.Result != "ok" && result.Result != "not found"))
        {
            throw new InvalidOperationException(
                result.Error?.Message ?? "Image deletion failed.");
        }
    }
}