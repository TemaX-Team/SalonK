using backend.Models.Reservations.Artists;
using backend.Repositories.Reservations.Artists;

namespace backend.Services.Reservations.Artists;

public class ArtistService : IArtistService
{
    private readonly IArtistRepository _artistRepository;

    public ArtistService(IArtistRepository artistRepository)
    {
        _artistRepository = artistRepository;
    }

    public async Task<bool> ExistsAsync(
        string authUserId,
        CancellationToken cancellationToken = default)
    {
        var artist = await _artistRepository
            .GetByAuthUserIdAsync(
                authUserId,
                cancellationToken);

        return artist is not null;
    }

    public async Task CreateArtistAsync(
        string authUserId,
        string name,
        string email,
        string? phoneNumber,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            throw new ArgumentException("Email is required.");
        }

        var artist = new Artist
        {
            AuthUserId = authUserId,
            Name = name.Trim(),
            Email = email.Trim(),
            PhoneNumber = phoneNumber?.Trim() ?? string.Empty,
            IsAuthorized = false
        };

        await _artistRepository.CreateAsync(
            artist,
            cancellationToken);
    }
}