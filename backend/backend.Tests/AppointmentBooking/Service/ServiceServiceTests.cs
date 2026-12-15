using backend.DTOs.AppointmentBooking.Services;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.AppointmentBooking.Services;
using backend.Services.AppointmentBooking.Services;
using backend.Tests.TestDoubles;

namespace backend.Tests.Unit;

/// <summary>
/// US-12.1 Browse Services (Table 8-12): business rules in ServiceService
/// (Figure 4-4). "Available" means Service.active is true (Figure 5-11).
/// </summary>
public class ServiceServiceTests
{
    // U1: clients can view all available beauty services; unavailable ones are not offered.
    [Fact]
    public async Task GetAvailableServices_ReturnsOnlyActiveServices()
    {
        var makeup = TestServices.Active("Makeup", id: 1);
        var lashes = TestServices.Active("Lash extensions", id: 2);
        var retired = TestServices.Inactive("Retired service", id: 3);
        var sut = new ServiceService(new InMemoryServiceRepository(makeup, lashes, retired), new InMemoryWaiverRepository());

        var result = await sut.GetAvailableServicesAsync();

        Assert.Equal(2, result.Count);
        Assert.Contains(makeup, result);
        Assert.Contains(lashes, result);
        Assert.DoesNotContain(retired, result);
    }

    // U2: an empty catalogue yields an empty list, not an error.
    [Fact]
    public async Task GetAvailableServices_WhenCatalogueIsEmpty_ReturnsEmptyList()
    {
        var sut = new ServiceService(new InMemoryServiceRepository(), new InMemoryWaiverRepository());

        var result = await sut.GetAvailableServicesAsync();

        Assert.Empty(result);
    }

    // U3: clients can select a service to view more details.
    [Fact]
    public async Task GetServiceDetails_ForActiveService_ReturnsThatService()
    {
        var makeup = TestServices.Active("Maquillage", "Makeup", "Maquillage complet", "Full makeup", 60, 45.00m, id: 1);
        var sut = new ServiceService(new InMemoryServiceRepository(makeup), new InMemoryWaiverRepository());

        var result = await sut.GetServiceDetailsAsync(new ServiceId(1));

        Assert.Same(makeup, result);
    }

    // U4: unavailable services cannot be booked -> their details are not offered (decision D5).
    [Fact]
    public async Task GetServiceDetails_ForInactiveService_ReturnsNull()
    {
        var retired = TestServices.Inactive("Retired service", id: 2);
        var sut = new ServiceService(new InMemoryServiceRepository(retired), new InMemoryWaiverRepository());

        var result = await sut.GetServiceDetailsAsync(new ServiceId(2));

        Assert.Null(result);
    }

    // U5: unknown identifiers are not found.
    [Fact]
    public async Task GetServiceDetails_ForUnknownService_ReturnsNull()
    {
        var sut = new ServiceService(new InMemoryServiceRepository(TestServices.Active("Makeup", id: 1)), new InMemoryWaiverRepository());

        var result = await sut.GetServiceDetailsAsync(new ServiceId(99));

        Assert.Null(result);
    }

    // Add Service: the owner adds a service; it is stored with every field and starts active.
    [Fact]
    public async Task CreateService_StoresAllFieldsAndStartsActive()
    {
        var repository = new InMemoryServiceRepository();
        var sut = new ServiceService(repository, new InMemoryWaiverRepository());

        var created = await sut.CreateServiceAsync(new CreateServiceDTO
        {
            NameFr = "Pose de cils",
            NameEn = "Lash extensions",
            DescriptionFr = "Extensions classiques",
            DescriptionEn = "Classic extensions",
            Duration = 90,
            Price = 120.50m,
            ResourcesNeeded = [ResourceType.Bed],
        });

        Assert.NotNull(created);
        Assert.NotEqual(0u, created.ServiceId.Value);
        Assert.Equal("Pose de cils", created.NameFr);
        Assert.Equal("Lash extensions", created.NameEn);
        Assert.Equal("Extensions classiques", created.DescriptionFr);
        Assert.Equal("Classic extensions", created.DescriptionEn);
        Assert.Equal(90, created.Duration.Duration);
        Assert.Equal(120.50m, created.Price.Amount);
        Assert.Equal([ResourceType.Bed], created.resourceNeeded);
        Assert.True(created.Active);
        Assert.Same(created, Assert.Single(repository.Added));
    }

