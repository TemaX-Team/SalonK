using System.Reflection;
using backend.Controllers.AppointmentBooking.Scheduling;
using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.DTOs.AppointmentBooking.Scheduling;
using backend.Services.AppointmentBooking.Appointment.Scheduling;
using backend.Tests.TestDoubles;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Tests.Unit;

/// <summary>
/// SLK-34: BlockedPeriodController's status codes and access rule, without a
/// database. The full HTTP behaviour is in BlockedPeriodsApiTests.
/// </summary>
public class BlockedPeriodControllerTests
{
    private static readonly DateOnly Future = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(30);

    private readonly TestAppointmentRepository _appointments = new();
    private readonly BlockedPeriodController _sut;

    public BlockedPeriodControllerTests()
    {
        var service = new BlockedPeriodService(
            new TestBlockedPeriodRepository(_appointments.BlockedPeriods),
            new AppointmentService(_appointments));
        _sut = new BlockedPeriodController(service);
    }

    [Fact]
    public void IsForTheOwnerOnly()
    {
        var authorize = typeof(BlockedPeriodController).GetCustomAttribute<AuthorizeAttribute>();

        Assert.NotNull(authorize);
        Assert.Equal(Roles.Owner, authorize.Roles);
    }

    [Fact]
    public async Task Create_Returns201WithThePeriod()
    {
        var result = await _sut.CreateBlockedPeriod(
            new CreateBlockedPeriodDTO { StartDate = Future, EndDate = Future.AddDays(2) },
            CancellationToken.None);

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        var body = Assert.IsType<CreatedBlockedPeriodDTO>(created.Value);
        Assert.Equal(Future, body.StartDate);
        Assert.Equal(Future.AddDays(2), body.EndDate);
        Assert.NotEqual(0u, body.BlockedPeriodId);
    }

    [Fact]
    public async Task Create_PastDate_Returns400()
    {
        var result = await _sut.CreateBlockedPeriod(
            new CreateBlockedPeriodDTO { StartDate = new DateOnly(2020, 1, 1) },
            CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(result.Result);
    }

    [Fact]
    public async Task Create_OverlappingAppointmentNotConfirmed_Returns409()
    {
        var start = new DateTimeOffset(Future.ToDateTime(new TimeOnly(15, 0)), TimeSpan.Zero);
        _appointments.Appointments.Add(new AppointmentDetailsDTO
        {
            AppointmentId = "7",
            StartTime = start,
            EndTime = start.AddHours(1),
            Status = "Booked",
        });

        var result = await _sut.CreateBlockedPeriod(
            new CreateBlockedPeriodDTO { StartDate = Future },
            CancellationToken.None);

        Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.Empty(_appointments.BlockedPeriods);
    }

    [Fact]
    public async Task Remove_Returns204ThenNotFound()
    {
        var created = await _sut.CreateBlockedPeriod(
            new CreateBlockedPeriodDTO { StartDate = Future },
            CancellationToken.None);
        var id = ((CreatedBlockedPeriodDTO)((CreatedAtActionResult)created.Result!).Value!).BlockedPeriodId;

        Assert.IsType<NoContentResult>(await _sut.RemoveBlockedPeriod(id, CancellationToken.None));
        Assert.IsType<NotFoundObjectResult>(await _sut.RemoveBlockedPeriod(id, CancellationToken.None));
    }
}
