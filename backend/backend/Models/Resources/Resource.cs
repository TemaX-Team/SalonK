namespace backend.Models.Resources;

/// <summary>A chair or bed that artists can reserve (DDD: Resource aggregate).</summary>
public class Resource
{
    public ResourceId ResourceId { get; set; }

    public string Name { get; set; } = string.Empty;

    public ResourceType Type { get; set; }

    public ResourceAvailabilityStatus AvailabilityStatus { get; set; }
        = ResourceAvailabilityStatus.Available;
}
