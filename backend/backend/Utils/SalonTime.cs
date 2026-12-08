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
}
