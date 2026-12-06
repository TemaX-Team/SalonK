using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;

namespace backend.Authorization;

/// <summary>
/// Gives each signed-in user a role from the account type chosen at registration
/// (the Auth0 claim <see cref="AccountTypeClaim"/>, set up in STM-SLK-12):
/// "owner" becomes <see cref="Roles.Owner"/>, "artist" becomes
/// <see cref="Roles.Artist"/>, anything else becomes <see cref="Roles.Client"/>.
/// Users who already have a role claim are left as they are.
/// </summary>
public sealed class AccountTypeRoleTransformation : IClaimsTransformation
{
    public const string AccountTypeClaim = "https://salonk.app/account_type";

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

        var accountType = principal.FindFirst(AccountTypeClaim)?.Value;
        var role = accountType?.ToLowerInvariant() switch
        {
            "owner" => Roles.Owner,
            "artist" => Roles.Artist,
            _ => Roles.Client
        };

        // Never change the original user: ClaimsPrincipal.Clone() still shares
        // its identities, so copy the identity and build a new principal.
        var roleIdentity = identity.Clone();
        roleIdentity.AddClaim(new Claim(roleIdentity.RoleClaimType, role));

        var result = new ClaimsPrincipal(
            principal.Identities.Select(i =>
                ReferenceEquals(i, identity) ? roleIdentity : i));

        return Task.FromResult(result);
    }
}
