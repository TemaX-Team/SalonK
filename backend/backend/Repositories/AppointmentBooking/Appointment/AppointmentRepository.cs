using backend.Data;
using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Scheduling;
using backend.Models.ArtistResourceRental.Resource;
using backend.Models.AppointmentBooking.Appointments;
using Microsoft.EntityFrameworkCore;

namespace backend.Repositories.AppointmentBooking.Appointment;

public class AppointmentRepository : IAppointmentRepository
{
    private readonly SalonKDbContext _context;

    private static readonly TimeZoneInfo SalonTimeZone =
        TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

    public AppointmentRepository(SalonKDbContext context)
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
    Models.AppointmentBooking.Appointments.Appointment appointment)
    {
        return new AppointmentSummaryDTO
        {
            AppointmentId =
                appointment.AppointmentId.Value.ToString(),

            ClientName = appointment.Client.FullName,

            ClientEmail = appointment.Client.Email
                ?? string.Empty,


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


    public async Task<IReadOnlyList<global::backend.Models.AppointmentBooking.Appointments.Appointment>>
        GetOverlappingResourceAppointmentsAsync(
            DateTime start,
            DateTime end,
            CancellationToken cancellationToken = default)
    {
        var startUtc = new DateTimeOffset(start);
        var endUtc = new DateTimeOffset(end);

        return await _context.Appointments
            .AsNoTracking()
            .Include(a => a.Resources)
            .Where(a =>
                a.Status != global::backend.Models.AppointmentBooking.Appointments.AppointmentStatus.Cancelled &&
                a.Status != global::backend.Models.AppointmentBooking.Appointments.AppointmentStatus.NoShow &&
                a.AppointmentStartTime < endUtc &&
                a.AppointmentStartTime.AddMinutes((double)a.Duration) > startUtc)
            .ToListAsync(cancellationToken);
    }

    public async Task<List<ResourceId>> FindOverlappingResourceIdsAsync(
        List<ResourceId> resourceIds,
        DateTime start,
        DateTime end,
        CancellationToken cancellationToken = default)
        {
            var startUtc = new DateTimeOffset(start);
            var endUtc = new DateTimeOffset(end);

            return await _context.Appointments
                .AsNoTracking()
                .Where(a =>
                    a.Status != AppointmentStatus.Cancelled &&
                    a.Status != AppointmentStatus.NoShow &&
                    a.AppointmentStartTime < endUtc &&
                    a.AppointmentStartTime.AddMinutes((double)a.Duration) > startUtc)
                .SelectMany(a => a.Resources)
                .Where(r => resourceIds.Contains(r.resourceId))
                .Select(r => r.resourceId)
                .Distinct()
                .ToListAsync(cancellationToken);
        }
}
