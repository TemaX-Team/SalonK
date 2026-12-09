
using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.Services.AppointmentBooking.Appointment.Scheduling;
using Xunit;

namespace backend.Tests.Services;

public class ScheduleAvailabilityCalculatorTests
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

    private static AppointmentSummaryDTO Appointment(
        DateTimeOffset start,
        DateTimeOffset end,
        string status)
    {
        return new AppointmentSummaryDTO
        {
            StartTime = start,
            EndTime = end,
            Status = status
        };
    }

    [Fact]
    public void Calculate_OpenSlot_IsAvailable()
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(1, 9),
            At(1, 10),
            new List<AppointmentSummaryDTO>());

        Assert.Equal(4, slots.Count);

        Assert.All(slots, slot =>
        {
            Assert.True(slot.IsAvailable);
            Assert.Null(slot.UnavailabilityReason);
        });
    }

    [Fact]
    public void Calculate_PaidAppointment_BlocksSlots()
    {
        var appointments = new List<AppointmentSummaryDTO>
        {
            Appointment(
                At(1, 9),
                At(1, 9, 30),
                "Paid")
        };

        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(1, 9),
            At(1, 10),
            appointments);

        Assert.False(slots[0].IsAvailable);
        Assert.False(slots[1].IsAvailable);

        Assert.Equal(
            "BOOKED",
            slots[0].UnavailabilityReason);

        Assert.True(slots[2].IsAvailable);
        Assert.True(slots[3].IsAvailable);
    }

    [Fact]
    public void Calculate_CancelledAppointment_ReleasesSlots()
    {
        var appointments = new List<AppointmentSummaryDTO>
        {
            Appointment(
                At(1, 9),
                At(1, 10),
                "Cancelled")
        };

        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(1, 9),
            At(1, 10),
            appointments);

        Assert.All(slots,
            slot => Assert.True(slot.IsAvailable));
    }

    [Fact]
    public void Calculate_BookedAppointment_BlocksSlots()
    {
        var appointments = new List<AppointmentSummaryDTO>
        {
            Appointment(
                At(1, 10),
                At(1, 11),
                "Booked")
        };

        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(1, 10),
            At(1, 11),
            appointments);

        Assert.All(slots, slot =>
        {
            Assert.False(slot.IsAvailable);
            Assert.Equal(
                "BOOKED",
                slot.UnavailabilityReason);
        });
    }

    [Theory]
    [InlineData(6)]
    [InlineData(7)]
    public void Calculate_ClosedDay_IsUnavailable(int day)
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(day, 10),
            At(day, 11),
            new List<AppointmentSummaryDTO>());

        Assert.All(slots, slot =>
        {
            Assert.False(slot.IsAvailable);
            Assert.Equal(
                "CLOSED",
                slot.UnavailabilityReason);
        });
    }

    [Fact]
    public void Calculate_BeforeOpening_IsUnavailable()
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(1, 8),
            At(1, 9),
            new List<AppointmentSummaryDTO>());

        Assert.All(slots, slot =>
        {
            Assert.False(slot.IsAvailable);
            Assert.Equal(
                "CLOSED",
                slot.UnavailabilityReason);
        });
    }

    [Fact]
    public void Calculate_AfterClosing_IsUnavailable()
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(1, 18),
            At(1, 19),
            new List<AppointmentSummaryDTO>());

        Assert.All(slots,
            slot => Assert.False(slot.IsAvailable));
    }

    [Fact]
    public void Calculate_Saturday_ClosesAtThree()
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(5, 14, 45),
            At(5, 15, 15),
            new List<AppointmentSummaryDTO>());

        Assert.True(slots[0].IsAvailable);
        Assert.False(slots[1].IsAvailable);

        Assert.Equal(
            "CLOSED",
            slots[1].UnavailabilityReason);
    }

    [Fact]
    public void Calculate_PartialOverlap_BlocksSlot()
    {
        var appointments = new List<AppointmentSummaryDTO>
        {
            Appointment(
                At(1, 9, 10),
                At(1, 9, 20),
                "Paid")
        };

        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(1, 9),
            At(1, 9, 30),
            appointments);

        Assert.All(slots,
            slot => Assert.False(slot.IsAvailable));
    }

    [Fact]
    public void Calculate_AppointmentEndsAtSlotStart_IsAvailable()
    {
        var appointments = new List<AppointmentSummaryDTO>
        {
            Appointment(
                At(1, 9),
                At(1, 10),
                "Paid")
        };

        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(1, 10),
            At(1, 10, 15),
            appointments);

        Assert.True(Assert.Single(slots).IsAvailable);
    }

    [Fact]
    public void Calculate_EmptyRange_ReturnsNoSlots()
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(1, 9),
            At(1, 9),
            new List<AppointmentSummaryDTO>());

        Assert.Empty(slots);
    }

    [Fact]
    public void Calculate_PartialFinalSlot_RespectsEndBoundary()
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(1, 9),
            At(1, 9, 20),
            new List<AppointmentSummaryDTO>());

        Assert.Equal(2, slots.Count);
        Assert.Equal(At(1, 9, 20), slots[1].EndTime);
    }

    [Fact]
    public void Calculate_SlotCrossingMidnight_IsUnavailable()
    {
        var slots = ScheduleAvailabilityCalculator.Calculate(
            At(1, 23, 45),
            At(2, 0),
            new List<AppointmentSummaryDTO>());

        var slot = Assert.Single(slots);

        Assert.False(slot.IsAvailable);
        Assert.Equal("CLOSED", slot.UnavailabilityReason);
    }

    [Fact]
    public void Calculate_SummerDate_UsesTorontoOffset()
    {
        var start = new DateTimeOffset(
            2026, 7, 7, 13, 0, 0, TimeSpan.Zero);

        var slots = ScheduleAvailabilityCalculator.Calculate(
            start,
            start.AddMinutes(15),
            new List<AppointmentSummaryDTO>());

        var slot = Assert.Single(slots);

        Assert.Equal(TimeSpan.FromHours(-4), slot.StartTime.Offset);
        Assert.Equal(9, slot.StartTime.Hour);
        Assert.True(slot.IsAvailable);
    }
}
