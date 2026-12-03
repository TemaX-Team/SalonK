using backend.Domain;

namespace backend.Tests;

/// <summary>
/// Builds Service aggregates (Figure 5-11) for tests. An id of 0 lets the
/// database generate the identifier.
/// </summary>
internal static class TestServices
{
    public static Service Active(
        string name,
        string description = "Description",
        int durationMinutes = 60,
        decimal price = 50.00m,
        uint id = 0) =>
        new(new ServiceId(id), name, description,
            new ServiceDuration(durationMinutes), new ServicePrice(price),
            active: true);

    public static Service Inactive(
        string name,
        string description = "Description",
        int durationMinutes = 60,
        decimal price = 50.00m,
        uint id = 0) =>
        new(new ServiceId(id), name, description,
            new ServiceDuration(durationMinutes), new ServicePrice(price),
            active: false);
}
