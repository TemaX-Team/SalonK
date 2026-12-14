using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.Models.AppointmentBooking.Scheduling;
using backend.Repositories.AppointmentBooking.Appointment;
using backend.Models.ArtistResourceRental.Resource;

namespace backend.Tests.TestDoubles;

public class TestAppointmentRepository : IAppointmentRepository
{
    public List<AppointmentDetailsDTO> Appointments { get; } = new();

    public List<BlockedPeriod> BlockedPeriods { get; } = new();

    public Task<IReadOnlyList<AppointmentSummaryDTO>> GetAppointmentsAsync(
        DateTimeOffset startInclusive,
        DateTimeOffset endExclusive,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        IReadOnlyList<AppointmentSummaryDTO> result = Appointments
            .Where(appointment =>
                appointment.StartTime < endExclusive &&
                appointment.EndTime > startInclusive)
            .Cast<AppointmentSummaryDTO>()
            .ToList();

        return Task.FromResult(result);
    }

    public Task<AppointmentDetailsDTO?> GetAppointmentByIdAsync(
        string appointmentId,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var appointment = Appointments.FirstOrDefault(
            appointment => appointment.AppointmentId == appointmentId);

        return Task.FromResult(appointment);
    }

    public Task<List<ResourceId>> FindOverlappingResourceIdsAsync(
        List<ResourceId> resourceIds,
        DateTimeOffset start,
        DateTimeOffset end,
        CancellationToken cancellationToken = default)
        {
            return Task.FromResult(new List<ResourceId>());
        }

    public Task<IReadOnlyList<BlockedPeriod>> GetBlockedPeriodsAsync(
        DateTimeOffset startInclusive,
        DateTimeOffset endExclusive,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (endExclusive <= startInclusive)
        {
            return Task.FromResult<IReadOnlyList<BlockedPeriod>>(
                Array.Empty<BlockedPeriod>());
        }

        var zone = TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

        var startDate = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTime(startInclusive, zone).DateTime);

        var endDate = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTime(endExclusive.AddTicks(-1), zone).DateTime);

        IReadOnlyList<BlockedPeriod> result = BlockedPeriods
            .Where(period =>
                period.StartDate <= endDate &&
                period.EndDate >= startDate)
            .ToList();

        return Task.FromResult(result);
    }


    public Task<IReadOnlyList<global::backend.Models.AppointmentBooking.Appointments.Appointment>>
        GetOverlappingResourceAppointmentsAsync(
            DateTimeOffset start,
            DateTimeOffset end,
            CancellationToken cancellationToken = default)
    {
        IReadOnlyList<global::backend.Models.AppointmentBooking.Appointments.Appointment> result =
            ResourceAppointments
                .Where(a =>
                    a.AppointmentStartTime < new DateTimeOffset(end) &&
                    a.AppointmentEndTime > new DateTimeOffset(start))
                .ToList();

        return Task.FromResult(result);
    }

    /// <summary>Appointments holding chairs/beds (empty unless a test adds some).</summary>
    public List<global::backend.Models.AppointmentBooking.Appointments.Appointment> ResourceAppointments { get; } = new();

    /// <summary>Appointments saved through AddAsync (SLK-27 booking).</summary>
    public List<global::backend.Models.AppointmentBooking.Appointments.Appointment> Added { get; } = new();

    /// <summary>When set, TryAddAsync acts as if another booking took the time first.</summary>
    public bool SimulateTakenMeanwhile { get; set; }

    public Task<bool> TryAddAsync(
        global::backend.Models.AppointmentBooking.Appointments.Appointment appointment,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (SimulateTakenMeanwhile)
        {
            return Task.FromResult(false);
        }

        appointment.AppointmentId =
            new global::backend.Models.AppointmentBooking.Appointments.AppointmentId(
                (uint)(Added.Count + 100));
        Added.Add(appointment);

        return Task.FromResult(true);
    }

}
