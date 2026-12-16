using backend.Data;
using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;
using backend.Repositories.ClientManagement.Waivers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace backend.Tests.Integration;

/// <summary>
/// WaiverSignatureRepository against PostgreSQL, and the database rules that a
/// client signs a waiver version only once and that a saved signature can never
/// be changed or deleted (TR_WaiverSignatures_Immutable).
/// </summary>
public class WaiverSignatureRepositoryTests(ScheduleIntegrationFixture fixture)
    : IClassFixture<ScheduleIntegrationFixture>
{
    private static readonly DateTimeOffset SignedAt = new(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);

    [Fact]
    public async Task Add_StoresTheSignature_AndReadsItBackWithTheVersionSigned()
    {
        var version = await AddWaiverAsync("Cils");

        WaiverSignature? saved;
        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverSignatureRepository>();
            saved = await repository.TryAddAsync(Signature(fixture.ClientId, version, SignedAt));
        }

        Assert.NotNull(saved);

        Assert.NotEqual(0u, saved.WaiverSignatureId.Value);

        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverSignatureRepository>();

            var found = await repository.FindAsync(fixture.ClientId, version.WaiverVersionId);
            Assert.NotNull(found);
            Assert.Equal(saved.WaiverSignatureId, found.WaiverSignatureId);
            Assert.Equal("Maria Garcia", found.SignedName);
            Assert.Equal("en", found.Language);
            Assert.Equal(SignedAt, found.SignedAt);

            var forVersions = await repository.FindForVersionsAsync(
                fixture.ClientId,
                [version.WaiverVersionId, new WaiverVersionId(999999)]);
            Assert.Equal(saved.WaiverSignatureId, Assert.Single(forVersions).WaiverSignatureId);

            var mine = await repository.GetByClientAsync(fixture.ClientId);
            var listed = Assert.Single(mine, s => s.WaiverSignatureId == saved.WaiverSignatureId);
            Assert.Equal("Cils v1", listed.WaiverVersion.BodyFr);
            Assert.Equal(1, listed.WaiverVersion.VersionNumber);
        }
    }

    [Fact]
    public async Task GetByClient_ReturnsOnlyThatClientsSignatures_NewestFirst()
    {
        var older = await AddWaiverAsync("Allergies");
        var newer = await AddWaiverAsync("Teinture");
        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverSignatureRepository>();
            await repository.TryAddAsync(Signature(fixture.ClientId, older, SignedAt.AddDays(-5)));
            await repository.TryAddAsync(Signature(fixture.ClientId, newer, SignedAt.AddDays(-1)));
        }

        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverSignatureRepository>();

            var mine = (await repository.GetByClientAsync(fixture.ClientId))
                .Where(s => s.WaiverVersionId == older.WaiverVersionId || s.WaiverVersionId == newer.WaiverVersionId)
                .ToList();

            Assert.Equal([newer.WaiverVersionId, older.WaiverVersionId], mine.Select(s => s.WaiverVersionId));
            Assert.Empty(await repository.GetByClientAsync(new ClientId(999999)));
            Assert.Null(await repository.FindAsync(new ClientId(999999), older.WaiverVersionId));
        }
    }

    [Fact]
    public async Task SigningTheSameVersionTwice_KeepsTheFirstSignature()
    {
        var version = await AddWaiverAsync("Microblading");
        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverSignatureRepository>();
            Assert.NotNull(await repository.TryAddAsync(Signature(fixture.ClientId, version, SignedAt)));
        }

        // A second request that also found none: the unique index refuses it, and the first stays.
        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverSignatureRepository>();
            Assert.Null(await repository.TryAddAsync(Signature(fixture.ClientId, version, SignedAt.AddMinutes(1))));

            // The same scope still works after the refused insert.
            var kept = await repository.FindAsync(fixture.ClientId, version.WaiverVersionId);
            Assert.Equal(SignedAt, kept!.SignedAt);
        }
    }

    [Fact]
    public async Task UpdatingASignature_IsRefusedByTheDatabase()
    {
        var signatureId = await AddSignatureAsync("Épilation");

        var error = await Assert.ThrowsAsync<PostgresException>(() => ExecuteAsync(
            "UPDATE \"WaiverSignatures\" SET \"SignedName\" = 'Quelqu''un d''autre' WHERE \"WaiverSignatureId\" = {0}",
            signatureId));

        Assert.Contains("cannot be changed or deleted", error.MessageText);
        Assert.Equal("Maria Garcia", await SignedNameAsync(signatureId));
    }

    [Fact]
    public async Task DeletingASignature_IsRefusedByTheDatabase()
    {
        var signatureId = await AddSignatureAsync("Lifting");

        await Assert.ThrowsAsync<PostgresException>(() => ExecuteAsync(
            "DELETE FROM \"WaiverSignatures\" WHERE \"WaiverSignatureId\" = {0}", signatureId));

        Assert.Equal("Maria Garcia", await SignedNameAsync(signatureId));
    }

    // The text a client signed must stay on record: a signed version cannot be removed.
    [Fact]
    public async Task ASignedVersion_StillCannotBeDeleted()
    {
        var version = await AddWaiverAsync("Permanente");
        using (var scope = fixture.Factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IWaiverSignatureRepository>();
            await repository.TryAddAsync(Signature(fixture.ClientId, version, SignedAt));
        }

        await Assert.ThrowsAsync<PostgresException>(() => ExecuteAsync(
            "DELETE FROM \"WaiverVersions\" WHERE \"WaiverVersionId\" = {0}", version.WaiverVersionId.Value));
    }

    private static WaiverSignature Signature(ClientId clientId, WaiverVersion version, DateTimeOffset signedAt) => new()
    {
        ClientId = clientId,
        WaiverVersionId = version.WaiverVersionId,
        WaiverVersion = version,
        SignedName = "Maria Garcia",
        Language = "en",
        SignedAt = signedAt,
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

    private async Task<long> AddSignatureAsync(string title)
    {
        var version = await AddWaiverAsync(title);
        using var scope = fixture.Factory.Services.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IWaiverSignatureRepository>();
        var saved = await repository.TryAddAsync(Signature(fixture.ClientId, version, SignedAt));
        Assert.NotNull(saved);
        return saved.WaiverSignatureId.Value;
    }

    private async Task ExecuteAsync(string sql, long id)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        await db.Database.ExecuteSqlRawAsync(sql, id);
    }

    private async Task<string> SignedNameAsync(long signatureId)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        return await db.Database
            .SqlQuery<string>($"SELECT \"SignedName\" AS \"Value\" FROM \"WaiverSignatures\" WHERE \"WaiverSignatureId\" = {signatureId}")
            .SingleAsync();
    }
}
