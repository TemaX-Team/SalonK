using System.Reflection;
using backend.Controllers.AppointmentBooking.Services;
using backend.DTOs.AppointmentBooking.Services;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.AppointmentBooking.Services;
using backend.Services.AppointmentBooking.Services;
using backend.Tests.TestDoubles;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Tests.Unit;

/// <summary>
/// Add Service: ServiceController's POST action and its access rules, without a
/// database. The full HTTP behaviour (401/403/400) is in CreateServiceApiTests.
/// </summary>
public class ServiceControllerTests
{
    [Fact]
    public async Task CreateService_Returns201PointingAtTheNewService()
    {
        var sut = new ServiceController(new ServiceService(new RecordingServiceRepository(), new InMemoryWaiverRepository()));

        var result = await sut.CreateService(new CreateServiceDTO
        {
            NameFr = "Pose de cils",
            NameEn = "Lash extensions",
            Duration = 90,
            Price = 120.50m,
            ResourcesNeeded = [ResourceType.Bed],
        }, CancellationToken.None);

        var created = Assert.IsType<CreatedAtActionResult>(result.Result);
        Assert.Equal(nameof(ServiceController.GetServiceDetails), created.ActionName);
        Assert.Equal(7u, created.RouteValues?["serviceId"]);
        var body = Assert.IsType<ServiceResponseDTO>(created.Value);
        Assert.Equal(7u, body.ServiceId);
        Assert.Equal("Lash extensions", body.NameEn);
        Assert.Equal(90, body.Duration);
        Assert.Equal(120.50m, body.Price);
    }

    [Fact]
    public async Task CreateService_ReturnsTheWaiversTheServiceRequires()
    {
        var sut = new ServiceController(new ServiceService(
            new RecordingServiceRepository(),
            new InMemoryWaiverRepository(InMemoryWaiverRepository.Waiver(3, "Cils", versions: 2))));

        var result = await sut.CreateService(new CreateServiceDTO
        {
            NameFr = "Pose de cils",
            NameEn = "Lash extensions",
            Duration = 90,
            Price = 120m,
            WaiverIds = [3],
        }, CancellationToken.None);

        var body = Assert.IsType<ServiceResponseDTO>(Assert.IsType<CreatedAtActionResult>(result.Result).Value);
        var waiver = Assert.Single(body.Waivers);
        Assert.Equal(3u, waiver.WaiverId);
        Assert.Equal("Cils", waiver.TitleFr);
        Assert.Equal("Cils (EN)", waiver.TitleEn);
    }

    [Fact]
    public async Task CreateService_WithUnknownWaiver_Returns400ForWaiverIds()
    {
        var sut = new ServiceController(new ServiceService(new RecordingServiceRepository(), new InMemoryWaiverRepository()));

        var result = await sut.CreateService(new CreateServiceDTO
        {
            NameFr = "Pose de cils",
            NameEn = "Lash extensions",
            Duration = 90,
            Price = 120m,
            WaiverIds = [42],
        }, CancellationToken.None);

        var badRequest = Assert.IsType<BadRequestObjectResult>(result.Result);
        var problem = Assert.IsType<ValidationProblemDetails>(badRequest.Value);
        Assert.Contains(nameof(CreateServiceDTO.WaiverIds), problem.Errors.Keys);
    }

    [Fact]
    public void CreateService_IsForTheOwnerOnly()
    {
        var action = typeof(ServiceController).GetMethod(nameof(ServiceController.CreateService))!;

        var authorize = action.GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(authorize);
        Assert.Equal(Roles.Owner, authorize.Roles);
        Assert.Null(action.GetCustomAttribute<AllowAnonymousAttribute>());
        // [AllowAnonymous] on the class would override the Owner rule above.
        Assert.Null(typeof(ServiceController).GetCustomAttribute<AllowAnonymousAttribute>());
    }

    [Theory]
    [InlineData(nameof(ServiceController.GetAllServices))]
    [InlineData(nameof(ServiceController.GetServiceDetails))]
    public void Browsing_StaysPublic(string actionName)
    {
        var action = typeof(ServiceController).GetMethod(actionName)!;

        Assert.NotNull(action.GetCustomAttribute<AllowAnonymousAttribute>());
    }

    private sealed class RecordingServiceRepository : IServiceRepository
    {
        public Task<IReadOnlyList<Service>> GetAllAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<Service>>([]);

        public Task<Service?> FindByIdAsync(ServiceId serviceId, CancellationToken cancellationToken = default) =>
            Task.FromResult<Service?>(null);

        public Task<Service> AddAsync(Service service, CancellationToken cancellationToken = default)
        {
            service.ServiceId = new ServiceId(7);
            return Task.FromResult(service);
        }

        public Task<Service?> UpdateAsync(Service service, CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();

        public Task<bool> SetActiveAsync(ServiceId serviceId, bool active, CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();

        public Task<IReadOnlyList<backend.Models.AppointmentBooking.Appointments.Appointment>> GetActiveAppointmentsAsync(
            ServiceId serviceId,
            DateTimeOffset now,
            CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();
    }
}
