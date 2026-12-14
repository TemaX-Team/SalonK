using System.ComponentModel.DataAnnotations;

namespace backend.DTOs.AppointmentBooking.Scheduling;

/// <summary>
/// SLK-34 Manage appointment availability: what the Owner sends to block a date
/// or a date range. Without an EndDate, only StartDate is blocked. ConfirmOverlap
/// is sent once the Owner has seen the warning about appointments in the period
/// (those appointments are never cancelled automatically).
/// </summary>
public sealed class CreateBlockedPeriodDTO : IValidatableObject
{
    public const int MaxReasonLength = 500;
    public const int MaxDays = 366;

    [Required]
    public DateOnly? StartDate { get; set; }

    public DateOnly? EndDate { get; set; }

    [MaxLength(MaxReasonLength)]
    public string? Reason { get; set; }

    public bool ConfirmOverlap { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (StartDate is null || EndDate is null)
        {
            yield break;
        }

        if (EndDate.Value < StartDate.Value)
        {
            yield return new ValidationResult(
                "The end date cannot be before the start date.",
                [nameof(EndDate)]);
        }
        else if (EndDate.Value.DayNumber - StartDate.Value.DayNumber + 1 > MaxDays)
        {
            yield return new ValidationResult(
                $"A blocked period can be at most {MaxDays} days.",
                [nameof(EndDate)]);
        }
    }
}
