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
        CreateReservationRequestDTO req,
        ArtistId artistId,
        CancellationToken cancellationToken = default);

    Task<ReservationResponseDTO> AddNoteAsync(
        ArtistId artistId,
        ReservationId reservationId,
        AddReservationNoteRequestDTO req,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// The chairs/beds and when each is in use between start and end (UTC):
    /// active artist reservations and booked appointments (SLK-27 booking).
    /// </summary>
    Task<ResourceOccupancy> GetResourceOccupancyAsync(
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default);
}