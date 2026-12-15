using System.Security.AccessControl;

namespace backend.Models.ArtistResourceRental.Resource
{
    public class Resource
    {
        public ResourceId resourceId { get; set; }

        public ResourceType resourceType { get; set; }

        public ResourceAvailabilityStatus availabilityStatus { get; set; }
        public bool IsAvailable()
        {
            return availabilityStatus == ResourceAvailabilityStatus.Available;
        }
    }
}

    
