using Auth0.AspNetCore.Authentication.Api;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authentication.OAuth;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;

public class AuthTestFactory : WebApplicationFactory<Program>
{
    public const string Issuer = "https://salonk-test.auth0.com/";
    public const string Audience = "https://salonk-test-api";
    public const string Subject = "auth0|test-user-123";

    private static readonly RsaSecurityKey SigningKey =
        new RsaSecurityKey(RSA.Create(2048))
        {
            KeyId = "salonk-test-key"
        };

    private static readonly RsaSecurityKey InvalidSigningKey =
        new RsaSecurityKey(RSA.Create(2048))
        {
            KeyId = "invalid-test-key"
        };

    protected override void ConfigureWebHost(
        IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");

        // JWT integration tests must not use local Owner preview.
        builder.UseSetting("EnableLocalOwnerPreview", "false");

        // Do not seed development data during authentication tests.
        builder.UseSetting("SeedDevelopmentData", "false");
        builder.ConfigureTestServices(services =>
        {
            services.PostConfigure<Auth0ApiOptions>(
                Auth0Constants.AuthenticationScheme.Auth0,
                options =>
                {
                    options.Domain = "salonk-test.auth0.com";
                    options.Audience = Audience;
                });

            services.PostConfigureAll<JwtBearerOptions>(options =>
            {
                var configuration =
                    new OpenIdConnectConfiguration
                    {
                        Issuer = Issuer
                    };

                configuration.SigningKeys.Add(SigningKey);

                options.ConfigurationManager =
                    new StaticConfigurationManager
                        <OpenIdConnectConfiguration>(configuration);

                options.Authority = Issuer;
                options.Audience = Audience;

                options.TokenValidationParameters.ValidIssuer =
                    Issuer;

                options.TokenValidationParameters.ValidAudience =
                    Audience;

                options.TokenValidationParameters.IssuerSigningKey =
                    SigningKey;

                options.TokenValidationParameters.ClockSkew =
                    TimeSpan.Zero;

                options.MapInboundClaims = false;
            });
        });
    }

    public string GenerateToken(
        string? issuer = null,
        string? audience = null,
        bool expired = false,
        bool invalidSignature = false,
        bool unsigned = false)
    {
        var now = DateTime.UtcNow;

        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, Subject),
            new Claim(
                JwtRegisteredClaimNames.Jti,
                Guid.NewGuid().ToString())
        };

        SigningCredentials? credentials = unsigned
            ? null
            : new SigningCredentials(
                invalidSignature
                    ? InvalidSigningKey
                    : SigningKey,
                SecurityAlgorithms.RsaSha256);

        var token = new JwtSecurityToken(
            issuer: issuer ?? Issuer,
            audience: audience ?? Audience,
            claims: claims,
            notBefore: now.AddHours(-2),
            expires: expired
                ? now.AddHours(-1)
                : now.AddHours(1),
            signingCredentials: credentials
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}