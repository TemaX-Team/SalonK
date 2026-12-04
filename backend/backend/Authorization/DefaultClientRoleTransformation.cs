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

        // Never change the original user: ClaimsPrincipal.Clone() still shares
        // its identities, so copy the identity and build a new principal.
        var clientIdentity = identity.Clone();
        clientIdentity.AddClaim(new Claim(clientIdentity.RoleClaimType, Roles.Client));

        var result = new ClaimsPrincipal(
            principal.Identities.Select(i =>
                ReferenceEquals(i, identity) ? clientIdentity : i));

        return Task.FromResult(result);
    }
}
