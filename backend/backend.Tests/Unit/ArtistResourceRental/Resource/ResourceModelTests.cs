using backend.Models.ArtistResourceRental.Resource;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;

namespace backend.Tests.Unit.ArtistResourceRental.Resource;

public class ResourceModelTests
{
    [Theory]
    [InlineData(ResourceAvailabilityStatus.Available, true)]
    [InlineData(ResourceAvailabilityStatus.Unavailable, false)]
    public void IsAvailable_ReturnsExpectedResult(
        ResourceAvailabilityStatus status,
        bool expected)
    {
        var resource = new ResourceModel
        {
            resourceId = new ResourceId(1),
            resourceType = ResourceType.Chair,
            availabilityStatus = status
        };

        Assert.Equal(expected, resource.IsAvailable());
    }

    [Fact]
    public void IsAvailable_ReflectsAvailabilityChanges()
    {
        var resource = new ResourceModel
        {
            availabilityStatus =
                ResourceAvailabilityStatus.Available
        };

        Assert.True(resource.IsAvailable());

        resource.availabilityStatus =
            ResourceAvailabilityStatus.Unavailable;

        Assert.False(resource.IsAvailable());

        resource.availabilityStatus =
            ResourceAvailabilityStatus.Available;

        Assert.True(resource.IsAvailable());
    }
}