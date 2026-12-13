using ArtistModel = backend.Models.ArtistResourceRental.Artist.Artist;
using backend.Models.ArtistResourceRental.Artist;
using backend.Repositories.ArtistResourceRental.Artist;
using backend.DTOs.ArtistResourceRental.Artist;

namespace backend.Services.ArtistResourceRental.Artist;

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

        var artist = new ArtistModel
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

    public async Task<ArtistModel?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default)
    {
        return await _artistRepository.GetByAuthUserIdAsync(
            authUserId,
            cancellationToken);
    }

    public async Task<ArtistModel?> GetByIdAsync(
        ArtistId artistId,
        CancellationToken cancellationToken = default)
    {
        return await _artistRepository.GetByIdAsync(
            artistId,
            cancellationToken);
    }

    public async Task<IReadOnlyList<ArtistSelectionDTO>> GetAuthorizedArtistsAsync(
        CancellationToken cancellationToken = default)
    {
        var artists = await _artistRepository
            .GetAuthorizedArtistsAsync(cancellationToken);

        return artists.Select(artist => new ArtistSelectionDTO
        {
            ArtistId = artist.ArtistId.Value,
            Name = artist.Name
        }).ToList();
    }
}