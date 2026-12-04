using System.Security.Claims;

namespace backend.Authorization;

public static class ClaimsPrincipalExtensions
{
    /// <summary>
    /// The signed-in user's id: the "sub" claim from Auth0, or NameIdentifier
    /// when inbound claim mapping is on.
    /// </summary>
    public static string? GetAuthUserId(this ClaimsPrincipal user) =>
        user.FindFirst("sub")?.Value
        ?? user.FindFirst(ClaimTypes.NameIdentifier)?.Value;
}
