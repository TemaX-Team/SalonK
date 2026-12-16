
using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.ArtistResourceRental.Resource;
using backend.Services.ArtistResourceRental.Resource;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;

namespace backend.Tests.Unit.ArtistResourceRental.Resource;

public class ResourceServiceTests
{
    private readonly FakeResourceRepository _repository;
    private readonly ResourceService _service;

    public ResourceServiceTests()
    {
        _repository = new FakeResourceRepository();
        _service = new ResourceService(_repository);
    }

    private static ResourceModel CreateResource(
        uint id,
        ResourceType type,
        ResourceAvailabilityStatus status =
            ResourceAvailabilityStatus.Available)
    {
        return new ResourceModel
        {
            resourceId = new ResourceId(id),
            resourceType = type,
            availabilityStatus = status
        };
    }

    [Theory]
    [InlineData(ResourceType.Chair)]
    [InlineData(ResourceType.Bed)]
    public async Task CreateAsync_ValidType_CreatesResource(
        ResourceType resourceType)
    {
        var result = await _service.CreateAsync(resourceType);

        Assert.Equal(resourceType, result.resourceType);
        Assert.Single(_repository.Resources);
        Assert.Same(result, _repository.Resources[0]);
        Assert.Equal(1, _repository.CreateCalls);
    }

    [Fact]
    public async Task CreateAsync_IsAvailableByDefault()
    {
        var result = await _service.CreateAsync(
            ResourceType.Chair);

        Assert.Equal(
            ResourceAvailabilityStatus.Available,
            result.availabilityStatus);

        Assert.True(result.IsAvailable());
    }

    [Fact]
    public async Task CreateAsync_InvalidType_ThrowsException()
    {
        await Assert.ThrowsAsync<ArgumentOutOfRangeException>(
            () => _service.CreateAsync((ResourceType)99));

        Assert.Empty(_repository.Resources);
        Assert.Equal(0, _repository.CreateCalls);
    }

    [Fact]
    public async Task CreateAsync_ForwardsCancellationToken()
    {
        using var cancellation =
            new CancellationTokenSource();

        await _service.CreateAsync(
            ResourceType.Bed,
            cancellation.Token);

        Assert.Equal(
            cancellation.Token,
            _repository.LastCancellationToken);
    }

    [Fact]
    public async Task CreateAsync_DoesNotModifyExistingResources()
    {
        var existing = CreateResource(
            1,
            ResourceType.Chair,
            ResourceAvailabilityStatus.Unavailable);

        _repository.Resources.Add(existing);

        var created = await _service.CreateAsync(
            ResourceType.Chair);

        Assert.Equal(2, _repository.Resources.Count);

        Assert.Equal(
            ResourceAvailabilityStatus.Unavailable,
            existing.availabilityStatus);

        Assert.Equal(
            ResourceAvailabilityStatus.Available,
            created.availabilityStatus);

        Assert.NotEqual(
            existing.resourceId,
            created.resourceId);
    }

    [Fact]
    public async Task CreateAsync_AllowsMultipleResourcesOfSameType()
    {
        var first = await _service.CreateAsync(
            ResourceType.Chair);

        var second = await _service.CreateAsync(
            ResourceType.Chair);

        Assert.Equal(2, _repository.Resources.Count);
        Assert.NotEqual(first.resourceId, second.resourceId);
        Assert.Equal(first.resourceType, second.resourceType);
    }

    [Fact]
    public async Task CreateAsync_NewResourceAppearsInGetAll()
    {
        var created = await _service.CreateAsync(
            ResourceType.Bed);

        var resources = await _service.GetAllAsync();

        Assert.Contains(created, resources);
    }

    [Fact]
    public async Task GetAllAsync_ReturnsAllResources()
    {
        var chair = CreateResource(1, ResourceType.Chair);
        var bed = CreateResource(2, ResourceType.Bed);

        _repository.Resources.AddRange(new[] { chair, bed });

        var result = await _service.GetAllAsync();

        Assert.Equal(2, result.Count);
        Assert.Contains(chair, result);
        Assert.Contains(bed, result);
    }

