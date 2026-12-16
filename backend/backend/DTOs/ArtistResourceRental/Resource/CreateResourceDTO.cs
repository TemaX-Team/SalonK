using System.ComponentModel.DataAnnotations;
using backend.Models.ArtistResourceRental.Resource;

namespace backend.DTOs.ArtistResourceRental.Resource;

public class CreateResourceDTO
{
    [Required]
    public ResourceType? ResourceType { get; set; }
}