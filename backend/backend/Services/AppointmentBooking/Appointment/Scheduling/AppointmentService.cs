
using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.Models.ArtistResourceRental.Resource;
using backend.Models.AppointmentBooking.Appointments;
using backend.Repositories.AppointmentBooking.Appointment;
using AppointmentModel = backend.Models.AppointmentBooking.Appointments.Appointment;

namespace backend.Services.AppointmentBooking.Appointment.Scheduling;

public class AppointmentService : IAppointmentService
{
    private readonly IAppointmentRepository _scheduleRepository;

    private const string SalonTimeZoneId = "America/Toronto";

    private static readonly TimeZoneInfo SalonTimeZone =
        TimeZoneInfo.FindSystemTimeZoneById(SalonTimeZoneId);

    public AppointmentService(IAppointmentRepository scheduleRepository)
    {
        _scheduleRepository = scheduleRepository;
    }

    public async Task<ScheduleResponseDTO> GetScheduleAsync(
        DateOnly selectedDate,
        string view,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(view))
        {
            throw new ArgumentException(
                "INVALID_SCHEDULE_VIEW",
                nameof(view));
        }

        view = view.Trim().ToLowerInvariant();

        DateOnly startDate;
        DateOnly endDate;

        switch (view)
        {
            case "day":
                startDate = selectedDate;
                endDate = selectedDate;
                break;

            case "week":
                int daysSinceMonday =
                    ((int)selectedDate.DayOfWeek + 6) % 7;

                startDate = selectedDate.AddDays(-daysSinceMonday);
                endDate = startDate.AddDays(6);
                break;

            default:
                throw new ArgumentException(
                    "INVALID_SCHEDULE_VIEW",
                    nameof(view));
        }

        DateTimeOffset startInclusive =
            ToSalonDateTimeOffset(startDate);

        DateTimeOffset endExclusive =
            ToSalonDateTimeOffset(endDate.AddDays(1));

        var appointments =
            await _scheduleRepository.GetAppointmentsAsync(
                startInclusive,
                endExclusive,
                cancellationToken);

        var blockedPeriods =
            await _scheduleRepository.GetBlockedPeriodsAsync(
                startInclusive,
                endExclusive,
                cancellationToken);

        var timeSlots = ScheduleAvailabilityCalculator.Calculate(
            startInclusive,
            endExclusive,
            appointments,
            blockedPeriods);

        return new ScheduleResponseDTO
        {
            StartDate = startDate,
            EndDate = endDate,
            TimeZone = SalonTimeZoneId,

            Appointments = appointments
                .OrderBy(appointment => appointment.StartTime)
                .ToList(),

            TimeSlots = timeSlots
                .OrderBy(slot => slot.StartTime)
                .ToList()
        };
    }

    public async Task<AppointmentDetailsDTO?> GetAppointmentDetailsAsync(
        string appointmentId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(appointmentId))
        {
            throw new ArgumentException(
                "INVALID_APPOINTMENT_ID",
                nameof(appointmentId));
        }

        return await _scheduleRepository.GetAppointmentByIdAsync(
            appointmentId.Trim(),
            cancellationToken);
    }

    public async Task<IReadOnlyList<AppointmentSummaryDTO>> GetActiveAppointmentsAsync(
        DateOnly startDate,
        DateOnly endDate,
        CancellationToken cancellationToken = default)
    {
        var appointments = await _scheduleRepository.GetAppointmentsAsync(
            ToSalonDateTimeOffset(startDate),
            ToSalonDateTimeOffset(endDate.AddDays(1)),
            cancellationToken);

        return appointments
            .Where(appointment =>
                appointment.Status != nameof(AppointmentStatus.Cancelled) &&
                appointment.Status != nameof(AppointmentStatus.NoShow))
            .OrderBy(appointment => appointment.StartTime)
            .ToList();
    }

    private static DateTimeOffset ToSalonDateTimeOffset(DateOnly date)
    {
        DateTime localDateTime = date.ToDateTime(
            TimeOnly.MinValue,
            DateTimeKind.Unspecified);

        TimeSpan offset = SalonTimeZone.GetUtcOffset(localDateTime);

        return new DateTimeOffset(localDateTime, offset);
    }

    public async Task<IReadOnlyList<AppointmentModel>> GetOverlappingResourceAppointmentsAsync(
        DateTimeOffset start,
        DateTimeOffset end,
        CancellationToken cancellationToken = default)
    {
        return await _scheduleRepository
            .GetOverlappingResourceAppointmentsAsync(
                start,
                end,
                cancellationToken);
    }

    public async Task<List<ResourceId>> FindOverlappingResourceIdsAsync(
        List<ResourceId> resourceIds,
        DateTimeOffset start,
        DateTimeOffset end,
        CancellationToken cancellationToken = default)
        {
            return await _scheduleRepository
                .FindOverlappingResourceIdsAsync(
                    resourceIds,
                    start,
                    end,
                    cancellationToken);
        }
}
