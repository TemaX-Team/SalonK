
using backend.DTOs.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;

namespace backend.Services.ArtistResourceRental.Reservation;

public interface IReservationService
{
    Task<IReadOnlyList<ResourceScheduleDTO>> GetResourceScheduleAsync(
        DateTimeOffset start,
        DateTimeOffset end,
        CancellationToken cancellationToken = default);

    Task<ReservationDetailsDTO?> GetReservationDetailsAsync(
        uint reservationId,
        CancellationToken cancellationToken = default);

    Task<ReservationResponseDTO> MakeReservationAsync(
        CreateReservationRequestDTO req, ArtistId artistId, CancellationToken cancellationToken = default);

    Task<ReservationResponseDTO> AddNoteAsync(
        ArtistId artistId, ReservationId reservationId, AddReservationNoteRequestDTO req, CancellationToken cancellationToken = default);
}
