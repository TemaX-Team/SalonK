using System.ComponentModel.DataAnnotations;
using backend.DTOs.ClientManagement.Waivers;

namespace backend.Tests.Unit;

/// <summary>
/// Fill out waiver: what a client must give to sign a waiver electronically.
/// The API rejects a request missing any of it with 400 before WaiverService runs,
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
    public void BlankSignature_FailsValidation(string name)
    {
        var request = Valid();
        request.Signature = name;

        AssertInvalid(request, nameof(SignWaiverDTO.Signature));
    }

    [Fact]
    public void SignatureAtItsLimit_PassesButOneMoreCharacterFails()
    {
        var atLimit = Valid();
        atLimit.Signature = new string('a', SignWaiverDTO.MaxSignatureLength);
        var tooLong = Valid();
        tooLong.Signature = new string('a', SignWaiverDTO.MaxSignatureLength + 1);

        Assert.Empty(Validate(atLimit));
        AssertInvalid(tooLong, nameof(SignWaiverDTO.Signature));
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
        request.TemplateVersion = 0;

        AssertInvalid(request, nameof(SignWaiverDTO.WaiverId));
        AssertInvalid(request, nameof(SignWaiverDTO.TemplateVersion));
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

    // The language the client read the waiver in is kept with the signed waiver.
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
    public void SignatureLimit_MatchesTheSignedWaiversTable()
    {
        Assert.Equal(150, SignWaiverDTO.MaxSignatureLength);
    }

    private static SignWaiverDTO Valid() => new()
    {
        WaiverId = 1,
        TemplateVersion = 1,
        Signature = "Maria Garcia",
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
