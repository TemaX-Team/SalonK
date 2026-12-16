using System.ComponentModel.DataAnnotations;
using ArtistModel = backend.Models.ArtistResourceRental.Artist.Artist;
using backend.DTOs.ArtistResourceRental.Artist;
using backend.Mappers.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Artist;
using backend.Repositories.ArtistResourceRental.Artist;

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
    public async Task<IReadOnlyList<OwnerArtistSummaryDTO>>
        SearchArtistsAsync(
            string? searchTerm,
            CancellationToken cancellationToken = default)
    {
        var artists = await _artistRepository.SearchArtistsAsync(
            searchTerm,
            cancellationToken);

        return artists
            .Select(ArtistMapper.ToOwnerSummary)
            .ToList();
    }

    public async Task<OwnerArtistProfileDTO?>
        GetOwnerArtistProfileAsync(
            string artistId,
            CancellationToken cancellationToken = default)
    {
        if (!TryParseArtistId(artistId, out var id))
        {
            return null;
        }

        var artist = await _artistRepository.GetByIdAsync(
            id,
            cancellationToken);

        return artist is null
            ? null
            : ArtistMapper.ToOwnerProfile(artist);
    }

    public async Task<OwnerArtistProfileDTO?>
        UpdateArtistProfileAsync(
            string artistId,
            UpdateArtistProfileDTO request,
            CancellationToken cancellationToken = default)
    {
        Validator.ValidateObject(
            request,
            new ValidationContext(request),
            validateAllProperties: true);

        if (!TryParseArtistId(artistId, out var id))
        {
            return null;
        }

        var artist = await _artistRepository.GetTrackedByIdAsync(
            id,
            cancellationToken);

        if (artist is null)
        {
            return null;
        }

        artist.Name = request.Name.Trim();
        artist.Email = request.Email.Trim();
        artist.PhoneNumber =
            request.PhoneNumber?.Trim() ?? string.Empty;

        artist.Notes = string.IsNullOrWhiteSpace(request.Notes)
            ? null
            : request.Notes.Trim();

        await _artistRepository.SaveChangesAsync(
            cancellationToken);

        return ArtistMapper.ToOwnerProfile(artist);
    }

    public async Task<OwnerArtistProfileDTO?>
        SetArtistAuthorizationAsync(
            string artistId,
            bool isAuthorized,
            CancellationToken cancellationToken = default)
    {
        if (!TryParseArtistId(artistId, out var id))
        {
            return null;
        }

        var artist = await _artistRepository.GetTrackedByIdAsync(
            id,
            cancellationToken);

        if (artist is null)
        {
            return null;
        }

        // Reservations are not touched: removing the approval only stops the
        // artist from using the app until they are approved again.
        artist.IsAuthorized = isAuthorized;

        await _artistRepository.SaveChangesAsync(
            cancellationToken);

        return ArtistMapper.ToOwnerProfile(artist);
    }

    private static bool TryParseArtistId(
        string artistId,
        out ArtistId id)
    {
        if (uint.TryParse(artistId, out var value) && value > 0)
        {
            id = new ArtistId(value);
            return true;
        }

        id = default;
        return false;
    }
}