    [Fact]
    public async Task GetAllAsync_NoResources_ReturnsEmptyList()
    {
        var result = await _service.GetAllAsync();

        Assert.Empty(result);
    }

    [Fact]
    public async Task GetByIdAsync_ExistingResource_ReturnsResource()
    {
        var resource = CreateResource(5, ResourceType.Chair);

        _repository.Resources.Add(resource);

        var result = await _service.GetByIdAsync(
            new ResourceId(5));

        Assert.Same(resource, result);
    }

    [Fact]
    public async Task GetByIdAsync_UnknownResource_ReturnsNull()
    {
        var result = await _service.GetByIdAsync(
            new ResourceId(999));

        Assert.Null(result);
    }

    [Theory]
    [InlineData(ResourceType.Chair)]
    [InlineData(ResourceType.Bed)]
    public async Task GetAvailableResourcesByTypeAsync_ReturnsRepositoryResult(
        ResourceType resourceType)
    {
        var available = CreateResource(1, resourceType);

        _repository.AvailableResourcesResult =
            new[] { available };

        var result =
            await _service.GetAvailableResourcesByTypeAsync(
                resourceType);

        Assert.Single(result);
        Assert.Same(available, result[0]);

        Assert.Equal(
            resourceType,
            _repository.RequestedResourceType);
    }

    [Fact]
    public async Task GetAvailableResourcesByTypeAsync_NoAvailability_ReturnsEmpty()
    {
        var result =
            await _service.GetAvailableResourcesByTypeAsync(
                ResourceType.Chair);

        Assert.Empty(result);
    }

    [Fact]
    public async Task GetAllAsync_ForwardsCancellationToken()
    {
        using var cancellation = new CancellationTokenSource();

        await _service.GetAllAsync(cancellation.Token);

        Assert.Equal(
            cancellation.Token,
            _repository.LastCancellationToken);
    }

    [Fact]
    public async Task GetByIdAsync_ForwardsIdAndCancellationToken()
    {
        using var cancellation = new CancellationTokenSource();

        var resourceId = new ResourceId(25);

        await _service.GetByIdAsync(
            resourceId,
            cancellation.Token);

        Assert.Equal(
            resourceId,
            _repository.RequestedResourceId);

        Assert.Equal(
            cancellation.Token,
            _repository.LastCancellationToken);
    }

    [Fact]
    public async Task GetAvailableResourcesByTypeAsync_ForwardsCancellationToken()
    {
        using var cancellation = new CancellationTokenSource();

        await _service.GetAvailableResourcesByTypeAsync(
            ResourceType.Bed,
            cancellation.Token);

        Assert.Equal(
            cancellation.Token,
            _repository.LastCancellationToken);

        Assert.Equal(
            ResourceType.Bed,
            _repository.RequestedResourceType);
    }

    [Theory]
    [InlineData(
        ResourceAvailabilityStatus.Available,
        ResourceAvailabilityStatus.Unavailable)]
    [InlineData(
        ResourceAvailabilityStatus.Unavailable,
        ResourceAvailabilityStatus.Available)]
    public async Task UpdateAvailabilityAsync_ValidStatus_UpdatesResource(
        ResourceAvailabilityStatus originalStatus,
        ResourceAvailabilityStatus newStatus)
    {
        var resource = CreateResource(
            1,
            ResourceType.Chair,
            originalStatus);

        _repository.Resources.Add(resource);

        var result = await _service.UpdateAvailabilityAsync(
            resource.resourceId,
            newStatus);

        Assert.True(result);
        Assert.Equal(newStatus, resource.availabilityStatus);
    }

    [Fact]
    public async Task UpdateAvailabilityAsync_UnknownResource_ReturnsFalse()
    {
        var result = await _service.UpdateAvailabilityAsync(
            new ResourceId(999),
            ResourceAvailabilityStatus.Unavailable);

        Assert.False(result);
    }

    [Fact]
    public async Task UpdateAvailabilityAsync_InvalidStatus_ThrowsException()
    {
        await Assert.ThrowsAsync<ArgumentOutOfRangeException>(
            () => _service.UpdateAvailabilityAsync(
                new ResourceId(1),
                (ResourceAvailabilityStatus)99));

        Assert.Equal(0, _repository.UpdateCalls);
    }

