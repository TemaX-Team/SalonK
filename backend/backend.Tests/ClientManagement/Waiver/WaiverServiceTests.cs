using backend.DTOs.ClientManagement.Waivers;
using backend.Models.ClientManagement.Waivers;
using backend.Services.ClientManagement.Waivers;
using backend.Tests.TestDoubles;

namespace backend.Tests.Unit;

/// <summary>
/// Waivers are immutable: a saved version is never changed. Editing a waiver saves
/// the next version, and every earlier version stays in its history, so what a
/// client signed always stays on record.
/// </summary>
public class WaiverServiceTests
{
    [Fact]
    public void Waiver_CurrentVersionIsTheHighestVersionNumber()
    {
        var waiver = InMemoryWaiverRepository.Waiver(1, "Cils", versions: 3);
        waiver.Versions.Reverse();

        Assert.Equal(3, waiver.CurrentVersion.VersionNumber);
    }

    [Fact]
    public async Task CreateWaiver_SavesVersionOneWithTrimmedTextAndStartsActive()
    {
        var repository = new InMemoryWaiverRepository();
        var sut = TestWaiverServices.Create(repository);
        var before = DateTimeOffset.UtcNow;

        var created = await sut.CreateWaiverAsync(new CreateWaiverDTO
        {
            TitleFr = "  Extensions de cils ",
            TitleEn = " Eyelash extensions ",
            BodyFr = "  Je comprends les risques.  ",
            BodyEn = "I understand the risks.\n",
        });

        Assert.NotEqual(0u, created.WaiverId.Value);
        Assert.True(created.Active);
        Assert.InRange(created.CreatedAt, before, DateTimeOffset.UtcNow);
        var version = Assert.Single(created.Versions);
        Assert.Equal(1, version.VersionNumber);
        Assert.Equal(created.WaiverId, version.WaiverId);
        Assert.Equal("Extensions de cils", version.TitleFr);
        Assert.Equal("Eyelash extensions", version.TitleEn);
        Assert.Equal("Je comprends les risques.", version.BodyFr);
        Assert.Equal("I understand the risks.", version.BodyEn);
        Assert.Equal(created.CreatedAt, version.CreatedAt);
        Assert.Same(created, Assert.Single(repository.Added));
    }

    [Fact]
    public async Task GetWaivers_ReturnsEveryWaiverInTheOrderTheyWereAdded()
    {
        var first = InMemoryWaiverRepository.Waiver(1, "Cils");
        var second = InMemoryWaiverRepository.Waiver(2, "Allergies");
        var sut = TestWaiverServices.Create(new InMemoryWaiverRepository(second, first));

        var result = await sut.GetWaiversAsync();

        Assert.Equal([1u, 2u], result.Select(w => w.WaiverId.Value));
    }

    [Fact]
    public async Task GetWaiver_ReturnsTheWaiverOrNullWhenUnknown()
    {
        var waiver = InMemoryWaiverRepository.Waiver(3);
        var sut = TestWaiverServices.Create(new InMemoryWaiverRepository(waiver));

        Assert.Equal(waiver.WaiverId, (await sut.GetWaiverAsync(new WaiverId(3)))?.WaiverId);
        Assert.Null(await sut.GetWaiverAsync(new WaiverId(99)));
    }

    [Fact]
    public async Task GetVersions_ReturnsTheWholeHistoryNewestFirst()
    {
        var sut = TestWaiverServices.Create(new InMemoryWaiverRepository(InMemoryWaiverRepository.Waiver(1, versions: 3)));

        var history = await sut.GetVersionsAsync(new WaiverId(1));

        Assert.NotNull(history);
        Assert.Equal([3, 2, 1], history.Select(v => v.VersionNumber));
    }

    [Fact]
    public async Task GetVersions_ForUnknownWaiver_ReturnsNull()
    {
        var sut = TestWaiverServices.Create(new InMemoryWaiverRepository());

        Assert.Null(await sut.GetVersionsAsync(new WaiverId(9)));
    }

    [Fact]
    public async Task CreateVersion_SavesTheNextVersionAndLeavesEarlierOnesUntouched()
    {
        var waiver = InMemoryWaiverRepository.Waiver(1, "Cils", versions: 2);
        var earlier = waiver.Versions.Select(v => (v.WaiverVersionId, v.VersionNumber, v.BodyFr, v.BodyEn)).ToList();
        var repository = new InMemoryWaiverRepository(waiver);
        var sut = TestWaiverServices.Create(repository);
        var before = DateTimeOffset.UtcNow;

        var result = await sut.CreateVersionAsync(new WaiverId(1), new CreateWaiverDTO
        {
            TitleFr = " Cils ",
            TitleEn = "Lashes",
            BodyFr = " Risque d'allergie à la colle. ",
            BodyEn = "Risk of allergy to the glue.",
        });

        Assert.Equal(WaiverVersionOutcome.Created, result.Outcome);
        Assert.NotNull(result.Waiver);
        var added = Assert.Single(repository.AddedVersions);
        Assert.Equal(3, added.VersionNumber);
        Assert.Equal(new WaiverId(1), added.WaiverId);
        Assert.Equal("Cils", added.TitleFr);
        Assert.Equal("Risque d'allergie à la colle.", added.BodyFr);
        Assert.InRange(added.CreatedAt, before, DateTimeOffset.UtcNow);
        Assert.Equal(3, result.Waiver.CurrentVersion.VersionNumber);
        var history = await repository.GetVersionsAsync(new WaiverId(1));
        Assert.Equal(earlier, history!
            .Where(v => v.VersionNumber < 3)
            .OrderBy(v => v.VersionNumber)
            .Select(v => (v.WaiverVersionId, v.VersionNumber, v.BodyFr, v.BodyEn)));
    }

    [Fact]
    public async Task CreateVersion_ForUnknownWaiver_SavesNothing()
    {
        var repository = new InMemoryWaiverRepository();
        var sut = TestWaiverServices.Create(repository);

        var result = await sut.CreateVersionAsync(new WaiverId(5), Request("Titre", "Texte"));

        Assert.Equal(WaiverVersionOutcome.WaiverNotFound, result.Outcome);
        Assert.Null(result.Waiver);
        Assert.Empty(repository.AddedVersions);
    }

    // Saving the same text again would make clients sign again for nothing.
    [Fact]
    public async Task CreateVersion_WithTheSameTextAsTheCurrentVersion_SavesNothing()
    {
        var waiver = InMemoryWaiverRepository.Waiver(1, "Cils", versions: 2);
        var repository = new InMemoryWaiverRepository(waiver);
        var sut = TestWaiverServices.Create(repository);

        var result = await sut.CreateVersionAsync(new WaiverId(1), new CreateWaiverDTO
        {
            TitleFr = " Cils ",
            TitleEn = "Cils (EN)",
            BodyFr = "Cils v2",
            BodyEn = "Cils v2 (EN) ",
        });

        Assert.Equal(WaiverVersionOutcome.Unchanged, result.Outcome);
        Assert.Equal(waiver.WaiverId, result.Waiver?.WaiverId);
        Assert.Equal(2, result.Waiver!.CurrentVersion.VersionNumber);
        Assert.Empty(repository.AddedVersions);
    }

    private static CreateWaiverDTO Request(string title, string body) => new()
    {
        TitleFr = title,
        TitleEn = title,
        BodyFr = body,
        BodyEn = body,
    };
}
