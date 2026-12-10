
using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.Models.AppointmentBooking.Scheduling;

namespace backend.Services.AppointmentBooking.Appointment.Scheduling;

public static class ScheduleAvailabilityCalculator
{
    private static readonly TimeZoneInfo SalonTimeZone =
        TimeZoneInfo.FindSystemTimeZoneById("America/Toronto");

    private const int SlotDurationMinutes = 15;

    public static IReadOnlyList<ScheduleTimeSlotDTO> Calculate(
        DateTimeOffset startInclusive,
        DateTimeOffset endExclusive,
        IReadOnlyList<AppointmentSummaryDTO> appointments,
        IReadOnlyList<BlockedPeriod>? blockedPeriods = null)
    {
        blockedPeriods ??= Array.Empty<BlockedPeriod>();

        var slots = new List<ScheduleTimeSlotDTO>();

        var current = startInclusive.ToUniversalTime();
        var end = endExclusive.ToUniversalTime();

        while (current < end)
        {
            var next = current.AddMinutes(SlotDurationMinutes);

            if (next > end)
            {
                next = end;
            }

            var localStart = TimeZoneInfo.ConvertTime(
                current, SalonTimeZone);

            var localEnd = TimeZoneInfo.ConvertTime(
                next, SalonTimeZone);

            var localDate = DateOnly.FromDateTime(
                localStart.DateTime);

            var isOpen = IsWithinOpeningHours(
                localStart, localEnd);

            var isBlocked = blockedPeriods.Any(b =>
                b.StartDate <= localDate &&
                b.EndDate >= localDate);

            var isBooked = appointments.Any(a =>
                !string.Equals(
                    a.Status,
                    "Cancelled",
                    StringComparison.OrdinalIgnoreCase) &&
                a.StartTime < next &&
                a.EndTime > current);

            var isAvailable =
                isOpen && !isBlocked && !isBooked;

            string? reason = null;

            if (isBlocked)
            {
                reason = "BLOCKED";
            }
            else if (!isOpen)
            {
                reason = "CLOSED";
            }
            else if (isBooked)
            {
                reason = "BOOKED";
            }

            slots.Add(new ScheduleTimeSlotDTO
            {
                StartTime = localStart,
                EndTime = localEnd,
                IsAvailable = isAvailable,
                UnavailabilityReason = reason
            });

            current = next;
        }

        return slots;
    }

    private static bool IsWithinOpeningHours(
        DateTimeOffset start,
        DateTimeOffset end)
    {
        if (start.DayOfWeek is
            DayOfWeek.Monday or DayOfWeek.Sunday)
        {
            return false;
        }

        if (start.Date != end.Date)
        {
            return false;
        }

        var openingTime = TimeSpan.FromHours(9);

        var closingTime =
            start.DayOfWeek == DayOfWeek.Saturday
                ? TimeSpan.FromHours(15)
                : TimeSpan.FromHours(18);

        return start.TimeOfDay >= openingTime &&
               end.TimeOfDay <= closingTime;
    }
}
