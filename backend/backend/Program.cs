using backend.Authorization;
using backend.Data;
using backend.Repositories.Services;
using backend.Repositories.Schedule;
using backend.Services.Services;
using backend.Services.Schedule;
using Microsoft.EntityFrameworkCore;
using Auth0.AspNetCore.Authentication.Api;
using backend.Services.Registration;
using backend.Repositories.Clients;
using backend.Services.Clients;
using backend.Services.Reservations.Artists;
using backend.Repositories.Reservations.Artists;
using backend.Repositories.Reservations.Reservation;
using backend.Repositories.Reservations.Resource;
using backend.Services.Reservations.Reservation;

#if DEBUG
using backend.Authentication;
using Microsoft.AspNetCore.Authentication;
#endif


// Automatically load .env during local development.
// Environment variables already provided by Docker or the OS
// take priority over values in .env.
var directory = new DirectoryInfo(
    Directory.GetCurrentDirectory());

while (directory != null)
{
    var envPath = Path.Combine(
        directory.FullName, ".env");

    if (File.Exists(envPath))
    {
        DotNetEnv.Env.NoClobber().Load(envPath);
        break;
    }

    directory = directory.Parent;
}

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


// Reservation schedule dependencies (SLK-35)
builder.Services.AddScoped<
    IReservationRepository,
    ReservationRepository>();

builder.Services.AddScoped<
    IResourceRepository,
    ResourceRepository>();

builder.Services.AddScoped<
    IReservationService,
    ReservationService>();

// Client schedule dependencies (SLK-39)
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

builder.Services.AddHttpContextAccessor();

var app = builder.Build();

// OpenAPI documentation

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();

    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint(
            "/openapi/v1.json",
            "SalonK API v1");

        options.RoutePrefix = "swagger";
    });
}


// Development configuration
if (app.Environment.IsDevelopment())
{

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
            app.Configuration["DevelopmentData:MariaAuthUserId"],
            app.Configuration["DevelopmentData:ArtistAuthUserId"]);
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

// Middleware
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

// Controller routing
app.MapControllers();

app.Run();

public partial class Program { }
