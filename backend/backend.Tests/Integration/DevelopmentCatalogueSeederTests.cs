using backend.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// Decision D9: browsing needs service records, but Create Service (US-12.2) is
/// out of scope, so Development environments get placeholder services.
/// </summary>
[Collection(SalonKApiCollection.Name)]
public class DevelopmentCatalogueSeederTests(SalonKApiFactory factory)
{
    // I10a: an empty catalogue receives the placeholder services (3 available, 1 unavailable).
    [Fact]
    public async Task Seed_WhenCatalogueIsEmpty_AddsPlaceholderServices()
    {
        await factory.ReplaceCatalogAsync();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();

        await DevelopmentCatalogueSeeder.SeedAsync(db);

        var services = await db.Services.AsNoTracking().ToListAsync();
        Assert.Equal(3, services.Count(s => s.Active));
        Assert.Equal(1, services.Count(s => !s.Active));
        var makeup = Assert.Single(services, s => s.Name == "Maquillage complet");
        Assert.True(makeup.Active);
        Assert.Equal(60, makeup.Duration.Minutes);
        Assert.Equal(85.00m, makeup.Price.Amount);
    }

    // I10b: an existing catalogue is never modified.
    [Fact]
    public async Task Seed_WhenCatalogueHasServices_LeavesItUnchanged()
    {
        await factory.ReplaceCatalogAsync(TestServices.Active("Service existant"));
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();

        await DevelopmentCatalogueSeeder.SeedAsync(db);

        var names = await db.Services.AsNoTracking().Select(s => s.Name).ToListAsync();
        Assert.Equal(["Service existant"], names);
    }
}
