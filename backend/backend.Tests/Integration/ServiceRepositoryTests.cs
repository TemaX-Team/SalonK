using backend.Domain;
using backend.Repositories;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// ServiceRepository (Figure 4-4) persists the Service aggregate (Figure 5-11)
/// in the PostgreSQL services table (Figure 4-5).
/// </summary>
[Collection(SalonKApiCollection.Name)]
public class ServiceRepositoryTests(SalonKApiFactory factory)
{
    // I8a: every attribute of the Service aggregate round-trips, including decimal price precision.
    [Fact]
    public async Task FindById_ReturnsStoredServiceWithAllAttributes()
    {
        var saved = await factory.ReplaceCatalogAsync(
            new Service(default, "Rehaussement de cils", "Lash lift",
                new ServiceDuration(75), new ServicePrice(45.50m), active: false));
        Assert.NotEqual(0u, saved[0].ServiceId.Value);

        using var scope = factory.Services.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IServiceRepository>();

        var loaded = await repository.FindByIdAsync(saved[0].ServiceId);

        Assert.NotNull(loaded);
        Assert.Equal(saved[0].ServiceId, loaded.ServiceId);
        Assert.Equal("Rehaussement de cils", loaded.Name);
        Assert.Equal("Lash lift", loaded.Description);
        Assert.Equal(75, loaded.Duration.Minutes);
        Assert.Equal(45.50m, loaded.Price.Amount);
        Assert.False(loaded.Active);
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
        Assert.Contains(all, s => s.Name == "Maquillage" && s.Active);
        Assert.Contains(all, s => s.Name == "Ancien service" && !s.Active);
    }
}
