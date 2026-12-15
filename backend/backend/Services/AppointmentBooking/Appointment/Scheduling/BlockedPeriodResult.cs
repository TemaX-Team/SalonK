using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.Models.AppointmentBooking.Scheduling;

namespace backend.Services.AppointmentBooking.Appointment.Scheduling;

/// <summary>
/// SLK-34: the outcome of blocking a period. On success BlockedPeriod is the
/// stored period; otherwise ErrorCode says why nothing was stored. Overlapping
/// appointments are given in both cases.
/// </summary>
public sealed record BlockedPeriodResult(
    BlockedPeriod? BlockedPeriod,
    IReadOnlyList<AppointmentSummaryDTO> OverlappingAppointments,
    string? ErrorCode)
{
    public bool Succeeded => ErrorCode is null;

    public static BlockedPeriodResult Created(
        BlockedPeriod period,
        IReadOnlyList<AppointmentSummaryDTO> overlappingAppointments) =>
        new(period, overlappingAppointments, null);

    public static BlockedPeriodResult Failed(
        string errorCode,
        IReadOnlyList<AppointmentSummaryDTO>? overlappingAppointments = null) =>
        new(null, overlappingAppointments ?? [], errorCode);
}
