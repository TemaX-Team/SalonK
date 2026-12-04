using backend.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// Decision D9 (revised after the merge with main): browsing needs service records,
/// but Create Service (US-12.2) is out of scope, so the shared Development data
/// (DevelopmentDataSeeder) provides bilingual services, including one unavailable one.
/// </summary>
[Collection(SalonKApiCollection.Name)]
public class DevelopmentDataSeederServicesTests(SalonKApiFactory factory)
{
    // I10a: the Development data has available services with FR/EN names and descriptions,
    // and one unavailable service.
    [Fact]
    public async Task Seed_OnEmptyDatabase_AddsBilingualServicesAndOneUnavailableService()
    {
        await factory.ReplaceCatalogAsync();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();

        await DevelopmentDataSeeder.SeedAsync(db);

        var services = await db.Services.AsNoTracking().ToListAsync();
        Assert.Equal(4, services.Count(s => s.Active));
        Assert.Single(services, s => !s.Active);
        Assert.All(services, s =>
        {
            Assert.False(string.IsNullOrWhiteSpace(s.NameFr));
            Assert.False(string.IsNullOrWhiteSpace(s.NameEn));
            Assert.False(string.IsNullOrWhiteSpace(s.DescriptionFr));
            Assert.False(string.IsNullOrWhiteSpace(s.DescriptionEn));
        });

        var makeup = Assert.Single(services, s => s.NameFr == "Maquillage");
        Assert.Equal("Makeup", makeup.NameEn);
        Assert.Equal(60, makeup.Duration.Duration);
        Assert.Equal(85.00m, makeup.Price.Amount);
    }

    // I10b: running the seed again does not duplicate the services.
    [Fact]
    public async Task Seed_RunTwice_DoesNotDuplicateServices()
    {
        await factory.ReplaceCatalogAsync();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();

        await DevelopmentDataSeeder.SeedAsync(db);
        await DevelopmentDataSeeder.SeedAsync(db);

        Assert.Equal(5, await db.Services.CountAsync());
    }
}
