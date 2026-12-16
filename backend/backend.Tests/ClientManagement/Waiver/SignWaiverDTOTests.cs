using System.ComponentModel.DataAnnotations;
using backend.DTOs.ClientManagement.Waivers;

namespace backend.Tests.Unit;

/// <summary>
/// Fill out waiver: what a client must give to sign a waiver electronically.
/// The API rejects a request missing any of it with 400 before WaiverSignatureService runs,
/// so a waiver can never be signed with information missing.
/// </summary>
public class SignWaiverDTOTests
{
    [Fact]
    public void ValidRequest_PassesValidation()
    {
        Assert.Empty(Validate(Valid()));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void BlankSignedName_FailsValidation(string name)
    {
        var request = Valid();
        request.SignedName = name;

        AssertInvalid(request, nameof(SignWaiverDTO.SignedName));
    }

    [Fact]
    public void SignedNameAtItsLimit_PassesButOneMoreCharacterFails()
    {
        var atLimit = Valid();
        atLimit.SignedName = new string('a', SignWaiverDTO.MaxSignedNameLength);
        var tooLong = Valid();
        tooLong.SignedName = new string('a', SignWaiverDTO.MaxSignedNameLength + 1);

        Assert.Empty(Validate(atLimit));
        AssertInvalid(tooLong, nameof(SignWaiverDTO.SignedName));
    }

    [Fact]
    public void NotAgreeing_FailsValidation()
    {
        var request = Valid();
        request.Agreed = false;

        AssertInvalid(request, nameof(SignWaiverDTO.Agreed));
    }

    [Fact]
    public void MissingWaiverOrVersion_FailsValidation()
    {
        var request = Valid();
        request.WaiverId = 0;
        request.WaiverVersionId = 0;

        AssertInvalid(request, nameof(SignWaiverDTO.WaiverId));
        AssertInvalid(request, nameof(SignWaiverDTO.WaiverVersionId));
    }

    [Theory]
    [InlineData("fr")]
    [InlineData("en")]
    public void FrenchOrEnglish_PassesValidation(string language)
    {
        var request = Valid();
        request.Language = language;

        Assert.Empty(Validate(request));
    }

    // The language the client read the waiver in is kept with the signature.
    [Theory]
    [InlineData("")]
    [InlineData("es")]
    [InlineData("FR")]
    [InlineData("fr-CA")]
    public void AnyOtherLanguage_FailsValidation(string language)
    {
        var request = Valid();
        request.Language = language;

        AssertInvalid(request, nameof(SignWaiverDTO.Language));
    }

    [Fact]
    public void SignedNameLimit_MatchesTheWaiverSignaturesTable()
    {
        Assert.Equal(150, SignWaiverDTO.MaxSignedNameLength);
    }

    private static SignWaiverDTO Valid() => new()
    {
        WaiverId = 1,
        WaiverVersionId = 11,
        SignedName = "Maria Garcia",
        Agreed = true,
        Language = "fr",
    };

    private static List<ValidationResult> Validate(SignWaiverDTO request)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(request, new ValidationContext(request), results, validateAllProperties: true);
        return results;
    }

    private static void AssertInvalid(SignWaiverDTO request, string field) =>
        Assert.Contains(Validate(request), result => result.MemberNames.Contains(field));
}
