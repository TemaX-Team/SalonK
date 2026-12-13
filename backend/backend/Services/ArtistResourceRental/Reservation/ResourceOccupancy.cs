using backend.Models.ArtistResourceRental.Resource;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;

namespace backend.Services.ArtistResourceRental.Reservation;

/// <summary>When a chair/bed is in use (an active artist reservation or an appointment).</summary>
public sealed record ResourceUse(ResourceId ResourceId, DateTimeOffset Start, DateTimeOffset End);

/// <summary>
/// The chairs/beds and when each is in use over a period (SLK-27): lets booking
/// find a free one without reading the reservation tables itself.
/// </summary>
public sealed record ResourceOccupancy(IReadOnlyList<ResourceModel> Resources, IReadOnlyList<ResourceUse> Uses)
{
    public static readonly ResourceOccupancy None =
        new(Array.Empty<ResourceModel>(), Array.Empty<ResourceUse>());

    /// <summary>
    /// One free resource of each type over [start, end), lowest id first;
    /// null when one of the types has nothing free.
    /// </summary>
    public List<ResourceModel>? FindFree(
        IEnumerable<ResourceType> neededTypes,
        DateTimeOffset start,
        DateTimeOffset end)
    {
        var picked = new List<ResourceModel>();

        foreach (var type in neededTypes)
        {
            var free = Resources
                .Where(r =>
                    r.resourceType == type &&
                    r.availabilityStatus == ResourceAvailabilityStatus.Available &&
                    !Uses.Any(u => u.ResourceId == r.resourceId && u.Start < end && u.End > start))
                .OrderBy(r => r.resourceId.Value)
                .FirstOrDefault();

            if (free is null)
            {
                return null;
            }

            picked.Add(free);
        }

        return picked;
    }
}
