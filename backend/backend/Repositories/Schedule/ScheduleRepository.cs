
using backend.Data;
using backend.DTOs.Schedule;
using backend.Models.Appointments;
using backend.Services.Schedule;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.Schedule;

public class ScheduleRepository : IScheduleRepository
{
    private readonly SalonKDbContext _context;

    private static readonly TimeZoneInfo SalonTimeZone =
        TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

    public ScheduleRepository(SalonKDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<AppointmentSummaryDTO>>
        GetAppointmentsAsync(
            DateTimeOffset startInclusive,
            DateTimeOffset endExclusive,
            CancellationToken cancellationToken = default)
    {
        var startUtc = startInclusive.ToUniversalTime();
        var endUtc = endExclusive.ToUniversalTime();

        var appointments = await _context.Appointments
            .AsNoTracking()
            .Include(a => a.Client)
            .Include(a => a.Services)
            .Where(a =>
                a.StartTime < endUtc &&
                a.EndTime > startUtc)
            .OrderBy(a => a.StartTime)
            .ToListAsync(cancellationToken);

        return appointments
            .Select(MapToSummary)
            .ToList();
    }

    public async Task<AppointmentDetailsDTO?>
        GetAppointmentByIdAsync(
            string appointmentId,
            CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(appointmentId, out Guid id))
        {
            return null;
        }

        var appointment = await _context.Appointments
            .AsNoTracking()
            .Include(a => a.Client)
            .Include(a => a.Services)
            .FirstOrDefaultAsync(
                a => a.AppointmentId == id,
                cancellationToken);

        if (appointment is null)
        {
            return null;
        }

        return new AppointmentDetailsDTO
        {
            AppointmentId = appointment.AppointmentId.ToString(),

            ClientName = appointment.Client.FullName,

            ClientEmail = appointment.Client.Email
                ?? string.Empty,

            ClientPhoneNumber =
                appointment.Client.PhoneNumber,

            ServiceNames = appointment.Services
                .Select(s => s.NameFr)
                .ToList(),

            ServiceNamesFr = appointment.Services
                .Select(s => s.NameFr)
                .ToList(),

            ServiceNamesEn = appointment.Services
                .Select(s => s.NameEn)
                .ToList(),

            StartTime = TimeZoneInfo.ConvertTime(
                appointment.StartTime,
                SalonTimeZone),

            EndTime = TimeZoneInfo.ConvertTime(
                appointment.EndTime,
                SalonTimeZone),

            Status = appointment.Status.ToString(),

            DurationMinutes = (int)(
                appointment.EndTime -
                appointment.StartTime).TotalMinutes,

            TotalPrice = appointment.TotalPrice,

            Notes = appointment.Notes
        };
    }

    public async Task<IReadOnlyList<ScheduleTimeSlotDTO>>
        GetTimeSlotsAsync(
            DateTimeOffset startInclusive,
            DateTimeOffset endExclusive,
            CancellationToken cancellationToken = default)
    {
        if (endExclusive <= startInclusive)
        {
            return Array.Empty<ScheduleTimeSlotDTO>();
        }

        var appointments = await GetAppointmentsAsync(
            startInclusive,
            endExclusive,
            cancellationToken);

        var localStart = TimeZoneInfo.ConvertTime(
            startInclusive,
            SalonTimeZone);

        var localEnd = TimeZoneInfo.ConvertTime(
            endExclusive.AddTicks(-1),
            SalonTimeZone);

        var startDate = DateOnly.FromDateTime(
            localStart.DateTime);

        var endDate = DateOnly.FromDateTime(
            localEnd.DateTime);

        var blockedPeriods = await _context.BlockedPeriods
            .AsNoTracking()
            .Where(b =>
                b.StartDate <= endDate &&
                b.EndDate >= startDate)
            .ToListAsync(cancellationToken);

        return ScheduleAvailabilityCalculator.Calculate(
            startInclusive,
            endExclusive,
            appointments,
            blockedPeriods);
    }

    private static AppointmentSummaryDTO MapToSummary(
        Appointment appointment)
    {
        return new AppointmentSummaryDTO
        {
            AppointmentId =
                appointment.AppointmentId.ToString(),

            ClientName = appointment.Client.FullName,

            ClientEmail = appointment.Client.Email
                ?? string.Empty,

            ServiceNames = appointment.Services
                .Select(s => s.NameFr)
                .ToList(),

            ServiceNamesFr = appointment.Services
                .Select(s => s.NameFr)
                .ToList(),

            ServiceNamesEn = appointment.Services
                .Select(s => s.NameEn)
                .ToList(),

            StartTime = TimeZoneInfo.ConvertTime(
                appointment.StartTime,
                SalonTimeZone),

            EndTime = TimeZoneInfo.ConvertTime(
                appointment.EndTime,
                SalonTimeZone),

            Status = appointment.Status.ToString()
        };
    }
}
