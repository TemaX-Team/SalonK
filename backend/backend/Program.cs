using backend.Authorization;
using backend.Data;
using backend.Repositories.Services;
using backend.Repositories.Schedule;
using backend.Services.Services;
using backend.Services.Schedule;
using Microsoft.EntityFrameworkCore;
using Auth0.AspNetCore.Authentication.Api;
using backend.Repositories.Artists;
using backend.Services.Artists;
using backend.Services.Registration;
using backend.Repositories.Clients;
using backend.Services.Clients;



#if DEBUG
using backend.Authentication;
using Microsoft.AspNetCore.Authentication;
#endif

var builder = WebApplication.CreateBuilder(args);

// API configuration
builder.Services.AddControllers();
builder.Services.AddOpenApi();

// Database configuration
builder.Services.AddDbContext<SalonKDbContext>(options =>
{
    var connectionString =
        builder.Configuration.GetConnectionString(
            "DefaultConnection")
        ?? throw new InvalidOperationException(
            "DefaultConnection is not configured.");

    options.UseNpgsql(connectionString);
});

// Service catalogue dependency injection (US-12.1 Browse Services)
builder.Services.AddScoped<IServiceRepository, ServiceRepository>();
builder.Services.AddScoped<ServiceService>();

// Schedule dependency injection
builder.Services.AddScoped<
    IScheduleRepository,
    ScheduleRepository>();

builder.Services.AddScoped<
    IScheduleService,
    ScheduleService>();

builder.Services.AddScoped<
    IRegistrationService,
    RegistrationService
>();

builder.Services.AddScoped<
    IClientRepository,
    ClientRepository
 >();
builder.Services.AddScoped<
    IClientService,
    ClientService
>();


// Artist dependency injection
builder.Services.AddScoped<
    IArtistRepository,
    ArtistRepository>();

builder.Services.AddScoped<
    IArtistService,
    ArtistService>();

// Client schedule (SLK-39)
builder.Services.AddScoped<
    IClientScheduleService,
    ClientScheduleService>();

// Authentication and authorization
// Auth0 authentication
builder.Services.AddAuth0ApiAuthentication(options =>
{
    options.Domain = builder.Configuration["Auth0:Domain"]
    ?? throw new InvalidOperationException("Auth0:Domain is missing.");
    options.Audience = builder.Configuration["Auth0:Audience"]
    ?? throw new InvalidOperationException("Auth0:Audience is missing.");
});

builder.Services.AddAuthorization();

// SLK-65: signed-in users get a role from their account type, and 401/403
// responses carry an error code the frontend can translate.
builder.Services.AddTransient<
    Microsoft.AspNetCore.Authentication.IClaimsTransformation,
    AccountTypeRoleTransformation>();

builder.Services.AddSingleton<
    Microsoft.AspNetCore.Authorization.IAuthorizationMiddlewareResultHandler,
    JsonAuthorizationResultHandler>();

var localOwnerPreview = false;

#if DEBUG
localOwnerPreview =
    builder.Environment.IsDevelopment() &&
    builder.Configuration.GetValue<bool>(
        "EnableLocalOwnerPreview");

if (localOwnerPreview)
{
    builder.Services
        .AddAuthentication(
            LocalOwnerAuthenticationHandler.SchemeName)
        .AddScheme<
            AuthenticationSchemeOptions,
            LocalOwnerAuthenticationHandler>(
                LocalOwnerAuthenticationHandler.SchemeName,
                options => { });

    builder.WebHost.UseUrls(
        "http://127.0.0.1:8081");

    builder.Services.AddCors(options =>
    {
        options.AddPolicy("LocalFrontend", policy =>
        {
            policy.WithOrigins(
                    "http://localhost:5173",
                    "http://127.0.0.1:5173")
                .AllowAnyHeader()
                .AllowAnyMethod();
        });
    });
}
#endif



var app = builder.Build();

// OpenAPI documentation
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}
else
{
    app.UseHttpsRedirection();
}

// Development configuration
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();

    if (app.Configuration.GetValue<bool>(
        "SeedDevelopmentData"))
    {
        using var scope = app.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        // A fresh development database (Docker, codespaces) has no tables
        // yet, so bring it up to date before seeding.
        await context.Database.MigrateAsync();

        await DevelopmentDataSeeder.SeedAsync(
            context,
            app.Configuration["DevelopmentData:MariaAuthUserId"]);
    }
}

if (localOwnerPreview)
{
    app.UseCors("LocalFrontend");

    app.Logger.LogWarning(
        "Temporary local owner preview is enabled.");
}
else
{
    app.UseHttpsRedirection();
}

app.UseAuthentication();

// Middleware
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

// Controller routing
app.MapControllers();

app.Run();

public partial class Program { }
