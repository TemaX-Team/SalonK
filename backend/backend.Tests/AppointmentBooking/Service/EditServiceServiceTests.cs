using backend.DTOs.AppointmentBooking.Services;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Resource;
using backend.Models.ClientManagement;
using backend.Services.AppointmentBooking.Services;
using backend.Tests.Services;
using backend.Tests.TestDoubles;

namespace backend.Tests.Unit;

/// <summary>
/// OWN-SLK-75 Edit and deactivate a service: business rules in ServiceService.
/// The Owner edits a service, deactivates it (never deleted: it stays in the
/// database and on the appointments that use it) and can reactivate it. Before
/// deactivating, the Owner sees the active appointments that use the service.
/// </summary>
public class EditServiceServiceTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 15, 12, 0, 0, TimeSpan.Zero);

    private readonly TestServiceRepository _repository = new();

    private ServiceService Sut(InMemoryWaiverRepository? waivers = null) =>
        new(_repository, waivers ?? new InMemoryWaiverRepository(), new FixedTimeProvider(Now));

    private static CreateServiceDTO Edit(params uint[] waiverIds) => new()
    {
        NameFr = "  Pose de cils volume  ",
        NameEn = " Volume lash extensions ",
        DescriptionFr = "   ",
        DescriptionEn = " Russian volume ",
        Duration = 120,
        Price = 150.25m,
        ResourcesNeeded = [ResourceType.Bed, ResourceType.Bed, ResourceType.Chair],
        WaiverIds = waiverIds.ToList(),
    };

    // The owner's list shows every service, deactivated ones included.
    [Fact]
    public async Task GetAllServices_IncludesDeactivatedServices()
    {
        var makeup = TestServices.Active("Maquillage", id: 1);
        var retired = TestServices.Inactive("Ancien", id: 2);
        _repository.Services.AddRange([makeup, retired]);

        var result = await Sut().GetAllServicesAsync();

        Assert.Equal([makeup, retired], result);
    }

    // AC: the owner can edit a service; the new information is saved.
    [Fact]
    public async Task UpdateService_ReplacesEveryFieldTrimmedAndDeduplicated()
    {
        _repository.Services.Add(TestServices.Active("Pose de cils", id: 4));

        var result = await Sut().UpdateServiceAsync(new ServiceId(4), Edit());

        Assert.Equal(UpdateServiceStatus.Updated, result.Status);
        var saved = Assert.Single(_repository.Updated);
        Assert.Same(saved, result.Service);
        Assert.Equal(4u, saved.ServiceId.Value);
        Assert.Equal("Pose de cils volume", saved.NameFr);
        Assert.Equal("Volume lash extensions", saved.NameEn);
        Assert.Null(saved.DescriptionFr);
        Assert.Equal("Russian volume", saved.DescriptionEn);
        Assert.Equal(120, saved.Duration.Duration);
        Assert.Equal(150.25m, saved.Price.Amount);
        Assert.Equal([ResourceType.Bed, ResourceType.Chair], saved.resourceNeeded);
        Assert.Empty(saved.RequiredWaivers);
    }

    // Editing does not change whether the service is offered.
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task UpdateService_KeepsWhetherTheServiceIsActive(bool active)
    {
        _repository.Services.Add(active ? TestServices.Active("Cils", id: 4) : TestServices.Inactive("Cils", id: 4));

        var result = await Sut().UpdateServiceAsync(new ServiceId(4), Edit());

        Assert.Equal(active, result.Service!.Active);
    }

    [Fact]
    public async Task UpdateService_UnknownService_IsNotFoundAndSavesNothing()
    {
        var result = await Sut().UpdateServiceAsync(new ServiceId(99), Edit());

        Assert.Equal(UpdateServiceStatus.NotFound, result.Status);
        Assert.Null(result.Service);
        Assert.Empty(_repository.Updated);
    }

    // The owner can change which waivers the service requires; each is required once.
    [Fact]
    public async Task UpdateService_ReplacesTheRequiredWaivers()
    {
        var service = TestServices.Active("Cils", id: 4);
        service.RequiredWaivers = [InMemoryWaiverRepository.Waiver(1)];
        _repository.Services.Add(service);
        var waivers = new InMemoryWaiverRepository(
            InMemoryWaiverRepository.Waiver(1),
            InMemoryWaiverRepository.Waiver(2),
            InMemoryWaiverRepository.Waiver(3));

        var result = await Sut(waivers).UpdateServiceAsync(new ServiceId(4), Edit(3, 2, 3));

        Assert.Equal(UpdateServiceStatus.Updated, result.Status);
        Assert.Equal([2u, 3u], result.Service!.RequiredWaivers.Select(w => w.WaiverId.Value).OrderBy(id => id));
    }

    // A waiver retired after it was put on the service stays when the owner saves an edit.
    [Fact]
    public async Task UpdateService_KeepsARetiredWaiverTheServiceAlreadyRequires()
    {
        var service = TestServices.Active("Cils", id: 4);
        service.RequiredWaivers = [InMemoryWaiverRepository.Waiver(2, active: false)];
        _repository.Services.Add(service);
        var waivers = new InMemoryWaiverRepository(
            InMemoryWaiverRepository.Waiver(1),
            InMemoryWaiverRepository.Waiver(2, active: false));

        var result = await Sut(waivers).UpdateServiceAsync(new ServiceId(4), Edit(1, 2));

        Assert.Equal(UpdateServiceStatus.Updated, result.Status);
        Assert.Equal([1u, 2u], result.Service!.RequiredWaivers.Select(w => w.WaiverId.Value).OrderBy(id => id));
    }

    // A waiver that does not exist, or a retired one the service did not require, cannot be added.
    [Theory]
    [InlineData(9u)]
    [InlineData(2u)]
    public async Task UpdateService_WithUnknownOrNewlyRetiredWaiver_IsRefusedAndSavesNothing(uint waiverId)
    {
        _repository.Services.Add(TestServices.Active("Cils", id: 4));
        var waivers = new InMemoryWaiverRepository(
            InMemoryWaiverRepository.Waiver(1),
            InMemoryWaiverRepository.Waiver(2, active: false));

        var result = await Sut(waivers).UpdateServiceAsync(new ServiceId(4), Edit(1, waiverId));

        Assert.Equal(UpdateServiceStatus.UnknownWaiver, result.Status);
        Assert.Null(result.Service);
        Assert.Empty(_repository.Updated);
    }

    // AC: the owner can deactivate a service; it is not deleted.
    [Fact]
    public async Task DeactivateService_MarksItInactiveWithoutDeletingIt()
    {
        var service = TestServices.Active("Cils", id: 4);
        _repository.Services.Add(service);

        var found = await Sut().DeactivateServiceAsync(new ServiceId(4));

        Assert.True(found);
        Assert.False(Assert.Single(_repository.Services).Active);
    }

    // Deactivating never cancels or changes the appointments that use the service.
    [Fact]
    public async Task DeactivateService_LeavesItsAppointmentsUntouched()
    {
        var service = TestServices.Active("Cils", id: 4);
        _repository.Services.Add(service);
        var appointment = Booked(service, Now.AddDays(2));
        _repository.Appointments.Add(appointment);

        await Sut().DeactivateServiceAsync(new ServiceId(4));

        Assert.Equal(AppointmentStatus.Booked, appointment.Status);
        Assert.Same(service, Assert.Single(appointment.Services));
    }

    [Fact]
    public async Task ReactivateService_MarksItActiveAgain()
    {
        _repository.Services.Add(TestServices.Inactive("Cils", id: 4));

        var found = await Sut().ReactivateServiceAsync(new ServiceId(4));

        Assert.True(found);
        Assert.True(Assert.Single(_repository.Services).Active);
    }

    [Fact]
    public async Task DeactivateOrReactivate_UnknownService_IsNotFound()
    {
        var sut = Sut();

        Assert.False(await sut.DeactivateServiceAsync(new ServiceId(99)));
        Assert.False(await sut.ReactivateServiceAsync(new ServiceId(99)));
    }

    // Before deactivating, the owner sees which active appointments use the service,
    // judged against the current time.
    [Fact]
    public async Task GetActiveAppointments_AsksTheRepositoryForThoseActiveNow()
    {
        var service = TestServices.Active("Cils", id: 4);
        _repository.Services.Add(service);
        var appointment = Booked(service, Now.AddDays(1));
        _repository.Appointments.Add(appointment);

        var result = await Sut().GetActiveAppointmentsAsync(new ServiceId(4));

        Assert.Same(appointment, Assert.Single(result!));
        Assert.Equal(Now, _repository.ActiveAppointmentsAskedAt);
    }

    [Fact]
    public async Task GetActiveAppointments_UnknownService_IsNull()
    {
        var result = await Sut().GetActiveAppointmentsAsync(new ServiceId(99));

        Assert.Null(result);
    }

    private static Appointment Booked(Service service, DateTimeOffset start) => new()
    {
        AppointmentId = new AppointmentId(1),
        Client = new Client { ClientId = new ClientId(1), FullName = "Maria Garcia" },
        AppointmentStartTime = start,
        Duration = service.Duration.Duration,
        Status = AppointmentStatus.Booked,
        Services = [service],
    };
}
