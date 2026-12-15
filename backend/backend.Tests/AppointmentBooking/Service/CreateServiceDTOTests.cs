using System.ComponentModel.DataAnnotations;
using backend.DTOs.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Resource;

namespace backend.Tests.Unit;

/// <summary>
/// Add Service: what the owner must give for a new service. The API rejects
/// anything that fails these rules with 400 before ServiceService runs.
/// </summary>
public class CreateServiceDTOTests
{
    [Fact]
    public void ValidRequest_PassesValidation()
    {
        Assert.Empty(Validate(Valid()));
    }

    [Fact]
    public void ValidRequest_WithoutDescriptionsOrResources_PassesValidation()
    {
        var request = Valid();
        request.DescriptionFr = null;
        request.DescriptionEn = null;
        request.ResourcesNeeded = [];

        Assert.Empty(Validate(request));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void BlankFrenchName_FailsValidation(string name)
    {
        var request = Valid();
        request.NameFr = name;

        AssertInvalid(request, nameof(CreateServiceDTO.NameFr));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void BlankEnglishName_FailsValidation(string name)
    {
        var request = Valid();
        request.NameEn = name;

        AssertInvalid(request, nameof(CreateServiceDTO.NameEn));
    }

    [Fact]
    public void NamesLongerThan150Characters_FailValidation()
    {
        var request = Valid();
        request.NameFr = new string('a', 151);
        request.NameEn = new string('a', 151);

        var errors = Validate(request);

        Assert.Contains(errors, e => e.MemberNames.Contains(nameof(CreateServiceDTO.NameFr)));
        Assert.Contains(errors, e => e.MemberNames.Contains(nameof(CreateServiceDTO.NameEn)));
    }

    [Fact]
    public void NamesOf150Characters_PassValidation()
    {
        var request = Valid();
        request.NameFr = new string('a', 150);
        request.NameEn = new string('a', 150);

        Assert.Empty(Validate(request));
    }

    [Fact]
    public void DescriptionsLongerThan2000Characters_FailValidation()
    {
        var request = Valid();
        request.DescriptionFr = new string('a', 2001);
        request.DescriptionEn = new string('a', 2001);

        var errors = Validate(request);

        Assert.Contains(errors, e => e.MemberNames.Contains(nameof(CreateServiceDTO.DescriptionFr)));
        Assert.Contains(errors, e => e.MemberNames.Contains(nameof(CreateServiceDTO.DescriptionEn)));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-15)]
    [InlineData(1)]
    [InlineData(10)]
    [InlineData(1441)]
    [InlineData(1455)]
    public void DurationOutside15MinutesToOneDay_FailsValidation(int minutes)
    {
        var request = Valid();
        request.Duration = minutes;

        AssertInvalid(request, nameof(CreateServiceDTO.Duration));
    }

    // Durations go in 15-minute steps, like the salon's schedule.
    [Theory]
    [InlineData(20)]
    [InlineData(50)]
    [InlineData(61)]
    [InlineData(1439)]
    public void DurationNotInFifteenMinuteSteps_FailsValidation(int minutes)
    {
        var request = Valid();
        request.Duration = minutes;

        AssertInvalid(request, nameof(CreateServiceDTO.Duration));
    }

    [Theory]
    [InlineData(15)]
    [InlineData(45)]
    [InlineData(90)]
    [InlineData(1440)]
    public void DurationInFifteenMinuteSteps_PassesValidation(int minutes)
    {
        var request = Valid();
        request.Duration = minutes;

        Assert.Empty(Validate(request));
    }

    [Fact]
    public void NegativePrice_FailsValidation()
    {
        var request = Valid();
        request.Price = -0.01m;

        AssertInvalid(request, nameof(CreateServiceDTO.Price));
    }

    [Fact]
    public void PriceAboveTheStoredMaximum_FailsValidation()
    {
        var request = Valid();
        request.Price = 100_000_000m;

        AssertInvalid(request, nameof(CreateServiceDTO.Price));
    }

    [Theory]
    [InlineData("0")]
    [InlineData("45.5")]
    [InlineData("99999999.99")]
    public void PriceWithinRangeAndCents_PassesValidation(string price)
    {
        var request = Valid();
        request.Price = decimal.Parse(price, System.Globalization.CultureInfo.InvariantCulture);

        Assert.Empty(Validate(request));
    }

    [Fact]
    public void PriceWithFractionsOfACent_FailsValidation()
    {
        var request = Valid();
        request.Price = 45.555m;

        AssertInvalid(request, nameof(CreateServiceDTO.Price));
    }

    [Fact]
    public void UnknownResourceType_FailsValidation()
    {
        var request = Valid();
        request.ResourcesNeeded = [ResourceType.Chair, (ResourceType)99];

        AssertInvalid(request, nameof(CreateServiceDTO.ResourcesNeeded));
    }

    [Fact]
    public void MissingResourceList_PassesValidation()
    {
        var request = Valid();
        request.ResourcesNeeded = null!;

        Assert.Empty(Validate(request));
    }

    private static CreateServiceDTO Valid() => new()
    {
        NameFr = "Maquillage",
        NameEn = "Makeup",
        DescriptionFr = "Maquillage complet",
        DescriptionEn = "Full makeup",
        Duration = 60,
        Price = 45.50m,
        ResourcesNeeded = [ResourceType.Chair],
    };

    private static List<ValidationResult> Validate(CreateServiceDTO request)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(request, new ValidationContext(request), results, validateAllProperties: true);
        return results;
    }

    private static void AssertInvalid(CreateServiceDTO request, string member)
    {
        var errors = Validate(request);
        Assert.Contains(errors, e => e.MemberNames.Contains(member));
    }
}
