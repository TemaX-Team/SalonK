using System.Security.Claims;
using backend.Authorization;
using backend.Models.ArtistResourceRental.Artist;
using backend.Services.ArtistResourceRental.Artist;
using backend.Tests.TestDoubles;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Unit;

/// <summary>
/// SLK-64 Authorize artist: ArtistApprovalFilter lets an Artist through only once
/// the owner has approved their account (AC: "The artist cannot view anything on
/// the app until approved").
/// </summary>
public class ArtistApprovalFilterTests
{
    private readonly ArtistApprovalFilter _sut = new();
    private static IServiceProvider _services = null!;

    public ArtistApprovalFilterTests()
    {
        var repository = new TestArtistRepository();
        repository.Artists.Add(new Artist
        {
            ArtistId = new ArtistId(1),
            Name = "Pending Artist",
            Email = "pending@example.com",
            AuthUserId = "auth0|pending",
            IsAuthorized = false,
        });
        repository.Artists.Add(new Artist
        {
            ArtistId = new ArtistId(2),
            Name = "Approved Artist",
            Email = "approved@example.com",
            AuthUserId = "auth0|approved",
            IsAuthorized = true,
        });

        _services = new ServiceCollection()
            .AddSingleton<IArtistService>(new ArtistService(repository))
            .BuildServiceProvider();
    }

    [Fact]
    public async Task PendingArtist_IsRefused()
    {
        var context = Context(Roles.Artist, "auth0|pending");

        await _sut.OnAuthorizationAsync(context);

        AssertRefused(context);
    }

    [Fact]
    public async Task ArtistWithoutAnAccount_IsRefused()
    {
        var context = Context(Roles.Artist, "auth0|unknown");

        await _sut.OnAuthorizationAsync(context);

        AssertRefused(context);
    }

    [Fact]
    public async Task ApprovedArtist_IsLetThrough()
    {
        var context = Context(Roles.Artist, "auth0|approved");

        await _sut.OnAuthorizationAsync(context);

        Assert.Null(context.Result);
    }

    [Fact]
    public async Task PendingArtist_IsLetThrough_WhereAllowed()
    {
        var context = Context(Roles.Artist, "auth0|pending", new AllowUnapprovedArtistAttribute());

        await _sut.OnAuthorizationAsync(context);

        Assert.Null(context.Result);
    }

    // Public pages (services catalogue) stay visible: anyone can see them signed out anyway.
    [Fact]
    public async Task PendingArtist_IsLetThrough_OnPublicEndpoints()
    {
        var context = Context(Roles.Artist, "auth0|pending", new AllowAnonymousAttribute());

        await _sut.OnAuthorizationAsync(context);

        Assert.Null(context.Result);
    }

    [Theory]
    [InlineData(Roles.Owner)]
    [InlineData(Roles.Client)]
    public async Task OtherRoles_AreNotAffected(string role)
    {
        var context = Context(role, "auth0|pending");

        await _sut.OnAuthorizationAsync(context);

        Assert.Null(context.Result);
    }

    [Fact]
    public async Task SignedOutVisitor_IsLeftToAuthorize()
    {
        var context = Context(role: null, sub: null);

        await _sut.OnAuthorizationAsync(context);

        Assert.Null(context.Result);
    }

    private static AuthorizationFilterContext Context(string? role, string? sub, params object[] metadata)
    {
        var identity = role is null
            ? new ClaimsIdentity()
            : new ClaimsIdentity(
                [new Claim(ClaimTypes.NameIdentifier, sub ?? string.Empty), new Claim(ClaimTypes.Role, role)],
                "Test");

        var http = new DefaultHttpContext
        {
            User = new ClaimsPrincipal(identity),
            RequestServices = _services,
        };
        var action = new ActionDescriptor { EndpointMetadata = metadata.ToList() };

        return new AuthorizationFilterContext(
            new ActionContext(http, new RouteData(), action),
            new List<IFilterMetadata>());
    }

    private static void AssertRefused(AuthorizationFilterContext context)
    {
        var result = Assert.IsType<ObjectResult>(context.Result);
        Assert.Equal(StatusCodes.Status403Forbidden, result.StatusCode);
        var code = result.Value!.GetType().GetProperty("code")!.GetValue(result.Value);
        Assert.Equal(ErrorCodes.ArtistNotAuthorized, code);
    }
}
