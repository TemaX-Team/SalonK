using backend.Models.Artists;
using backend.Repositories.Artists;

namespace backend.Services.Artists;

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
            .GetByAuthUserIdAsync(authUserId, cancellationToken);

        return artist is not null;
    }

    public async Task CreateArtistAsync(
        string authUserId,
        string name,
        string phoneNumber,
        CancellationToken cancellationToken = default)
    {
        var artist = new Artist
        {
            AuthUserId = authUserId,
            Name = name.Trim(),
            PhoneNumber = phoneNumber.Trim(),
            IsAuthorized = false
        };

        await _artistRepository.CreateAsync(
            artist,
            cancellationToken);
    }
}