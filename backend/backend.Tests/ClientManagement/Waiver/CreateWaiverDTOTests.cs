using System.ComponentModel.DataAnnotations;
using backend.DTOs.ClientManagement.Waivers;

namespace backend.Tests.Unit;

/// <summary>
/// Add a waiver, or save a new version of one: what the owner must give.
/// The API rejects anything that fails these rules with 400 before WaiverService runs.
/// </summary>
public class CreateWaiverDTOTests
{
    [Fact]
    public void ValidRequest_PassesValidation()
    {
        Assert.Empty(Validate(Valid()));
    }

    [Theory]
    [InlineData(nameof(CreateWaiverDTO.TitleFr), "")]
    [InlineData(nameof(CreateWaiverDTO.TitleFr), "   ")]
    [InlineData(nameof(CreateWaiverDTO.TitleEn), "")]
    [InlineData(nameof(CreateWaiverDTO.BodyFr), "")]
    [InlineData(nameof(CreateWaiverDTO.BodyFr), "  ")]
    [InlineData(nameof(CreateWaiverDTO.BodyEn), "")]
    public void BlankRequiredText_FailsValidation(string field, string value)
    {
        var request = Valid();
        typeof(CreateWaiverDTO).GetProperty(field)!.SetValue(request, value);

        AssertInvalid(request, field);
    }

    [Theory]
    [InlineData(nameof(CreateWaiverDTO.TitleFr), CreateWaiverDTO.MaxTitleLength)]
    [InlineData(nameof(CreateWaiverDTO.TitleEn), CreateWaiverDTO.MaxTitleLength)]
    [InlineData(nameof(CreateWaiverDTO.BodyFr), CreateWaiverDTO.MaxBodyLength)]
    [InlineData(nameof(CreateWaiverDTO.BodyEn), CreateWaiverDTO.MaxBodyLength)]
    public void TextAtItsLimit_PassesButOneMoreCharacterFails(string field, int limit)
    {
        var property = typeof(CreateWaiverDTO).GetProperty(field)!;
        var atLimit = Valid();
        property.SetValue(atLimit, new string('a', limit));
        var tooLong = Valid();
        property.SetValue(tooLong, new string('a', limit + 1));

        Assert.Empty(Validate(atLimit));
        AssertInvalid(tooLong, field);
    }

    [Fact]
    public void Limits_MatchTheWaiverVersionsTable()
    {
        Assert.Equal(150, CreateWaiverDTO.MaxTitleLength);
        Assert.Equal(20000, CreateWaiverDTO.MaxBodyLength);
    }

    private static CreateWaiverDTO Valid() => new()
    {
        TitleFr = "Extensions de cils",
        TitleEn = "Eyelash extensions",
        BodyFr = "Je comprends les risques.",
        BodyEn = "I understand the risks.",
    };

    private static List<ValidationResult> Validate(CreateWaiverDTO request)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(request, new ValidationContext(request), results, validateAllProperties: true);
        return results;
    }

    private static void AssertInvalid(CreateWaiverDTO request, string field) =>
        Assert.Contains(Validate(request), result => result.MemberNames.Contains(field));
}
