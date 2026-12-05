using System.Security.Claims;

namespace backend.Authorization;

public static class ClaimsPrincipalExtensions
{
    public static string? GetAuthUserId(
        this ClaimsPrincipal user) =>
        user.FindFirst("sub")?.Value
        ?? user.FindFirst(ClaimTypes.NameIdentifier)?.Value;
}