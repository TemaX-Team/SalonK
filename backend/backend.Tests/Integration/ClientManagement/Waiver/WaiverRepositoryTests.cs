using backend.Data;
using backend.Models.ClientManagement.Waivers;
using backend.Repositories.ClientManagement.Waivers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace backend.Tests.Integration;

/// <summary>
/// WaiverRepository against PostgreSQL, and the database rule that a saved
/// waiver version can never be changed or deleted (TR_WaiverVersions_Immutable).
/// </summary>
public class WaiverRepositoryTests(ScheduleIntegrationFixture fixture)
    : IClassFixture<ScheduleIntegrationFixture>
{
    [Fact]
    public async Task Add_StoresTheWaiverWithVersionOne_AndAddVersionKeepsBoth()
    {
        var (waiverId, _) = await AddWaiverAsync("Cils");

        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();
            await repository.AddVersionAsync(Version(waiverId, 2, "Cils v2"));
        }

        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();
            var history = await repository.GetVersionsAsync(waiverId);

            Assert.NotNull(history);
            Assert.Equal([2, 1], history.Select(v => v.VersionNumber));
            Assert.Equal("Cils v1", history[1].BodyFr);
            Assert.Equal(2, (await repository.FindByIdAsync(waiverId))!.CurrentVersion.VersionNumber);
            Assert.Contains(await repository.FindAllByIdAsync([waiverId, new WaiverId(999999)]), w => w.WaiverId == waiverId);
            Assert.Single(await repository.FindAllByIdAsync([waiverId, new WaiverId(999999)]));
        }
    }

    // Only the history needs every version: other reads load just the newest one,
    // so a waiver edited many times costs no more to show than a new one.
    [Fact]
    public async Task Reads_LoadOnlyTheNewestVersion()
    {
        var (waiverId, _) = await AddWaiverAsync("Lifting");
        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();
            await repository.AddVersionAsync(Version(waiverId, 2, "Lifting v2"));
            await repository.AddVersionAsync(Version(waiverId, 3, "Lifting v3"));
        }

        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();

            var one = await repository.FindByIdAsync(waiverId);
            var all = await repository.GetAllAsync();
            var some = await repository.FindAllByIdAsync([waiverId]);

            Assert.Equal("Lifting v3", Assert.Single(one!.Versions).BodyFr);
            Assert.Equal("Lifting v3", Assert.Single(all.Single(w => w.WaiverId == waiverId).Versions).BodyFr);
            Assert.Equal("Lifting v3", Assert.Single(Assert.Single(some).Versions).BodyFr);
        }
    }

    [Fact]
    public async Task GetVersions_ForUnknownWaiver_ReturnsNull()
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();

        Assert.Null(await repository.GetVersionsAsync(new WaiverId(999999)));
    }

    [Fact]
    public async Task UpdatingASavedVersion_IsRefusedByTheDatabase()
    {
        var (_, versionId) = await AddWaiverAsync("Teinture");

        var error = await Assert.ThrowsAsync<PostgresException>(() => ExecuteAsync(
            "UPDATE \"WaiverVersions\" SET \"BodyFr\" = 'Réécrit' WHERE \"WaiverVersionId\" = {0}", versionId));

        Assert.Contains("cannot be changed or deleted", error.MessageText);
        Assert.Equal("Teinture v1", await BodyFrAsync(versionId));
    }

    [Fact]
    public async Task DeletingASavedVersion_IsRefusedByTheDatabase()
    {
        var (_, versionId) = await AddWaiverAsync("Épilation");

        await Assert.ThrowsAsync<PostgresException>(() => ExecuteAsync(
            "DELETE FROM \"WaiverVersions\" WHERE \"WaiverVersionId\" = {0}", versionId));

        Assert.Equal("Épilation v1", await BodyFrAsync(versionId));
    }

    [Fact]
    public async Task TwoVersionsWithTheSameNumber_AreRefusedByTheDatabase()
    {
        var (waiverId, _) = await AddWaiverAsync("Microblading");

        using var scope = fixture.Factory.Services.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();

        await Assert.ThrowsAsync<DbUpdateException>(() => repository.AddVersionAsync(Version(waiverId, 1, "Doublon")));
    }

    private async Task<(WaiverId WaiverId, long VersionId)> AddWaiverAsync(string title)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();
        var waiver = await repository.AddAsync(new Waiver
        {
            CreatedAt = DateTimeOffset.UtcNow,
            Versions = [Version(default, 1, $"{title} v1", title)],
        });

        Assert.NotEqual(0u, waiver.WaiverId.Value);
        var version = Assert.Single(waiver.Versions);
        Assert.Equal(waiver.WaiverId, version.WaiverId);
        return (waiver.WaiverId, version.WaiverVersionId.Value);
    }

    private static WaiverVersion Version(WaiverId waiverId, int number, string bodyFr, string title = "Décharge") => new()
    {
        WaiverId = waiverId,
        VersionNumber = number,
        TitleFr = title,
        TitleEn = title,
        BodyFr = bodyFr,
        BodyEn = bodyFr,
        CreatedAt = DateTimeOffset.UtcNow,
    };

    private async Task ExecuteAsync(string sql, long versionId)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        await db.Database.ExecuteSqlRawAsync(sql, versionId);
    }

    private async Task<string> BodyFrAsync(long versionId)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        return await db.WaiverVersions
            .Where(v => v.WaiverVersionId == new WaiverVersionId((uint)versionId))
            .Select(v => v.BodyFr)
            .SingleAsync();
    }
}
