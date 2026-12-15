using backend.Data;
using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.ArtistResourceRental.Resource;
using backend.Tests.Integration.Reservations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;

namespace backend.Tests.Integration.ArtistResourceRental.Resource;

public class ResourceRepositoryTests
    : IClassFixture<ReservationIntegrationFixture>
{
    private readonly ReservationIntegrationFixture _fixture;

    public ResourceRepositoryTests(
        ReservationIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task GetAllAsync_ReturnsAllResources()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ResourceRepository(context);

        var resources = await repository.GetAllAsync();

        Assert.Contains(resources, resource =>
            resource.resourceId.Value == _fixture.ChairId);

        Assert.Contains(resources, resource =>
            resource.resourceId.Value == _fixture.BedId);
    }

    [Fact]
    public async Task GetByIdAsync_ExistingResource_ReturnsCorrectResource()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ResourceRepository(context);

        var resource = await repository.GetByIdAsync(
            new ResourceId(_fixture.ChairId));

        Assert.NotNull(resource);
        Assert.Equal(_fixture.ChairId, resource.resourceId.Value);
        Assert.Equal(ResourceType.Chair, resource.resourceType);
    }

    [Fact]
    public async Task GetByIdAsync_UnknownResource_ReturnsNull()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ResourceRepository(context);

        var resource = await repository.GetByIdAsync(
            new ResourceId(uint.MaxValue));

        Assert.Null(resource);
    }

    [Theory]
    [InlineData(ResourceType.Chair)]
    [InlineData(ResourceType.Bed)]
    public async Task GetAvailableResourcesByType_ReturnsCorrectType(
        ResourceType type)
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ResourceRepository(context);

        var resources = await repository
            .GetAvailableResourcesByTypeAsynch(type);

        Assert.NotEmpty(resources);

        Assert.All(resources, resource =>
        {
            Assert.Equal(type, resource.resourceType);

            Assert.Equal(
                ResourceAvailabilityStatus.Available,
                resource.availabilityStatus);
        });

        var expectedId = type == ResourceType.Chair
            ? _fixture.ChairId
            : _fixture.BedId;

        Assert.Contains(resources, resource =>
            resource.resourceId.Value == expectedId);
    }

    [Theory]
    [InlineData(ResourceType.Chair)]
    [InlineData(ResourceType.Bed)]
    public async Task GetAvailableResourcesByType_ExcludesUnavailableResources(
        ResourceType type)
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ResourceRepository(context);

        var unavailableResource = new ResourceModel
        {
            resourceType = type,
            availabilityStatus =
                ResourceAvailabilityStatus.Unavailable
        };

        context.Resources.Add(unavailableResource);
        await context.SaveChangesAsync();

        try
        {
            var resources = await repository
                .GetAvailableResourcesByTypeAsynch(type);

            Assert.NotEmpty(resources);

            Assert.DoesNotContain(resources, resource =>
                resource.resourceId ==
                unavailableResource.resourceId);

            Assert.All(resources, resource =>
                Assert.True(resource.IsAvailable()));
        }
        finally
        {
            context.Resources.Remove(unavailableResource);
            await context.SaveChangesAsync();
        }
    }

    [Theory]
    [InlineData(ResourceType.Chair)]
    [InlineData(ResourceType.Bed)]
    public async Task GetAvailableResourcesByType_NoAvailability_ReturnsEmpty(
        ResourceType type)
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ResourceRepository(context);

        await using var transaction =
            await context.Database.BeginTransactionAsync();

        try
        {
            var resources = await context.Resources
                .Where(resource => resource.resourceType == type)
                .ToListAsync();

            Assert.NotEmpty(resources);

            foreach (var resource in resources)
            {
                resource.availabilityStatus =
                    ResourceAvailabilityStatus.Unavailable;
            }

            await context.SaveChangesAsync();

            var result = await repository
                .GetAvailableResourcesByTypeAsynch(type);

            Assert.Empty(result);
        }
        finally
        {
            await transaction.RollbackAsync();
        }
    }

    [Fact]
    public async Task GetAvailableResourcesByType_DoesNotTrackEntities()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ResourceRepository(context);

        context.ChangeTracker.Clear();

        var resources = await repository
            .GetAvailableResourcesByTypeAsynch(ResourceType.Chair);

        Assert.NotEmpty(resources);

        Assert.Empty(
            context.ChangeTracker.Entries<ResourceModel>());
    }

    [Fact]
    public async Task GetAllAsync_DoesNotTrackEntities()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ResourceRepository(context);

        context.ChangeTracker.Clear();

        var resources = await repository.GetAllAsync();

        Assert.NotEmpty(resources);

        Assert.Empty(
            context.ChangeTracker.Entries<ResourceModel>());
    }

    [Fact]
    public async Task GetByIdAsync_DoesNotTrackEntities()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ResourceRepository(context);

        context.ChangeTracker.Clear();

        var resource = await repository.GetByIdAsync(
            new ResourceId(_fixture.ChairId));

        Assert.NotNull(resource);

        Assert.Empty(
            context.ChangeTracker.Entries<ResourceModel>());
    }
}