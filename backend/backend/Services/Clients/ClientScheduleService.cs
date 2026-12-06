using System.Security.Claims;
using backend.Authorization;
using backend.DTOs.Clients;
using backend.Models.Appointments;
using backend.Repositories.Clients;
using backend.Repositories.Reservations;
using backend.Repositories.Schedule;
using backend.Services.Schedule;
using backend.Mappers;
using backend.Utils;

namespace backend.Services.Clients;

public class ClientScheduleService : IClientScheduleService
{
    private readonly IClientRepository _clientRepository;
    private readonly IScheduleRepository _scheduleRepository;
    private readonly IReservationRepository _reservationRepository;

    public ClientScheduleService(
        IClientRepository clientRepository,
        IScheduleRepository scheduleRepository,
        IReservationRepository reservationRepository)
    {
        _clientRepository = clientRepository;
        _scheduleRepository = scheduleRepository;
        _reservationRepository = reservationRepository;
    }

    public async Task<ClientScheduleResponseDTO?> GetScheduleAsync(
        ClaimsPrincipal user,
        DateOnly selectedDate,
        string view,
        CancellationToken cancellationToken = default)
    {
        var (startDate, endDate) = SalonTime.GetDateRange(selectedDate, view);

        var authUserId = user.GetAuthUserId();
        if (string.IsNullOrWhiteSpace(authUserId))
        {
            return null;
        }

        var client = await _clientRepository.GetByAuthUserIdAsync(authUserId, cancellationToken);
        if (client is null)
        {
            return null;
        }

        var startInclusive = SalonTime.StartOfDay(startDate);
        var endExclusive = SalonTime.StartOfDay(endDate.AddDays(1));

        var allAppointments = await _scheduleRepository.GetAppointmentsAsync(
            startInclusive, endExclusive, cancellationToken);

        var blockedPeriods = await _scheduleRepository.GetBlockedPeriodsAsync(
            startInclusive, endExclusive, cancellationToken);

        var myAppointments = (await _clientRepository
                .GetAppointmentsForClientAsync(client.ClientId, cancellationToken))
            .Where(a =>
                a.Status != AppointmentStatus.Cancelled &&
                a.AppointmentStartTime < endExclusive &&
                a.AppointmentEndTime > startInclusive)
            .ToList();

        var reservations = await _reservationRepository.GetReservationsAsync(
            startInclusive, endExclusive, cancellationToken);

        // Same opening hours, blocked days and bookings as the Owner's schedule.
        var slots = ScheduleAvailabilityCalculator.Calculate(
            startInclusive, endExclusive, allAppointments, blockedPeriods);

        return new ClientScheduleResponseDTO
        {
            StartDate = startDate,
            EndDate = endDate,
            TimeZone = SalonTime.TimeZoneId,

            TimeSlots = slots
                .OrderBy(s => s.StartTime)
                .Select(slot =>
                {
                    var mine = myAppointments.FirstOrDefault(a =>
                        a.AppointmentStartTime < slot.EndTime &&
                        a.AppointmentEndTime > slot.StartTime);

                    return new ClientTimeSlotDTO
                    {
                        StartTime = slot.StartTime,
                        EndTime = slot.EndTime,
                        Status = mine is not null
                            ? ClientSlotStatus.Mine
                            : slot.IsAvailable
                                ? ClientSlotStatus.Available
                                : slot.UnavailabilityReason == "CLOSED"
                                    ? ClientSlotStatus.Closed
                                    : ClientSlotStatus.Unavailable,
                        AppointmentId = mine?.AppointmentId.Value.ToString()
                    };
                })
                .ToList(),

            MyAppointments = myAppointments
                .OrderBy(a => a.AppointmentStartTime)
                .Select(ClientMapper.ToAppointmentDTO)
                .ToList(),

            ArtistReservations = reservations
                .Select(ReservationMapper.ToArtistReservationDTO)
                .ToList()
        };
    }
}
