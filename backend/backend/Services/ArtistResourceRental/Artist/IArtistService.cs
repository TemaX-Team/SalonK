using ArtistModel = backend.Models.ArtistResourceRental.Artist.Artist;
using backend.Models.ArtistResourceRental.Artist;
using backend.DTOs.ArtistResourceRental.Artist;

namespace backend.Services.ArtistResourceRental.Artist;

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

    Task<ArtistModel?> GetByAuthUserIdAsync(
        string authUserId,
        CancellationToken cancellationToken = default);

    Task<ArtistModel?> GetByIdAsync(
        ArtistId artistId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ArtistSelectionDTO>> GetAuthorizedArtistsAsync(
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<OwnerArtistSummaryDTO>> SearchArtistsAsync(
        string? searchTerm,
        CancellationToken cancellationToken = default);

    Task<OwnerArtistProfileDTO?> GetOwnerArtistProfileAsync(
        string artistId,
        CancellationToken cancellationToken = default);

    Task<OwnerArtistProfileDTO?> UpdateArtistProfileAsync(
        string artistId,
        UpdateArtistProfileDTO request,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// SLK-64: approves or removes the approval of an artist. Null when the
    /// artist does not exist.
    /// </summary>
    Task<OwnerArtistProfileDTO?> SetArtistAuthorizationAsync(
        string artistId,
        bool isAuthorized,
        CancellationToken cancellationToken = default);
}