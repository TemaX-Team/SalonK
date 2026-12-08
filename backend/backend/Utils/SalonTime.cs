namespace backend.Utils;

/// <summary>Helpers for the salon's time zone (Montréal).</summary>
public static class SalonTime
{
    public const string TimeZoneId = "America/Toronto";

    public static readonly TimeZoneInfo TimeZone =
        TimeZoneInfo.FindSystemTimeZoneById(TimeZoneId);

    /// <summary>The same instant, expressed in salon time (e.g. 14:00Z → 09:00-05:00).</summary>
    public static DateTimeOffset ToSalonTime(DateTimeOffset value) =>
        TimeZoneInfo.ConvertTime(value, TimeZone);

    /// <summary>Midnight at the start of the given salon date.</summary>
    public static DateTimeOffset StartOfDay(DateOnly date)
    {
        var local = date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
        return new DateTimeOffset(local, TimeZone.GetUtcOffset(local));
    }

    /// <summary>
    /// The dates shown for a schedule view: the day itself, or Monday to Sunday
    /// of its week.
    /// </summary>
    /// <exception cref="ArgumentException">INVALID_SCHEDULE_VIEW</exception>
    public static (DateOnly Start, DateOnly End) GetDateRange(DateOnly selectedDate, string? view)
    {
        switch (view?.Trim().ToLowerInvariant())
        {
            case "day":
                return (selectedDate, selectedDate);

            case "week":
                int daysSinceMonday = ((int)selectedDate.DayOfWeek + 6) % 7;
                var monday = selectedDate.AddDays(-daysSinceMonday);
                return (monday, monday.AddDays(6));

            default:
                throw new ArgumentException("INVALID_SCHEDULE_VIEW", nameof(view));
        }
    }
}
