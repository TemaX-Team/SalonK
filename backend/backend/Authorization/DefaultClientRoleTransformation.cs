using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;

namespace backend.Authorization;

/// <summary>
/// Team decision for now: anyone who logs in is a Client. Owner and Artist
/// accounts will come later with their own role claim, and those are left as-is.
/// Only users who are signed in and have no role at all get the Client role.
/// </summary>
public sealed class DefaultClientRoleTransformation : IClaimsTransformation
{
    public Task<ClaimsPrincipal> TransformAsync(ClaimsPrincipal principal)
    {
        if (principal.Identity is not ClaimsIdentity identity ||
            !identity.IsAuthenticated)
        {
            return Task.FromResult(principal);
        }

        bool hasRole = principal.Identities.Any(i =>
            i.HasClaim(c => c.Type == i.RoleClaimType ||
                            c.Type == ClaimTypes.Role ||
                            c.Type == "role"));

        if (hasRole)
        {
            return Task.FromResult(principal);
        }

        // TransformAsync can run more than once per request,
        // so add the role on a copy instead of the original.
        var clone = principal.Clone();
        var cloneIdentity = (ClaimsIdentity)clone.Identity!;
        cloneIdentity.AddClaim(new Claim(cloneIdentity.RoleClaimType, Roles.Client));

        return Task.FromResult(clone);
    }
}
