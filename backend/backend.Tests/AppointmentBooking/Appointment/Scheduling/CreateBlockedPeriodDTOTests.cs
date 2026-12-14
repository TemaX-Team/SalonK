using System.ComponentModel.DataAnnotations;
using backend.DTOs.AppointmentBooking.Scheduling;

namespace backend.Tests.Unit;

/// <summary>SLK-34: the request rules checked before anything is stored (AC6).</summary>
public class CreateBlockedPeriodDTOTests
{
    [Fact]
    public void SingleDate_IsValid()
    {
        Assert.Empty(Validate(new CreateBlockedPeriodDTO { StartDate = new DateOnly(2031, 1, 5) }));
    }

    [Fact]
    public void Range_IsValid()
    {
        Assert.Empty(Validate(new CreateBlockedPeriodDTO
        {
            StartDate = new DateOnly(2031, 1, 5),
            EndDate = new DateOnly(2031, 1, 9),
            Reason = "Vacances",
        }));
    }

    [Fact]
    public void MissingStartDate_IsInvalid()
    {
        var errors = Validate(new CreateBlockedPeriodDTO { EndDate = new DateOnly(2031, 1, 9) });

        Assert.Contains(errors, e => e.MemberNames.Contains(nameof(CreateBlockedPeriodDTO.StartDate)));
    }

    [Fact]
    public void EndBeforeStart_IsInvalid()
    {
        var errors = Validate(new CreateBlockedPeriodDTO
        {
            StartDate = new DateOnly(2031, 1, 9),
            EndDate = new DateOnly(2031, 1, 5),
        });

        Assert.Contains(errors, e => e.MemberNames.Contains(nameof(CreateBlockedPeriodDTO.EndDate)));
    }

    [Fact]
    public void LongerThanAYear_IsInvalid()
    {
        var start = new DateOnly(2031, 1, 1);

        Assert.Empty(Validate(new CreateBlockedPeriodDTO { StartDate = start, EndDate = start.AddDays(CreateBlockedPeriodDTO.MaxDays - 1) }));
        Assert.NotEmpty(Validate(new CreateBlockedPeriodDTO { StartDate = start, EndDate = start.AddDays(CreateBlockedPeriodDTO.MaxDays) }));
    }

    [Fact]
    public void ReasonTooLong_IsInvalid()
    {
        var errors = Validate(new CreateBlockedPeriodDTO
        {
            StartDate = new DateOnly(2031, 1, 5),
            Reason = new string('a', CreateBlockedPeriodDTO.MaxReasonLength + 1),
        });

        Assert.Contains(errors, e => e.MemberNames.Contains(nameof(CreateBlockedPeriodDTO.Reason)));
    }

    private static List<ValidationResult> Validate(CreateBlockedPeriodDTO request)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(request, new ValidationContext(request), results, validateAllProperties: true);
        return results;
    }
}
