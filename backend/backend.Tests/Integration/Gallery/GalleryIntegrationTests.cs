using backend.Data;
using backend.Models.Gallery;
using backend.Repositories.Gallery;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace backend.Tests.Integration.Gallery;

public class GalleryIntegrationTests : IAsyncLifetime
{
    private TestDatabase _database = null!;

    private SalonKDbContext _context = null!;

    private GalleryRepository _repository = null!;

    public async Task InitializeAsync()
    {
        _database =
            await TestPostgres.CreateDatabaseAsync();

        var options =
            new DbContextOptionsBuilder<SalonKDbContext>()
                .UseNpgsql(_database.ConnectionString)
                .Options;

        _context = new SalonKDbContext(options);

        await _context.Database.MigrateAsync();

        _repository =
            new GalleryRepository(_context);
    }

    public async Task DisposeAsync()
    {
        if (_context is not null)
        {
            await _context.DisposeAsync();
        }

        if (_database is not null)
        {
            await _database.DisposeAsync();
        }
    }

    private static GalleryImage CreateImage()
    {
        return new GalleryImage
        {
            PublicId =
                $"salonk/gallery/{Guid.NewGuid()}",

            Url =
                "https://example.com/larry.png",

            Description = "Larry",

            UploadedBy = "auth0|owner",

            CreatedAt = DateTime.UtcNow
        };
    }

    [Fact]
    public async Task NumericIdMigration_PreservesExistingGalleryMetadata()
    {
        var migrator = _context.GetService<IMigrator>();

        await migrator.MigrateAsync(
            "20261214164603_AddGalleryImages");

        var legacyId = Guid.NewGuid();
        var publicId = $"salonk/gallery/{Guid.NewGuid()}";
        var url = "https://example.com/existing.png";
        var description = "Existing image";
        var uploader = "auth0|owner";
        var createdAt = DateTime.UtcNow;

        await _context.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO "GalleryImages"
                ("Id", "PublicId", "Url", "Description",
                 "UploadedBy", "CreatedAt")
            VALUES
                ({legacyId}, {publicId}, {url}, {description},
                 {uploader}, {createdAt})
            """);

        await migrator.MigrateAsync();

        var existing = Assert.Single(
            await _repository.GetAllAsync());

        Assert.NotEqual(0u, existing.Id);
        Assert.Equal(publicId, existing.PublicId);
        Assert.Equal(url, existing.Url);
        Assert.Equal(description, existing.Description);
        Assert.Equal(uploader, existing.UploadedBy);

        var next = await _repository.AddAsync(
            CreateImage());

        Assert.NotEqual(0u, next.Id);
        Assert.NotEqual(existing.Id, next.Id);
    }

    [Fact]
    public async Task GetAllAsync_ReturnsEmptyGallery()
    {
        var images =
            await _repository.GetAllAsync();

        Assert.Empty(images);
    }

    [Fact]
    public async Task AddAsync_PersistsImageMetadata()
    {
        var image = CreateImage();

        await _repository.AddAsync(image);

        Assert.NotEqual(0u, image.Id);

        _context.ChangeTracker.Clear();

        var savedImage =
            await _repository.GetByIdAsync(
                image.Id);

        Assert.NotNull(savedImage);

        Assert.Equal(
            image.Id,
            savedImage.Id);

        Assert.Equal(
            image.PublicId,
            savedImage.PublicId);

        Assert.Equal(
            image.Url,
            savedImage.Url);

        Assert.Equal(
            image.Description,
            savedImage.Description);

        Assert.Equal(
            image.UploadedBy,
            savedImage.UploadedBy);
    }

    [Fact]
    public async Task AddAsync_GeneratesDistinctNumericIds()
    {
        var first = CreateImage();
        var second = CreateImage();

        await _repository.AddAsync(first);
        await _repository.AddAsync(second);

        Assert.NotEqual(0u, first.Id);
        Assert.NotEqual(0u, second.Id);
        Assert.NotEqual(first.Id, second.Id);

        _context.ChangeTracker.Clear();

        Assert.NotNull(
            await _repository.GetByIdAsync(first.Id));

        Assert.NotNull(
            await _repository.GetByIdAsync(second.Id));
    }

    [Fact]
    public async Task GetAllAsync_ReturnsNewestImagesFirst()
    {
        var older = CreateImage();

        older.CreatedAt =
            DateTime.UtcNow.AddDays(-1);

        var newer = CreateImage();

        await _repository.AddAsync(older);

        await _repository.AddAsync(newer);

        _context.ChangeTracker.Clear();

        var images =
            await _repository.GetAllAsync();

        Assert.Equal(2, images.Count);

        Assert.Equal(
            newer.Id,
            images[0].Id);

        Assert.Equal(
            older.Id,
            images[1].Id);
    }

    [Fact]
    public async Task GetByIdAsync_ReturnsNullForMissingImage()
    {
        var result =
            await _repository.GetByIdAsync(
                uint.MaxValue);

        Assert.Null(result);
    }

    [Fact]
    public async Task DeleteAsync_RemovesImageMetadata()
    {
        var image = CreateImage();

        await _repository.AddAsync(image);

        await _repository.DeleteAsync(image);

        _context.ChangeTracker.Clear();

        var result =
            await _repository.GetByIdAsync(
                image.Id);

        Assert.Null(result);

        Assert.Empty(
            await _repository.GetAllAsync());
    }

    [Fact]
    public async Task AddAsync_RejectsDuplicatePublicIds()
    {
        var first = CreateImage();

        var second = CreateImage();

        second.PublicId = first.PublicId;

        await _repository.AddAsync(first);

        await Assert.ThrowsAsync<DbUpdateException>(
            () => _repository.AddAsync(second));
    }

    [Fact]
    public async Task AddAsync_AllowsNullDescription()
    {
        var image = CreateImage();

        image.Description = null;

        await _repository.AddAsync(image);

        _context.ChangeTracker.Clear();

        var saved =
            await _repository.GetByIdAsync(
                image.Id);

        Assert.NotNull(saved);

        Assert.Null(saved.Description);
    }

    [Fact]
    public async Task DeleteAsync_DoesNotRemoveOtherImages()
    {
        var first = CreateImage();

        var second = CreateImage();

        await _repository.AddAsync(first);

        await _repository.AddAsync(second);

        await _repository.DeleteAsync(first);

        _context.ChangeTracker.Clear();

        var remaining =
            await _repository.GetAllAsync();

        var image = Assert.Single(remaining);

        Assert.Equal(
            second.Id,
            image.Id);
    }
}