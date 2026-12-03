using Auth0.AspNetCore.Authentication.Api;

var builder = WebApplication.CreateBuilder(args);

// Register controllers and OpenAPI
builder.Services.AddControllers();
builder.Services.AddOpenApi();

// Auth0 authentication
builder.Services.AddAuth0ApiAuthentication(options =>
{
    options.Domain = builder.Configuration["Auth0:Domain"];
    options.Audience = builder.Configuration["Auth0:Audience"];
});

// Authorization
builder.Services.AddAuthorization();

// Register your existing database, repositories
// and business services here.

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

// Middleware
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

// Controller routing
app.MapControllers();

app.Run();