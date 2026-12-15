using System.ComponentModel.DataAnnotations;
using backend.Models.ArtistResourceRental.Resource;

namespace backend.DTOs.AppointmentBooking.Services;

/// <summary>
/// Add Service: what the Owner sends to create a service (Figure 5-11, with the
/// approved FR/EN name and description). Lengths match the Services table.
/// Duration is in minutes (decision D7), in 15-minute steps, from 15 minutes to one day. Price is in dollars
/// with at most two decimals, within the column's precision (10, 2).
/// Resource types are sent as their numbers (Chair = 0, Bed = 1).
/// WaiverIds are the waivers a client must sign for the service (Assign waiver to service).
/// </summary>
public sealed class CreateServiceDTO : IValidatableObject
{
    public const int MaxNameLength = 150;
    public const int MaxDescriptionLength = 2000;
    public const int DurationStepMinutes = 15;
    public const int MaxDurationMinutes = 1440;
    public const double MaxPrice = 99_999_999.99;

    [Required]
    [MaxLength(MaxNameLength)]
    public string NameFr { get; set; } = string.Empty;

    [Required]
    [MaxLength(MaxNameLength)]
    public string NameEn { get; set; } = string.Empty;

    [MaxLength(MaxDescriptionLength)]
    public string? DescriptionFr { get; set; }

    [MaxLength(MaxDescriptionLength)]
    public string? DescriptionEn { get; set; }

    [Range(DurationStepMinutes, MaxDurationMinutes)]
    public int Duration { get; set; }

    [Range(0, MaxPrice)]
    public decimal Price { get; set; }

    public List<ResourceType> ResourcesNeeded { get; set; } = new();

    public List<uint> WaiverIds { get; set; } = new();

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Duration % DurationStepMinutes != 0)
        {
            yield return new ValidationResult(
                "The duration must be in 15-minute steps.",
                [nameof(Duration)]);
        }

        if (decimal.Round(Price, 2) != Price)
        {
            yield return new ValidationResult(
                "The price can have at most two decimals.",
                [nameof(Price)]);
        }

        if (ResourcesNeeded?.Any(type => !Enum.IsDefined(type)) == true)
        {
            yield return new ValidationResult(
                "Unknown resource type.",
                [nameof(ResourcesNeeded)]);
        }
    }
}
