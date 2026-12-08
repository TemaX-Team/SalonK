using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Authorization.Policy;

namespace backend.Authorization;

/// <summary>
/// Adds a JSON body with an error code to every 401 and 403 from the
/// authorization middleware, so the frontend can show a translated message.
/// </summary>
public sealed class JsonAuthorizationResultHandler : IAuthorizationMiddlewareResultHandler
{
    private readonly AuthorizationMiddlewareResultHandler _defaultHandler = new();

    public async Task HandleAsync(
        RequestDelegate next,
        HttpContext context,
        AuthorizationPolicy policy,
        PolicyAuthorizationResult authorizeResult)
    {
        if (authorizeResult.Challenged)
        {
            await context.ChallengeAsync();
            await context.Response.WriteAsJsonAsync(new { code = ErrorCodes.NotAuthenticated });
            return;
        }

        if (authorizeResult.Forbidden)
        {
            await context.ForbidAsync();
            await context.Response.WriteAsJsonAsync(new { code = ErrorCodes.AccessDenied });
            return;
        }

        await _defaultHandler.HandleAsync(next, context, policy, authorizeResult);
    }
}
