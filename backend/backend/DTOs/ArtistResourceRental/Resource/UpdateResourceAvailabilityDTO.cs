using System.ComponentModel.DataAnnotations;
using backend.Models.ArtistResourceRental.Resource;

namespace backend.DTOs.ArtistResourceRental.Resource;

public class UpdateResourceAvailabilityDTO
{
    [Required]
    [EnumDataType(typeof(ResourceAvailabilityStatus))]
    public ResourceAvailabilityStatus? AvailabilityStatus
    {
        get;
        set;
    }
}