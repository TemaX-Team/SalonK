using backend.Services.ArtistResourceRental.Artist;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Authorization;

/// <summary>
/// SLK-64 Authorize artist: an Artist cannot use the app until the owner approves
/// their account. Runs on every controller action after [Authorize]: a signed-in
/// Artist whose account is missing or not approved gets 403 { code: ARTIST_NOT_AUTHORIZED },
/// unless the endpoint has [AllowUnapprovedArtist] or is public ([AllowAnonymous], e.g. the
/// services catalogue, which anyone can see anyway). Owners and clients are not affected.
/// Checked against the database on each request, so approving or removing the approval
/// takes effect right away. The artist service is only resolved when an Artist is
/// actually checked, so requests from everyone else never touch the database.
/// </summary>
public sealed class ArtistApprovalFilter : IAsyncAuthorizationFilter
{
    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        var user = context.HttpContext.User;

        if (user.Identity?.IsAuthenticated != true ||
            !user.IsInRole(Roles.Artist) ||
            user.IsInRole(Roles.Owner))
        {
            return;
        }

        var metadata = context.ActionDescriptor.EndpointMetadata;
        if (metadata.OfType<AllowUnapprovedArtistAttribute>().Any() ||
            metadata.OfType<IAllowAnonymous>().Any())
        {
            return;
        }

        var artistService = context.HttpContext.RequestServices.GetRequiredService<IArtistService>();
        var authUserId = user.GetAuthUserId();
        var artist = string.IsNullOrWhiteSpace(authUserId)
            ? null
            : await artistService.GetByAuthUserIdAsync(authUserId, context.HttpContext.RequestAborted);

        if (artist is { IsAuthorized: true })
        {
            return;
        }

        context.Result = new ObjectResult(new { code = ErrorCodes.ArtistNotAuthorized })
        {
            StatusCode = StatusCodes.Status403Forbidden,
        };
    }
}
