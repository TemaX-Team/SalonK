using System.Security.Claims;
using backend.Authorization;

namespace backend.Tests.Services;

public class AccountTypeRoleTransformationTests
{
    private readonly AccountTypeRoleTransformation _transformation = new();

    private static ClaimsPrincipal SignedIn(params Claim[] claims) =>
        new(new ClaimsIdentity(
            new[] { new Claim("sub", "auth0|maria") }.Concat(claims),
            authenticationType: "Test"));

    private static Claim AccountType(string value) =>
        new(AccountTypeRoleTransformation.AccountTypeClaim, value);

    [Theory]
    [InlineData("client")]
    [InlineData("CLIENT")]
    public async Task ClientAccount_BecomesClient(string accountType)
    {
        var result = await _transformation.TransformAsync(SignedIn(AccountType(accountType)));

        Assert.True(result.IsInRole(Roles.Client));
        Assert.False(result.IsInRole(Roles.Artist));
    }

    [Theory]
    [InlineData("artist")]
    [InlineData("Artist")]
    public async Task ArtistAccount_BecomesArtist_NotClient(string accountType)
    {
        var result = await _transformation.TransformAsync(SignedIn(AccountType(accountType)));

        Assert.True(result.IsInRole(Roles.Artist));
        Assert.False(result.IsInRole(Roles.Client));
    }

    [Theory]
    [InlineData("owner")]
    [InlineData("Owner")]
    public async Task OwnerAccount_BecomesOwner_NotClient(string accountType)
    {
        var result = await _transformation.TransformAsync(SignedIn(AccountType(accountType)));

        Assert.True(result.IsInRole(Roles.Owner));
        Assert.False(result.IsInRole(Roles.Client));
    }

    [Fact]
    public async Task UserWithoutAccountType_BecomesClient()
    {
        var result = await _transformation.TransformAsync(SignedIn());

        Assert.True(result.IsInRole(Roles.Client));
    }

    [Theory]
    [InlineData(Roles.Owner)]
    [InlineData(Roles.Artist)]
    public async Task UserWithARoleClaim_IsLeftAlone(string role)
    {
        var result = await _transformation.TransformAsync(
            SignedIn(new Claim(ClaimTypes.Role, role), AccountType("client")));

        Assert.True(result.IsInRole(role));
        Assert.False(result.IsInRole(Roles.Client));
    }

    [Fact]
    public async Task ShortRoleClaim_CountsAsARole()
    {
        var result = await _transformation.TransformAsync(
            SignedIn(new Claim("role", Roles.Owner)));

        Assert.False(result.IsInRole(Roles.Client));
    }

    [Fact]
    public async Task AnonymousUser_IsUnchanged()
    {
        var anonymous = new ClaimsPrincipal(new ClaimsIdentity());

        var result = await _transformation.TransformAsync(anonymous);

        Assert.False(result.IsInRole(Roles.Client));
    }

    [Fact]
    public async Task RunningTwice_AddsTheRoleOnce()
    {
        var once = await _transformation.TransformAsync(SignedIn());
        var twice = await _transformation.TransformAsync(once);

        Assert.Single(twice.FindAll(((ClaimsIdentity)twice.Identity!).RoleClaimType));
    }

    [Fact]
    public async Task OriginalPrincipal_IsNotModified()
    {
        var original = SignedIn(AccountType("artist"));

        await _transformation.TransformAsync(original);

        Assert.False(original.IsInRole(Roles.Artist));
    }
}
