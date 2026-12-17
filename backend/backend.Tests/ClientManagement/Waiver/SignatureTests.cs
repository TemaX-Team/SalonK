using backend.Models.ClientManagement.Waivers;

namespace backend.Tests.Unit;

/// <summary>
/// The Signature value object of a signed waiver (signatureData in the DDD): the
/// full name the client typed. A blank or too long signature cannot exist.
/// </summary>
public class SignatureTests
{
    [Fact]
    public void KeepsTheTypedName()
    {
        Assert.Equal("Maria Garcia", new Signature("Maria Garcia").SignatureData);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void ABlankSignature_IsRefused(string? signatureData)
    {
        Assert.Throws<ArgumentException>(() => new Signature(signatureData!));
    }

    [Fact]
    public void ASignatureAtItsLimit_IsKept_ButOneMoreCharacterIsRefused()
    {
        Assert.Equal(150, Signature.MaxLength);
        Assert.Equal(150, new Signature(new string('a', 150)).SignatureData.Length);
        Assert.Throws<ArgumentOutOfRangeException>(() => new Signature(new string('a', 151)));
    }

    [Fact]
    public void TheSameName_IsTheSameSignature()
    {
        Assert.Equal(new Signature("Maria Garcia"), new Signature("Maria Garcia"));
    }
}
