using System.Reflection;
using backend.Controllers.AppointmentBooking.Services;
using backend.DTOs.AppointmentBooking.Services;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Resource;
using backend.Models.ClientManagement;
using backend.Services.AppointmentBooking.Services;
using backend.Tests.Services;
using backend.Tests.TestDoubles;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Tests.Unit;

/// <summary>
/// OWN-SLK-75 Edit and deactivate a service: ServiceController's Owner actions,
/// without a database. The full HTTP behaviour (401/403/404) is in EditServiceApiTests.
/// </summary>
public class EditServiceControllerTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 15, 12, 0, 0, TimeSpan.Zero);

    private readonly TestServiceRepository _repository = new();

    private ServiceController Sut(InMemoryWaiverRepository? waivers = null) =>
        new(new ServiceService(_repository, waivers ?? new InMemoryWaiverRepository(), new FixedTimeProvider(Now)));

    private static CreateServiceDTO Edit(params uint[] waiverIds) => new()
    {
        NameFr = "Cils volume",
        NameEn = "Volume lashes",
        Duration = 90,
        Price = 110m,
        ResourcesNeeded = [ResourceType.Bed],
        WaiverIds = waiverIds.ToList(),
    };

    [Fact]
    public async Task GetOwnerServices_ListsDeactivatedServicesWithTheirState()
    {
        _repository.Services.AddRange([TestServices.Active("Maquillage", id: 1), TestServices.Inactive("Ancien", id: 2)]);

        var result = await Sut().GetOwnerServices(CancellationToken.None);

        var body = Assert.IsAssignableFrom<IReadOnlyList<ServiceResponseDTO>>(Assert.IsType<OkObjectResult>(result.Result).Value);
        Assert.Equal([(1u, true), (2u, false)], body.Select(s => (s.ServiceId, s.Active)));
    }

    [Fact]
    public async Task UpdateService_Returns200WithTheNewInformation()
    {
        _repository.Services.Add(TestServices.Active("Cils", id: 4));

        var result = await Sut().UpdateService(4, Edit(), CancellationToken.None);

        var body = Assert.IsType<ServiceResponseDTO>(Assert.IsType<OkObjectResult>(result.Result).Value);
        Assert.Equal(4u, body.ServiceId);
        Assert.Equal("Volume lashes", body.NameEn);
        Assert.Equal(90, body.Duration);
        Assert.Equal(110m, body.Price);
        Assert.Equal([ResourceType.Bed], body.ResourcesNeeded);
        Assert.True(body.Active);
    }

    [Fact]
    public async Task UpdateService_UnknownService_Returns404()
    {
        var result = await Sut().UpdateService(99, Edit(), CancellationToken.None);

        Assert.IsType<NotFoundResult>(result.Result);
    }

    [Fact]
    public async Task UpdateService_WithUnknownWaiver_Returns400ForWaiverIds()
    {
        _repository.Services.Add(TestServices.Active("Cils", id: 4));

        var result = await Sut().UpdateService(4, Edit(42), CancellationToken.None);

        var problem = Assert.IsType<ValidationProblemDetails>(Assert.IsType<BadRequestObjectResult>(result.Result).Value);
        Assert.Contains(nameof(CreateServiceDTO.WaiverIds), problem.Errors.Keys);
    }

    [Fact]
    public async Task Deactivate_Returns204AndReactivate_Returns204()
    {
        _repository.Services.Add(TestServices.Active("Cils", id: 4));
        var sut = Sut();

        Assert.IsType<NoContentResult>(await sut.DeactivateService(4, CancellationToken.None));
        Assert.False(_repository.Services[0].Active);

        Assert.IsType<NoContentResult>(await sut.ReactivateService(4, CancellationToken.None));
        Assert.True(_repository.Services[0].Active);
    }

    [Fact]
    public async Task DeactivateOrReactivate_UnknownService_Returns404()
    {
        var sut = Sut();

        Assert.IsType<NotFoundResult>(await sut.DeactivateService(99, CancellationToken.None));
        Assert.IsType<NotFoundResult>(await sut.ReactivateService(99, CancellationToken.None));
    }

    [Fact]
    public async Task GetActiveAppointments_ListsWhenAndForWhomWithEveryService()
    {
        var lashes = TestServices.Active("Cils", "Lashes", id: 4, durationMinutes: 60);
        var brows = TestServices.Active("Sourcils", "Brows", id: 5, durationMinutes: 30);
        _repository.Services.AddRange([lashes, brows]);
        var start = Now.AddDays(2);
        _repository.Appointments.Add(new Appointment
        {
            AppointmentId = new AppointmentId(31),
            Client = new Client { ClientId = new ClientId(1), FullName = "Maria Garcia" },
            AppointmentStartTime = start,
            Duration = 90,
            Status = AppointmentStatus.Booked,
            Services = [lashes, brows],
        });

        var result = await Sut().GetActiveAppointments(4, CancellationToken.None);

        var body = Assert.IsAssignableFrom<IReadOnlyList<ServiceAppointmentDTO>>(Assert.IsType<OkObjectResult>(result.Result).Value);
        var appointment = Assert.Single(body);
        Assert.Equal(31u, appointment.AppointmentId);
        Assert.Equal(start, appointment.StartTime);
        Assert.Equal(start.AddMinutes(90), appointment.EndTime);
        Assert.Equal("Maria Garcia", appointment.ClientName);
        Assert.Equal(
            [new ServiceNameDTO(4, "Cils", "Lashes"), new ServiceNameDTO(5, "Sourcils", "Brows")],
            appointment.Services);
    }

    [Fact]
    public async Task GetActiveAppointments_NoneActive_ReturnsAnEmptyList()
    {
        _repository.Services.Add(TestServices.Active("Cils", id: 4));

        var result = await Sut().GetActiveAppointments(4, CancellationToken.None);

        Assert.Empty(Assert.IsAssignableFrom<IReadOnlyList<ServiceAppointmentDTO>>(Assert.IsType<OkObjectResult>(result.Result).Value));
    }

    [Fact]
    public async Task GetActiveAppointments_UnknownService_Returns404()
    {
        var result = await Sut().GetActiveAppointments(99, CancellationToken.None);

        Assert.IsType<NotFoundResult>(result.Result);
    }

    [Theory]
    [InlineData(nameof(ServiceController.GetOwnerServices))]
    [InlineData(nameof(ServiceController.UpdateService))]
    [InlineData(nameof(ServiceController.DeactivateService))]
    [InlineData(nameof(ServiceController.ReactivateService))]
    [InlineData(nameof(ServiceController.GetActiveAppointments))]
    public void OwnerActions_AreForTheOwnerOnly(string actionName)
    {
        var action = typeof(ServiceController).GetMethod(actionName)!;

        Assert.Equal(Roles.Owner, action.GetCustomAttribute<AuthorizeAttribute>()?.Roles);
        Assert.Null(action.GetCustomAttribute<AllowAnonymousAttribute>());
    }
}
