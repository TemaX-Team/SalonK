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
    }
}