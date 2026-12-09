
using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.Models.AppointmentBooking.Scheduling;
using backend.Services.AppointmentBooking.Appointment.Scheduling;
using Xunit;

namespace backend.Tests.Services;

public class BlockedPeriodAvailabilityTests
{
    private static DateTimeOffset At(
        int day,
        int hour,
        int minute = 0)
    {
        return new DateTimeOffset(
            2026, 12, day,
            hour, minute, 0,
            TimeSpan.FromHours(-5));
    }

    private static BlockedPeriod Block(int startDay, int endDay)
    {
        return new BlockedPeriod
        {
            StartDate = new DateOnly(2026, 12, startDay),
            EndDate = new DateOnly(2026, 12, endDay),
            Reason = "Owner day off"
        };
    }

    [Fact]
    public void Calculate_BlockedDay_IsUnavailable()
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(3, 9),
            At(3, 10),
            Array.Empty<AppointmentSummaryDTO>(),
            new[] { Block(3, 3) });

        Assert.Equal(4, slots.Count);

        Assert.All(slots, slot =>
        {
            Assert.False(slot.IsAvailable);
            Assert.Equal("BLOCKED", slot.UnavailabilityReason);
        });
    }

    [Theory]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(4)]
    public void Calculate_BlockedDateRange_IncludesAllDates(
        int day)
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(day, 10),
            At(day, 11),
            Array.Empty<AppointmentSummaryDTO>(),
            new[] { Block(2, 4) });

        Assert.All(slots, slot =>
        {
            Assert.False(slot.IsAvailable);
            Assert.Equal("BLOCKED", slot.UnavailabilityReason);
        });
    }

    [Theory]
    [InlineData(1)]
    [InlineData(5)]
    public void Calculate_OutsideBlockedRange_IsAvailable(
        int day)
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(day, 10),
            At(day, 11),
            Array.Empty<AppointmentSummaryDTO>(),
            new[] { Block(2, 4) });

        Assert.All(slots, slot =>
        {
            Assert.True(slot.IsAvailable);
            Assert.Null(slot.UnavailabilityReason);
        });
    }

    [Fact]
    public void Calculate_CancelledAppointmentOnBlockedDay_RemainsUnavailable()
    {
        var appointments = new[]
        {
            new AppointmentSummaryDTO
            {
                StartTime = At(3, 9),
                EndTime = At(3, 10),
                Status = "Cancelled"
            }
        };

        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(3, 9),
            At(3, 10),
            appointments,
            new[] { Block(3, 3) });

        Assert.All(slots, slot =>
        {
            Assert.False(slot.IsAvailable);
            Assert.Equal("BLOCKED", slot.UnavailabilityReason);
        });
    }

    [Fact]
    public void Calculate_PaidAppointmentOnBlockedDay_PrioritizesBlocked()
    {
        var appointments = new[]
        {
            new AppointmentSummaryDTO
            {
                StartTime = At(3, 9),
                EndTime = At(3, 10),
                Status = "Paid"
            }
        };

        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(3, 9),
            At(3, 10),
            appointments,
            new[] { Block(3, 3) });

        Assert.All(slots, slot =>
        {
            Assert.False(slot.IsAvailable);
            Assert.Equal("BLOCKED", slot.UnavailabilityReason);
        });
    }

    [Fact]
    public void Calculate_BlockedClosedDay_PrioritizesBlocked()
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(6, 10),
            At(6, 11),
            Array.Empty<AppointmentSummaryDTO>(),
            new[] { Block(6, 6) });

        Assert.All(slots, slot =>
        {
            Assert.False(slot.IsAvailable);
            Assert.Equal("BLOCKED", slot.UnavailabilityReason);
        });
    }

    [Fact]
    public void Calculate_MultipleBlockedPeriods_BlocksMatchingDate()
    {
        var periods = new[]
        {
            Block(1, 1),
            Block(3, 4)
        };

        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(4, 10),
            At(4, 11),
            Array.Empty<AppointmentSummaryDTO>(),
            periods);

        Assert.All(slots, slot =>
        {
            Assert.False(slot.IsAvailable);
            Assert.Equal("BLOCKED", slot.UnavailabilityReason);
        });
    }

    [Fact]
    public void Calculate_EmptyBlockedPeriods_IsAvailable()
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(3, 10),
            At(3, 11),
            Array.Empty<AppointmentSummaryDTO>(),
            Array.Empty<BlockedPeriod>());

        Assert.All(slots, slot =>
        {
            Assert.True(slot.IsAvailable);
            Assert.Null(slot.UnavailabilityReason);
        });
    }

    [Fact]
    public void Calculate_BlockedDate_UsesTorontoLocalDate()
    {
        var start = new DateTimeOffset(
            2026, 12, 4, 2, 0, 0, TimeSpan.Zero);

        var slots = ScheduleAvailabilityCalculator.Calculate(
            start,
            start.AddMinutes(15),
            Array.Empty<AppointmentSummaryDTO>(),
            new[] { Block(3, 3) });

        var slot = Assert.Single(slots);

        Assert.Equal(3, slot.StartTime.Day);
        Assert.False(slot.IsAvailable);
        Assert.Equal("BLOCKED", slot.UnavailabilityReason);
    }
}
