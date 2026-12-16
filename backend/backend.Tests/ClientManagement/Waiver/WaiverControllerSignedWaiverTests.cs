using System.Reflection;
using System.Security.Claims;
using backend.Authorization;
using backend.Controllers.ClientManagement.Waivers;
using backend.DTOs.ClientManagement.Waivers;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;
using backend.Services.AppointmentBooking.Services;
using backend.Services.ClientManagement;
using backend.Services.ClientManagement.Waivers;
using backend.Tests.Services;
using backend.Tests.TestDoubles;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace backend.Tests.Unit;

/// <summary>
/// WaiverController, the client's actions (waivers/required, pending, signed): the
/// signed-in client's waivers. The full HTTP behaviour (401/403/400 validation) is
/// in SignedWaiverApiTests.
/// </summary>
public class WaiverControllerSignedWaiverTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);

    private readonly Client _maria = new()
    {
        ClientId = new ClientId(1),
        FullName = "Maria Garcia",
        PhoneNumber = "514-555-0105",
        AuthUserId = "auth0|maria",
    };

    // Lashes v1 (id 11) and v2 (id 12): v2 is current.
    private readonly Waiver _lashes = InMemoryWaiverRepository.Waiver(1, "Cils", versions: 2);

    private readonly TestClientRepository _clients = new();
    private Service _lashExtensions = null!;
    private readonly InMemoryWaiverRepository _waivers;
    private readonly WaiverController _sut;

    public WaiverControllerSignedWaiverTests()
    {
        var clients = _clients;
        clients.Clients.Add(_maria);

        var services = new TestServiceRepository();
        services.Services.Add(_lashExtensions = new Service
        {
            ServiceId = new ServiceId(1),
            NameFr = "Extensions de cils",
            NameEn = "Eyelash extensions",
            Duration = new ServiceDuration(90),
            Price = new ServicePrice(120m),
            RequiredWaivers = [_lashes],
        });

        _waivers = new InMemoryWaiverRepository(_lashes);
        _sut = new WaiverController(
            TestWaiverServices.Create(_waivers, services, clients, new FixedTimeProvider(Now)),
            new ClientService(clients, new ClientReportQueryService(new TestClientReportRepository())));
        SignInAs("auth0|maria");
    }

    private void SignInAs(string sub) =>
        _sut.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity(
                    [new Claim("sub", sub), new Claim(ClaimTypes.Role, Roles.Client)],
                    "Test")),
            },
        };

    private SignWaiverDTO Request(int version = 2) => new()
    {
        WaiverId = 1,
        TemplateVersion = version,
        Signature = "Maria Garcia",
        Agreed = true,
        Language = "fr",
    };

    private static string? Code(IActionResult? result) =>
        result is ObjectResult { Value: { } value }
            ? value.GetType().GetProperty("code")?.GetValue(value) as string
            : null;

    // The Owner manages waivers; only the client signs their own.
    [Theory]
    [InlineData(nameof(WaiverController.GetRequiredWaivers))]
    [InlineData(nameof(WaiverController.GetPendingWaivers))]
    [InlineData(nameof(WaiverController.GetSignedWaivers))]
    [InlineData(nameof(WaiverController.RecordSignedWaiver))]
    public void OnlyClientsCanUseTheSigningActions(string action)
    {
        var authorize = typeof(WaiverController).GetMethod(action)!.GetCustomAttribute<AuthorizeAttribute>();

        Assert.NotNull(authorize);
        Assert.Equal(Roles.Client, authorize.Roles);
    }

    [Fact]
    public async Task GetRequiredWaivers_ReturnsTheCurrentVersionInBothLanguages_NotYetSigned()
    {
        var result = await _sut.GetRequiredWaivers([1], CancellationToken.None);

        var body = Assert.IsAssignableFrom<IReadOnlyList<RequiredWaiverDTO>>(
            Assert.IsType<OkObjectResult>(result.Result).Value);
        var lashes = Assert.Single(body);
        Assert.Equal(1u, lashes.WaiverId);
        Assert.Equal(2, lashes.VersionNumber);
        Assert.Equal("Cils", lashes.TitleFr);
        Assert.Equal("Cils (EN)", lashes.TitleEn);
        Assert.Equal("Cils v2", lashes.BodyFr);
        Assert.Equal("Cils v2 (EN)", lashes.BodyEn);
        Assert.False(lashes.Signed);
        Assert.Null(lashes.SignedDate);
    }

    [Fact]
    public async Task GetRequiredWaivers_AfterSigning_ShowsWhenItWasSigned()
    {
        await _sut.RecordSignedWaiver(Request(), CancellationToken.None);

        var result = await _sut.GetRequiredWaivers([1], CancellationToken.None);

        var lashes = Assert.Single(Assert.IsAssignableFrom<IReadOnlyList<RequiredWaiverDTO>>(
            Assert.IsType<OkObjectResult>(result.Result).Value));
        Assert.True(lashes.Signed);
        Assert.Equal(Now, lashes.SignedDate);
    }

    [Fact]
    public async Task GetRequiredWaivers_WithoutServices_Returns400ServicesRequired()
    {
        var result = await _sut.GetRequiredWaivers(null, CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal("SERVICES_REQUIRED", Code(result.Result));
    }

    [Fact]
    public async Task GetRequiredWaivers_WithAnUnknownService_Returns400ServiceNotFound()
    {
        var result = await _sut.GetRequiredWaivers([1, 99], CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(result.Result);
        Assert.Equal("SERVICE_NOT_FOUND", Code(result.Result));
    }

    [Fact]
    public async Task RecordSignedWaiver_Returns201WithTheSignedWaiverAndTheTextSigned()
    {
        var result = await _sut.RecordSignedWaiver(Request(), CancellationToken.None);

        var created = Assert.IsType<ObjectResult>(result.Result);
        Assert.Equal(StatusCodes.Status201Created, created.StatusCode);
        var body = Assert.IsType<SignedWaiverDTO>(created.Value);
        Assert.NotEqual(0u, body.SignedWaiverId);
        Assert.Equal(1u, body.WaiverId);
        Assert.Equal(2, body.TemplateVersion);
        Assert.Equal("Cils", body.TitleFr);
        Assert.Equal("Cils v2 (EN)", body.BodyEn);
        Assert.Equal("Maria Garcia", body.Signature);
        Assert.Equal("fr", body.Language);
        Assert.Equal(Now, body.SignedDate);
        Assert.Equal(_maria.ClientId, Assert.Single(_waivers.AddedSignedWaivers).ClientId);
    }

    [Fact]
    public async Task RecordSignedWaiver_Twice_Returns200WithTheFirstSignedWaiver()
    {
        await _sut.RecordSignedWaiver(Request(), CancellationToken.None);

        var again = await _sut.RecordSignedWaiver(Request(), CancellationToken.None);

        var ok = Assert.IsType<OkObjectResult>(again.Result);
        Assert.Equal(Now, Assert.IsType<SignedWaiverDTO>(ok.Value).SignedDate);
        Assert.Single(_waivers.AddedSignedWaivers);
    }

    [Fact]
    public async Task RecordSignedWaiver_AnOlderVersion_Returns409Outdated()
    {
        var result = await _sut.RecordSignedWaiver(Request(version: 1), CancellationToken.None);

        var conflict = Assert.IsType<ConflictObjectResult>(result.Result);
        Assert.Equal("WAIVER_VERSION_OUTDATED", Code(conflict));
    }

    [Fact]
    public async Task RecordSignedWaiver_AnUnknownWaiver_Returns404WaiverNotFound()
    {
        var request = Request();
        request.WaiverId = 99;

        var result = await _sut.RecordSignedWaiver(request, CancellationToken.None);

        var notFound = Assert.IsType<NotFoundObjectResult>(result.Result);
        Assert.Equal("WAIVER_NOT_FOUND", Code(notFound));
    }

    [Fact]
    public async Task GetSignedWaivers_ReturnsWhatTheClientSigned()
    {
        await _sut.RecordSignedWaiver(Request(), CancellationToken.None);

        var result = await _sut.GetSignedWaivers(CancellationToken.None);

        var body = Assert.IsAssignableFrom<IReadOnlyList<SignedWaiverDTO>>(
            Assert.IsType<OkObjectResult>(result.Result).Value);
        var signed = Assert.Single(body);
        Assert.Equal(2, signed.TemplateVersion);
        Assert.Equal("Cils v2", signed.BodyFr);
    }

    // A signed-in user with the Client role but no client profile yet.
    [Fact]
    public async Task EveryAction_WithoutAClientProfile_Returns404ClientProfileNotFound()
    {
        SignInAs("auth0|nobody");

        var required = await _sut.GetRequiredWaivers([1], CancellationToken.None);
        var sign = await _sut.RecordSignedWaiver(Request(), CancellationToken.None);
        var list = await _sut.GetSignedWaivers(CancellationToken.None);
        var pending = await _sut.GetPendingWaivers(CancellationToken.None);

        Assert.Equal(ErrorCodes.ClientProfileNotFound, Code(Assert.IsType<NotFoundObjectResult>(required.Result)));
        Assert.Equal(ErrorCodes.ClientProfileNotFound, Code(Assert.IsType<NotFoundObjectResult>(sign.Result)));
        Assert.Equal(ErrorCodes.ClientProfileNotFound, Code(Assert.IsType<NotFoundObjectResult>(list.Result)));
        Assert.Equal(ErrorCodes.ClientProfileNotFound, Code(Assert.IsType<NotFoundObjectResult>(pending.Result)));
        Assert.Empty(_waivers.AddedSignedWaivers);
    }

    // The owner booked Maria by phone: she signs from her profile before the appointment.
    [Fact]
    public async Task GetPendingWaivers_ReturnsTheWaiversToSignBeforeAnUpcomingAppointment()
    {
        var start = Now.AddDays(3);
        _clients.Appointments.Add(new Appointment
        {
            ClientId = _maria.ClientId,
            AppointmentStartTime = start,
            Duration = 90,
            Status = AppointmentStatus.Booked,
            Services = [_lashExtensions],
        });

        var result = await _sut.GetPendingWaivers(CancellationToken.None);

        var body = Assert.IsAssignableFrom<IReadOnlyList<PendingWaiverDTO>>(
            Assert.IsType<OkObjectResult>(result.Result).Value);
        var pending = Assert.Single(body);
        Assert.Equal(1u, pending.WaiverId);
        Assert.Equal(2, pending.VersionNumber);
        Assert.Equal("Cils v2", pending.BodyFr);
        Assert.Equal(start, pending.NeededBy);
    }

    [Fact]
    public async Task GetPendingWaivers_AfterSigning_IsEmpty()
    {
        _clients.Appointments.Add(new Appointment
        {
            ClientId = _maria.ClientId,
            AppointmentStartTime = Now.AddDays(3),
            Duration = 90,
            Status = AppointmentStatus.Booked,
            Services = [_lashExtensions],
        });
        await _sut.RecordSignedWaiver(Request(), CancellationToken.None);

        var result = await _sut.GetPendingWaivers(CancellationToken.None);

        Assert.Empty(Assert.IsAssignableFrom<IReadOnlyList<PendingWaiverDTO>>(
            Assert.IsType<OkObjectResult>(result.Result).Value));
    }
}
