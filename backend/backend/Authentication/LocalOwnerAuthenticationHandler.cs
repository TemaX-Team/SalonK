
#if DEBUG

using System.Net;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;

namespace backend.Authentication;

public class LocalOwnerAuthenticationHandler
    : AuthenticationHandler<AuthenticationSchemeOptions>
{
    public const string SchemeName = "LocalOwner";

    public LocalOwnerAuthenticationHandler(
        IOptionsMonitor<AuthenticationSchemeOptions> options,
        ILoggerFactory logger,
        UrlEncoder encoder)
        : base(options, logger, encoder)
    {
    }

    protected override Task<AuthenticateResult>
        HandleAuthenticateAsync()
    {
        var address = Context.Connection.RemoteIpAddress;

        if (address == null || !IPAddress.IsLoopback(address))
        {
            return Task.FromResult(
                AuthenticateResult.Fail(
                    "Local preview only."));
        }

        var claims = new[]
        {
            new Claim(
                ClaimTypes.NameIdentifier,
                "development-owner"),

            new Claim(
                ClaimTypes.Name,
                "Development Owner"),

            new Claim(
                ClaimTypes.Role,
                "Owner")
        };

        var identity = new ClaimsIdentity(
            claims,
            SchemeName);

        var principal = new ClaimsPrincipal(identity);

        var ticket = new AuthenticationTicket(
            principal,
            SchemeName);

        return Task.FromResult(
            AuthenticateResult.Success(ticket));
    }
}

#endif
