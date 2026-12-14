using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.AppointmentBooking.Services;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// ServiceRepository (Figure 4-4) persists the bilingual Service aggregate
/// (Figure 5-11 plus the approved FR/EN fields) in PostgreSQL (Figure 4-5).
/// </summary>
[Collection(SalonKApiCollection.Name)]
public class ServiceRepositoryTests(SalonKApiFactory factory)
{
    // I8a: every attribute of the Service aggregate round-trips, including decimal price precision.
    [Fact]
    public async Task FindById_ReturnsStoredServiceWithAllAttributes()
    {
        var saved = await factory.ReplaceCatalogAsync(
            TestServices.Inactive("Rehaussement de cils", "Lash lift", "Rehaussement et teinture", "Lift and tint", 75, 45.50m));
        Assert.NotEqual(0u, saved[0].ServiceId.Value);

        using var scope = factory.Services.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IServiceRepository>();

        var loaded = await repository.FindByIdAsync(saved[0].ServiceId);

        Assert.NotNull(loaded);
        Assert.Equal(saved[0].ServiceId, loaded.ServiceId);
        Assert.Equal("Rehaussement de cils", loaded.NameFr);
        Assert.Equal("Lash lift", loaded.NameEn);
        Assert.Equal("Rehaussement et teinture", loaded.DescriptionFr);
        Assert.Equal("Lift and tint", loaded.DescriptionEn);
        Assert.Equal(75, loaded.Duration.Duration);
        Assert.Equal(45.50m, loaded.Price.Amount);
        Assert.False(loaded.Active);
    }

    // Add Service: AddAsync stores the service, assigns its id and keeps the resources it needs.
    [Fact]
    public async Task Add_StoresServiceAndAssignsAnId()
    {
        await factory.ReplaceCatalogAsync();
        var service = TestServices.Active("Pose de cils", "Lash extensions", durationMinutes: 90, price: 120.50m);
        service.resourceNeeded = [ResourceType.Chair, ResourceType.Bed];

        uint id;
        using (var scope = factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IServiceRepository>();
            var added = await repository.AddAsync(service);
            id = added.ServiceId.Value;
        }

        Assert.NotEqual(0u, id);
        using var readScope = factory.Services.CreateScope();
        var loaded = await readScope.ServiceProvider.GetRequiredService<IServiceRepository>()
            .FindByIdAsync(new ServiceId(id));
        Assert.NotNull(loaded);
        Assert.Equal("Lash extensions", loaded.NameEn);
        Assert.Equal(120.50m, loaded.Price.Amount);
        Assert.Equal([ResourceType.Chair, ResourceType.Bed], loaded.resourceNeeded);
        Assert.True(loaded.Active);
    }

    // I8b: the repository returns the whole catalogue; filtering is a business rule in ServiceService.
    [Fact]
    public async Task GetAll_ReturnsActiveAndInactiveServices()
    {
        await factory.ReplaceCatalogAsync(
            TestServices.Active("Maquillage"),
            TestServices.Inactive("Ancien service"));

        using var scope = factory.Services.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IServiceRepository>();

        var all = await repository.GetAllAsync();

        Assert.Equal(2, all.Count);
        Assert.Contains(all, s => s.NameFr == "Maquillage" && s.Active);
        Assert.Contains(all, s => s.NameFr == "Ancien service" && !s.Active);
    }
}