    [Fact]
    public async Task UpdateAvailabilityAsync_ForwardsArguments()
    {
        using var cancellation = new CancellationTokenSource();

        var resourceId = new ResourceId(25);
        var status = ResourceAvailabilityStatus.Unavailable;

        _repository.Resources.Add(
            CreateResource(25, ResourceType.Bed));

        await _service.UpdateAvailabilityAsync(
            resourceId,
            status,
            cancellation.Token);

        Assert.Equal(
            resourceId,
            _repository.RequestedResourceId);

        Assert.Equal(
            status,
            _repository.RequestedAvailabilityStatus);

        Assert.Equal(
            cancellation.Token,
            _repository.LastCancellationToken);
    }

    [Fact]
    public async Task UpdateAvailabilityAsync_OnlyUpdatesSelectedResource()
    {
        var first = CreateResource(1, ResourceType.Chair);
        var second = CreateResource(2, ResourceType.Chair);

        _repository.Resources.AddRange(new[] { first, second });

        await _service.UpdateAvailabilityAsync(
            first.resourceId,
            ResourceAvailabilityStatus.Unavailable);

        Assert.Equal(
            ResourceAvailabilityStatus.Unavailable,
            first.availabilityStatus);

        Assert.Equal(
            ResourceAvailabilityStatus.Available,
            second.availabilityStatus);
    }

    private sealed class FakeResourceRepository
        : IResourceRepository
    {
        public List<ResourceModel> Resources { get; } = new();

        public IReadOnlyList<ResourceModel> AvailableResourcesResult
        { get; set; } = Array.Empty<ResourceModel>();

        public CancellationToken LastCancellationToken
        { get; private set; }

        public ResourceId? RequestedResourceId
        { get; private set; }

        public ResourceType? RequestedResourceType
        { get; private set; }

        public ResourceAvailabilityStatus? RequestedAvailabilityStatus
        { get; private set; }

        public int UpdateCalls { get; private set; }

        public int CreateCalls { get; private set; }

        public Task<ResourceModel> CreateAsync(
            ResourceModel resource,
            CancellationToken cancellationToken = default)
        {
            CreateCalls++;
            LastCancellationToken = cancellationToken;

            var nextId = Resources
                .Select(r => r.resourceId.Value)
                .DefaultIfEmpty(0u)
                .Max() + 1u;

            resource.resourceId = new ResourceId(nextId);

            Resources.Add(resource);

            return Task.FromResult(resource);
        }

        public Task<IReadOnlyList<ResourceModel>> GetAllAsync(
            CancellationToken cancellationToken = default)
        {
            LastCancellationToken = cancellationToken;

            return Task.FromResult<IReadOnlyList<ResourceModel>>(
                Resources);
        }

        public Task<ResourceModel?> GetByIdAsync(
            ResourceId resourceId,
            CancellationToken cancellationToken = default)
        {
            LastCancellationToken = cancellationToken;
            RequestedResourceId = resourceId;

            return Task.FromResult(
                Resources.FirstOrDefault(
                    resource => resource.resourceId == resourceId));
        }

        public Task<IReadOnlyList<ResourceModel>>
            GetAvailableResourcesByTypeAsynch(
                ResourceType resourceType,
                CancellationToken cancellationToken = default)
        {
            LastCancellationToken = cancellationToken;
            RequestedResourceType = resourceType;

            return Task.FromResult(AvailableResourcesResult);
        }

        public Task<bool> UpdateAvailabilityAsync(
            ResourceId resourceId,
            ResourceAvailabilityStatus availabilityStatus,
            CancellationToken cancellationToken = default)
        {
            UpdateCalls++;
            LastCancellationToken = cancellationToken;
            RequestedResourceId = resourceId;
            RequestedAvailabilityStatus = availabilityStatus;

            var resource = Resources.FirstOrDefault(
                r => r.resourceId == resourceId);

            if (resource is null)
            {
                return Task.FromResult(false);
            }

            resource.availabilityStatus = availabilityStatus;

            return Task.FromResult(true);
        }
    }
}
