using backend.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// The Development data includes sample waivers, so services can require one
/// before the owner writes their own. They are added only when there are none,
/// so existing development databases get them too, once.
/// </summary>
[Collection(SalonKApiCollection.Name)]
public class DevelopmentDataSeederWaiversTests(SalonKApiFactory factory)
{
    [Fact]
    public async Task Seed_AddsBilingualSampleWaiversOnce()
    {
        await factory.ReplaceCatalogAsync();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        // Other tests in this collection add waivers, and the seeder only adds its
        // samples to a database without any. TRUNCATE is allowed: the immutability
        // trigger only refuses UPDATE and DELETE.
        await db.Database.ExecuteSqlRawAsync(
            "TRUNCATE \"ServiceWaivers\", \"WaiverVersions\", \"Waivers\" RESTART IDENTITY CASCADE");

        await DevelopmentDataSeeder.SeedAsync(db);
        var afterFirstSeed = await db.Waivers.CountAsync();
        await DevelopmentDataSeeder.SeedAsync(db);

        Assert.True(afterFirstSeed >= 2);
        Assert.Equal(afterFirstSeed, await db.Waivers.CountAsync());

        var versions = await db.WaiverVersions.AsNoTracking().ToListAsync();
        Assert.Contains(versions, v => v.TitleFr == DevelopmentDataSeeder.LashWaiverTitleFr && v.VersionNumber == 1);
        Assert.Contains(versions, v => v.TitleFr == DevelopmentDataSeeder.AllergyWaiverTitleFr && v.VersionNumber == 1);
        Assert.All(versions, v =>
        {
            Assert.False(string.IsNullOrWhiteSpace(v.TitleEn));
            Assert.False(string.IsNullOrWhiteSpace(v.BodyFr));
            Assert.False(string.IsNullOrWhiteSpace(v.BodyEn));
        });
    }
}
