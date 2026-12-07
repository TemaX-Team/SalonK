
using backend.Data;
using backend.Models.Appointments;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace backend.Tests.Integration;

public class AppointmentQueryTranslationTests
{
    [Fact]
    public async Task AppointmentOverlapQuery_TranslatesToPostgreSQL()
    {
        var connectionString = Environment.GetEnvironmentVariable(
            "SALONK_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException(
                "SALONK_TEST_CONNECTION_STRING is missing.");

        var options = new DbContextOptionsBuilder<SalonKDbContext>()
            .UseNpgsql(connectionString)
            .Options;

        await using var context = new SalonKDbContext(options);

        var start = new DateTimeOffset(
            2026, 12, 8, 10, 0, 0, TimeSpan.Zero);

        var end = new DateTimeOffset(
            2026, 12, 8, 12, 0, 0, TimeSpan.Zero);

        var query = context.Appointments
            .AsNoTracking()
            .Include(a => a.Resources)
            .Where(a =>
                a.Status != AppointmentStatus.Cancelled &&
                a.Status != AppointmentStatus.NoShow &&
                a.AppointmentStartTime < end &&
                a.AppointmentStartTime.AddMinutes((double)a.Duration)
                    > start);

        // Verify that EF Core can generate SQL.
        var sql = query.ToQueryString();
        Assert.False(string.IsNullOrWhiteSpace(sql));

        // Actually execute the query against PostgreSQL.
        var appointments = await query.ToListAsync();

        Assert.NotNull(appointments);
    }
}
