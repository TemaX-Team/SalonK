using backend.Data;
using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;
using backend.Repositories.ClientManagement.Waivers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace backend.Tests.Integration;

/// <summary>
/// The signed waivers of WaiverRepository against PostgreSQL, and the database rules:
/// a client signs a template version only once, the version must exist, and a saved
/// signed waiver can never be changed or deleted (TR_SignedWaivers_Immutable).
/// </summary>
public class SignedWaiverRepositoryTests(ScheduleIntegrationFixture fixture)
    : IClassFixture<ScheduleIntegrationFixture>
{
    private static readonly DateTimeOffset SignedDate = new(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);

    [Fact]
    public async Task TryAddSignedWaiver_StoresIt_AndReadsItBackWithTheVersionSigned()
    {
        var version = await AddWaiverAsync("Cils");

        SignedWaiver? saved;
        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();
            saved = await repository.TryAddSignedWaiverAsync(Signed(fixture.ClientId, version, SignedDate));
        }

        Assert.NotNull(saved);
        Assert.NotEqual(0u, saved.SignedWaiverId.Value);

        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();

            var found = await repository.FindSignedWaiverAsync(fixture.ClientId, version.WaiverId, 1);
            Assert.NotNull(found);
            Assert.Equal(saved.SignedWaiverId, found.SignedWaiverId);
            Assert.Equal(version.WaiverId, found.WaiverId);
            Assert.Equal(1, found.TemplateVersion);
            Assert.Equal("Maria Garcia", found.Signature.SignatureData);
            Assert.Equal("en", found.Language);
            Assert.Equal(SignedDate, found.SignedDate);
            Assert.Equal("Cils v1", found.WaiverVersion.BodyFr);

            var forWaivers = await repository.GetSignedWaiversForAsync(
                fixture.ClientId,
                [version.WaiverId, new WaiverId(999999)]);
            Assert.Equal(saved.SignedWaiverId, Assert.Single(forWaivers).SignedWaiverId);

            var mine = await repository.GetSignedWaiversAsync(fixture.ClientId);
            var listed = Assert.Single(mine, s => s.SignedWaiverId == saved.SignedWaiverId);
            Assert.Equal("Cils v1", listed.WaiverVersion.BodyFr);
            Assert.Equal(1, listed.WaiverVersion.VersionNumber);
        }
    }

    [Fact]
    public async Task GetSignedWaivers_ReturnsOnlyThatClientsSignedWaivers_NewestFirst()
    {
        var older = await AddWaiverAsync("Allergies");
        var newer = await AddWaiverAsync("Teinture");
        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();
            await repository.TryAddSignedWaiverAsync(Signed(fixture.ClientId, older, SignedDate.AddDays(-5)));
            await repository.TryAddSignedWaiverAsync(Signed(fixture.ClientId, newer, SignedDate.AddDays(-1)));
        }

        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();

            var mine = (await repository.GetSignedWaiversAsync(fixture.ClientId))
                .Where(s => s.WaiverId == older.WaiverId || s.WaiverId == newer.WaiverId)
                .ToList();

            Assert.Equal([newer.WaiverId, older.WaiverId], mine.Select(s => s.WaiverId));
            Assert.Empty(await repository.GetSignedWaiversAsync(new ClientId(999999)));
            Assert.Null(await repository.FindSignedWaiverAsync(new ClientId(999999), older.WaiverId, 1));
        }
    }

    // The database keeps one signed waiver per client and template version, even when
    // two requests both found none: the second is not saved and the first one stays.
    [Fact]
    public async Task SigningTheSameVersionTwice_KeepsTheFirstSignedWaiver()
    {
        var version = await AddWaiverAsync("Microblading");
        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();
            Assert.NotNull(await repository.TryAddSignedWaiverAsync(Signed(fixture.ClientId, version, SignedDate)));
        }

        // A second request that also found none: the unique index refuses it, and the first stays.
        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();
            Assert.Null(await repository.TryAddSignedWaiverAsync(
                Signed(fixture.ClientId, version, SignedDate.AddMinutes(1))));

            // The same scope still works after the refused insert.
            var kept = await repository.FindSignedWaiverAsync(fixture.ClientId, version.WaiverId, 1);
            Assert.Equal(SignedDate, kept!.SignedDate);
        }
    }

    // waiverId and templateVersion point to a version that exists.
    [Fact]
    public async Task SigningAVersionThatDoesNotExist_IsRefusedByTheDatabase()
    {
        var version = await AddWaiverAsync("Henné");
        var missing = Signed(fixture.ClientId, version, SignedDate);
        missing = new SignedWaiver
        {
            ClientId = missing.ClientId,
            WaiverId = missing.WaiverId,
            TemplateVersion = 2,
            Signature = missing.Signature,
            Language = missing.Language,
            SignedDate = missing.SignedDate,
        };

        using var scope = fixture.Factory.Services.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();

        await Assert.ThrowsAsync<DbUpdateException>(() => repository.TryAddSignedWaiverAsync(missing));
    }

    [Fact]
    public async Task UpdatingASignedWaiver_IsRefusedByTheDatabase()
    {
        var signedWaiverId = await AddSignedWaiverAsync("Épilation");

        var error = await Assert.ThrowsAsync<PostgresException>(() => ExecuteAsync(
            "UPDATE \"SignedWaivers\" SET \"Signature\" = 'Quelqu''un d''autre' WHERE \"SignedWaiverId\" = {0}",
            signedWaiverId));

        Assert.Contains("cannot be changed or deleted", error.MessageText);
        Assert.Equal("Maria Garcia", await SignatureAsync(signedWaiverId));
    }

    [Fact]
    public async Task DeletingASignedWaiver_IsRefusedByTheDatabase()
    {
        var signedWaiverId = await AddSignedWaiverAsync("Lifting");

        await Assert.ThrowsAsync<PostgresException>(() => ExecuteAsync(
            "DELETE FROM \"SignedWaivers\" WHERE \"SignedWaiverId\" = {0}", signedWaiverId));

        Assert.Equal("Maria Garcia", await SignatureAsync(signedWaiverId));
    }

    // The text a client signed must stay on record: a signed version cannot be removed.
    [Fact]
    public async Task ASignedVersion_StillCannotBeDeleted()
    {
        var version = await AddWaiverAsync("Permanente");
        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();
            await repository.TryAddSignedWaiverAsync(Signed(fixture.ClientId, version, SignedDate));
        }

        await Assert.ThrowsAsync<PostgresException>(() => ExecuteAsync(
            "DELETE FROM \"WaiverVersions\" WHERE \"WaiverVersionId\" = {0}", version.WaiverVersionId.Value));
    }

    private static SignedWaiver Signed(ClientId clientId, WaiverVersion version, DateTimeOffset signedDate) => new()
    {
        ClientId = clientId,
        WaiverId = version.WaiverId,
        TemplateVersion = version.VersionNumber,
        WaiverVersion = version,
        Signature = new Signature("Maria Garcia"),
        Language = "en",
        SignedDate = signedDate,
    };

    private async Task<WaiverVersion> AddWaiverAsync(string title)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();
        var waiver = await repository.AddAsync(new Waiver
        {
            CreatedAt = DateTimeOffset.UtcNow,
            Versions =
            [
                new WaiverVersion
                {
                    VersionNumber = 1,
                    TitleFr = title,
                    TitleEn = title,
                    BodyFr = $"{title} v1",
                    BodyEn = $"{title} v1",
                    CreatedAt = DateTimeOffset.UtcNow,
                },
            ],
        });

        return Assert.Single(waiver.Versions);
    }

    private async Task<long> AddSignedWaiverAsync(string title)
    {
        var version = await AddWaiverAsync(title);
        using var scope = fixture.Factory.Services.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();
        var saved = await repository.TryAddSignedWaiverAsync(Signed(fixture.ClientId, version, SignedDate));
        Assert.NotNull(saved);
        return saved.SignedWaiverId.Value;
    }

    private async Task ExecuteAsync(string sql, long id)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        await db.Database.ExecuteSqlRawAsync(sql, id);
    }

    private async Task<string> SignatureAsync(long signedWaiverId)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        return await db.Database
            .SqlQuery<string>($"SELECT \"Signature\" AS \"Value\" FROM \"SignedWaivers\" WHERE \"SignedWaiverId\" = {signedWaiverId}")
            .SingleAsync();
    }
}
