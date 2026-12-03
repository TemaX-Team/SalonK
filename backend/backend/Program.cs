
using backend.Data;
using backend.Repositories;
using backend.Repositories.Schedule;
using backend.Services;
using backend.Services.Schedule;
using Microsoft.EntityFrameworkCore;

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

// Authentication and authorization
builder.Services.AddAuthentication();
builder.Services.AddAuthorization();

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

// Development configuration
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();

    // Creates or updates the schema before any sample data is loaded
    // (set by docker-compose.yml so the local stack starts ready to browse).
    if (app.Configuration.GetValue<bool>(
        "Database:MigrateOnStartup"))
    {
        using var migrationScope = app.Services.CreateScope();

        await migrationScope.ServiceProvider
            .GetRequiredService<SalonKDbContext>()
            .Database.MigrateAsync();
    }

    if (app.Configuration.GetValue<bool>(
        "SeedDevelopmentData"))
    {
        using var scope = app.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        await DevelopmentDataSeeder.SeedAsync(context);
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

app.UseAuthorization();

app.MapControllers();

app.Run();

public partial class Program { }
