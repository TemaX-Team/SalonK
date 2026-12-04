using System.Security.Claims;
using backend.Authorization;

namespace backend.Tests.Services;

public class DefaultClientRoleTransformationTests
{
    private readonly DefaultClientRoleTransformation _transformation = new();

    private static ClaimsPrincipal SignedIn(params Claim[] claims) =>
        new(new ClaimsIdentity(
            new[] { new Claim("sub", "auth0|maria") }.Concat(claims),
            authenticationType: "Test"));

    [Fact]
    public async Task SignedInUserWithoutRole_BecomesClient()
    {
        var result = await _transformation.TransformAsync(SignedIn());

        Assert.True(result.IsInRole(Roles.Client));
    }

    [Theory]
    [InlineData(Roles.Owner)]
    [InlineData(Roles.Artist)]
    public async Task UserWithAnotherRole_IsNotMadeClient(string role)
    {
        var result = await _transformation.TransformAsync(
            SignedIn(new Claim(ClaimTypes.Role, role)));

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
        var original = SignedIn();

        await _transformation.TransformAsync(original);

        Assert.False(original.IsInRole(Roles.Client));
    }
}
