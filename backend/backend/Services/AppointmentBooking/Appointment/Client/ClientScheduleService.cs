using System.Security.Claims;
using backend.Authorization;
using backend.DTOs.ClientManagement;
using backend.DTOs.AppointmentBooking.Appointment.Client;
using backend.Models.AppointmentBooking.Appointments;
using backend.Repositories.ClientManagement;
using backend.Repositories.AppointmentBooking.Appointment;
using backend.Services.ClientManagement;
using backend.Services.AppointmentBooking.Appointment.Scheduling;
using backend.Mappers;
using backend.Utils;

namespace backend.Services.AppointmentBooking.Appointment.Client;

public class ClientScheduleService : IClientScheduleService
{
    private readonly IClientRepository _clientRepository;
    private readonly IAppointmentRepository _scheduleRepository;
    private readonly IClientService _clientService;

    public ClientScheduleService(
        IClientRepository clientRepository,
        IAppointmentRepository scheduleRepository,
        IClientService clientService)
    {
        _clientRepository = clientRepository;
        _scheduleRepository = scheduleRepository;
        _clientService = clientService;
    }

    public async Task<ClientScheduleResponseDTO?> GetScheduleAsync(
        ClaimsPrincipal user,
        DateOnly selectedDate,
        string view,
        string? clientId = null,
        CancellationToken cancellationToken = default)
    {
        var (startDate, endDate) = SalonTime.GetDateRange(selectedDate, view);

        var client = await _clientService.FindClientToBookForAsync(user, clientId, cancellationToken);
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

        // Same opening hours, blocked days and bookings as the Owner's schedule.
        var slots = ScheduleAvailabilityCalculator.Calculate(
            startInclusive, endExclusive, allAppointments, blockedPeriods);

        return new ClientScheduleResponseDTO
        {
            StartDate = startDate,
            EndDate = endDate,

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
                .ToList()
        };
    }
}
