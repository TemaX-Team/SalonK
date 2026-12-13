using System.Reflection;
using backend.Controllers.AppointmentBooking.Services;
using backend.DTOs.AppointmentBooking.Services;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.AppointmentBooking.Services;
using backend.Services.AppointmentBooking.Services;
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
        var sut = new ServiceController(new ServiceService(new RecordingServiceRepository()));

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
    }
}
