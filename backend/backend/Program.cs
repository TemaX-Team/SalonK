using backend.Authorization;
using backend.Services.AppointmentBooking.Appointment.Booking;
using backend.Data;
using backend.Repositories.AppointmentBooking.Services;
using backend.Repositories.ClientManagement.Waivers;
using backend.Services.ClientManagement.Waivers;
using backend.Repositories.AppointmentBooking.Appointment;
using backend.Services.AppointmentBooking.Services;
using backend.Services.AppointmentBooking.Appointment.Scheduling;
using Microsoft.EntityFrameworkCore;
using Auth0.AspNetCore.Authentication.Api;
using backend.Services.Registration;
using backend.Repositories.ClientManagement;
using backend.Services.ClientManagement;
using backend.Services.AppointmentBooking.Appointment.Client;
using backend.Services.ArtistResourceRental.Artist;
using backend.Repositories.ArtistResourceRental.Artist;
using backend.Repositories.ArtistResourceRental.Reservation;
using backend.Repositories.ArtistResourceRental.Resource;
using backend.Services.ArtistResourceRental.Reservation;
using CloudinaryDotNet;
using backend.Services.FileStorage;
using backend.Repositories.Gallery;
using backend.Services.Gallery;
using backend.Services.ArtistResourceRental.Resource;
using backend.Repositories.AppointmentBooking.Scheduling;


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
// SLK-64: an Artist cannot use the API until the owner approves their account.
builder.Services.AddControllers(options =>
    options.Filters.Add<ArtistApprovalFilter>());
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

// Waivers (Assign waiver to service)
builder.Services.AddScoped<IWaiverRepository, WaiverRepository>();
builder.Services.AddScoped<WaiverService>();
builder.Services.AddScoped<IWaiverSignatureRepository, WaiverSignatureRepository>();
builder.Services.AddScoped<WaiverSignatureService>();

// Schedule dependency injection
builder.Services.AddScoped<
    IAppointmentRepository,
    AppointmentRepository>();

builder.Services.AddScoped<
    IAppointmentService,
    AppointmentService>();

// Blocked dates (SLK-34 Manage appointment availability)
builder.Services.AddScoped<
    IBlockedPeriodRepository,
    BlockedPeriodRepository>();

builder.Services.AddScoped<
    IBlockedPeriodService,
    BlockedPeriodService>();

builder.Services.AddScoped<
    IRegistrationService,
    RegistrationService
>();

builder.Services.AddScoped<
    IClientReportQueryService,
    ClientReportQueryService>();

builder.Services.AddScoped<
    IClientRepository,
    ClientRepository
 >();
 builder.Services.AddScoped<
     IClientReportRepository,
     ClientReportRepository>();

     builder.Services.AddScoped<
         IClientReportService,
         ClientReportService>();

builder.Services.AddScoped<
    IClientService,
    ClientService
>();
builder.Services.AddScoped<
    IFileStorageService,
    FileStorageService>();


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
    IResourceService,
    ResourceService>();

builder.Services.AddScoped<
    IReservationService,
    ReservationService>();

// Client schedule dependencies (SLK-39)
builder.Services.AddScoped<
    IClientScheduleService,
    ClientScheduleService>();


builder.Services.AddScoped<
    IGalleryRepository,
    GalleryRepository>();

builder.Services.AddScoped<
    IGalleryService,
    GalleryService>();

// Book appointment (SLK-27)
builder.Services.AddScoped<
    IAppointmentBookingService,
    AppointmentBookingService>();

builder.Services.AddSingleton<
    IBookingConfirmationSender,
    LoggingBookingConfirmationSender>();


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

builder.Services.AddHttpContextAccessor();

builder.Services.AddSingleton<Cloudinary>(_ =>
{
    var cloudName = Environment.GetEnvironmentVariable("CLOUDINARY_CLOUD_NAME");
    var apiKey = Environment.GetEnvironmentVariable("CLOUDINARY_API_KEY");
    var apiSecret = Environment.GetEnvironmentVariable("CLOUDINARY_API_SECRET");

    if (string.IsNullOrWhiteSpace(cloudName) ||
        string.IsNullOrWhiteSpace(apiKey) ||
        string.IsNullOrWhiteSpace(apiSecret))
    {
        throw new InvalidOperationException(
            "Cloudinary credentials are missing.");
    }

    var account = new Account(cloudName, apiKey, apiSecret);

    return new Cloudinary(account);
});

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

app.UseHttpsRedirection();

// Middleware
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

// Controller routing
app.MapControllers();

await app.RunAsync();

public partial class Program { }
