using backend.Data;
using backend.DTOs.Schedule;
using backend.Models.Appointments;
using backend.Models.Schedule;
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
                a.AppointmentStartTime < endUtc &&
                a.AppointmentStartTime.AddMinutes(
                    (double)a.Duration) > startUtc)
            .OrderBy(a => a.AppointmentStartTime)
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
        if (!uint.TryParse(appointmentId, out uint value) ||
            value == 0)
        {
            return null;
        }

        var id = new AppointmentId(value);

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

        var summary = MapToSummary(appointment);

        return new AppointmentDetailsDTO
        {
            AppointmentId = summary.AppointmentId,

            ClientName = summary.ClientName,

            ClientEmail = summary.ClientEmail,

            ClientPhoneNumber =
                appointment.Client.PhoneNumber,

            ServiceNames = summary.ServiceNames,

            ServiceNamesFr = summary.ServiceNamesFr,

            ServiceNamesEn = summary.ServiceNamesEn,

            StartTime = summary.StartTime,

            EndTime = summary.EndTime,

            Status = summary.Status,

            DurationMinutes = (int)appointment.Duration,

            TotalPrice = appointment.TotalPrice,

            Notes = appointment.Notes
        };
    }

    public async Task<IReadOnlyList<BlockedPeriod>>
        GetBlockedPeriodsAsync(
            DateTimeOffset startInclusive,
            DateTimeOffset endExclusive,
            CancellationToken cancellationToken = default)
    {
        if (endExclusive <= startInclusive)
        {
            return Array.Empty<BlockedPeriod>();
        }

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

        return blockedPeriods;
    }

    private static AppointmentSummaryDTO MapToSummary(
        Appointment appointment)
    {
        return new AppointmentSummaryDTO
        {
            AppointmentId =
                appointment.AppointmentId.Value.ToString(),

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
                appointment.AppointmentStartTime,
                SalonTimeZone),

            EndTime = TimeZoneInfo.ConvertTime(
                appointment.AppointmentEndTime,
                SalonTimeZone),

            Status = appointment.Status.ToString()
        };
    }
}
