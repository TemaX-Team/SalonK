namespace backend.Services.Reservations.Artists;

public interface IArtistService
{
    Task<bool> ExistsAsync(
        string authUserId,
        CancellationToken cancellationToken = default);

    Task CreateArtistAsync(
        string authUserId,
        string name,
        string email,
        string? phoneNumber,
        CancellationToken cancellationToken = default);
}