    // Add Service: stray spaces are removed, and a blank description is stored as no description.
    [Fact]
    public async Task CreateService_TrimsTextAndStoresBlankDescriptionsAsNull()
    {
        var sut = new ServiceService(new InMemoryServiceRepository(), new InMemoryWaiverRepository());

        var created = await sut.CreateServiceAsync(new CreateServiceDTO
        {
            NameFr = "  Manucure  ",
            NameEn = " Manicure ",
            DescriptionFr = "   ",
            DescriptionEn = "  Classic manicure ",
            Duration = 45,
            Price = 30m,
        });

        Assert.NotNull(created);
        Assert.Equal("Manucure", created.NameFr);
        Assert.Equal("Manicure", created.NameEn);
        Assert.Null(created.DescriptionFr);
        Assert.Equal("Classic manicure", created.DescriptionEn);
    }

    // Add Service: a resource ticked twice is needed once; no resources at all is allowed.
    [Theory]
    [InlineData(new[] { ResourceType.Chair, ResourceType.Chair, ResourceType.Bed }, new[] { ResourceType.Chair, ResourceType.Bed })]
    [InlineData(new ResourceType[0], new ResourceType[0])]
    [InlineData(null, new ResourceType[0])]
    public async Task CreateService_StoresEachNeededResourceOnce(ResourceType[]? requested, ResourceType[] expected)
    {
        var sut = new ServiceService(new InMemoryServiceRepository(), new InMemoryWaiverRepository());

        var created = await sut.CreateServiceAsync(new CreateServiceDTO
        {
            NameFr = "Maquillage",
            NameEn = "Makeup",
            Duration = 60,
            Price = 45m,
            ResourcesNeeded = requested?.ToList()!,
        });

        Assert.NotNull(created);
        Assert.Equal(expected, created.resourceNeeded);
    }

    // Assign waiver to service: each waiver the owner ticks is required once.
    [Fact]
    public async Task CreateService_WithWaivers_RequiresEachChosenWaiverOnce()
    {
        var lashes = InMemoryWaiverRepository.Waiver(1, "Cils");
        var allergies = InMemoryWaiverRepository.Waiver(2, "Allergies");
        var repository = new InMemoryServiceRepository();
        var sut = new ServiceService(repository, new InMemoryWaiverRepository(lashes, allergies, InMemoryWaiverRepository.Waiver(3)));

        var created = await sut.CreateServiceAsync(WithWaivers(2, 1, 2));

        Assert.NotNull(created);
        Assert.Equal([lashes.WaiverId, allergies.WaiverId], created.RequiredWaivers.Select(w => w.WaiverId).OrderBy(id => id.Value));
        Assert.Single(repository.Added);
    }

    [Fact]
    public async Task CreateService_WithoutWaivers_RequiresNone()
    {
        var sut = new ServiceService(new InMemoryServiceRepository(), new InMemoryWaiverRepository(InMemoryWaiverRepository.Waiver(1)));

        var created = await sut.CreateServiceAsync(WithWaivers());

        Assert.NotNull(created);
        Assert.Empty(created.RequiredWaivers);
    }

    // A waiver that does not exist, or that was retired, cannot be required: nothing is saved.
    [Theory]
    [InlineData(9u)]
    [InlineData(2u)]
    public async Task CreateService_WithUnknownOrRetiredWaiver_ReturnsNullAndSavesNothing(uint waiverId)
    {
        var repository = new InMemoryServiceRepository();
        var sut = new ServiceService(repository, new InMemoryWaiverRepository(
            InMemoryWaiverRepository.Waiver(1),
            InMemoryWaiverRepository.Waiver(2, active: false)));

        var created = await sut.CreateServiceAsync(WithWaivers(1, waiverId));

        Assert.Null(created);
        Assert.Empty(repository.Added);
    }

    private static CreateServiceDTO WithWaivers(params uint[] waiverIds) => new()
    {
        NameFr = "Pose de cils",
        NameEn = "Lash extensions",
        Duration = 90,
        Price = 120m,
        WaiverIds = waiverIds.ToList(),
    };

    private sealed class InMemoryServiceRepository(params Service[] services) : IServiceRepository
    {
        private readonly List<Service> _services = services.ToList();

        public List<Service> Added { get; } = new();

        public Task<Service> AddAsync(Service service, CancellationToken cancellationToken = default)
        {
            service.ServiceId = new ServiceId((uint)_services.Count + 1);
            _services.Add(service);
            Added.Add(service);
            return Task.FromResult(service);
        }

        public Task<IReadOnlyList<Service>> GetAllAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<Service>>(_services.ToList());

        public Task<Service?> FindByIdAsync(ServiceId serviceId, CancellationToken cancellationToken = default) =>
            Task.FromResult(_services.SingleOrDefault(s => s.ServiceId == serviceId));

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
