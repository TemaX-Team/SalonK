using System.Net;
using backend.Data;
using backend.DTOs.Registration;
using backend.Repositories.Clients;
using backend.Repositories.Reservations.Artists;
using backend.Services.Clients;
using backend.Services.Reservations.Artists;
using backend.Services.Registration;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Npgsql;
using Xunit;

namespace backend.Tests.Integration;

[CollectionDefinition(
    "Registration Database",
    DisableParallelization = true)]
public class RegistrationDatabaseCollection
{
}

[Collection("Registration Database")]
public class RegistrationIntegrationTests : IAsyncLifetime
{
    private readonly string _connectionString;

    private bool _databaseInitialized;

    private readonly string _authUserId =
        $"auth0|integration-{Guid.NewGuid():N}";

    private readonly string _secondAuthUserId =
        $"auth0|integration-{Guid.NewGuid():N}";

    public RegistrationIntegrationTests()
    {
        var connectionString =
            Environment.GetEnvironmentVariable(
                "SALONK_TEST_CONNECTION_STRING")
            ?? throw new InvalidOperationException(
                "SALONK_TEST_CONNECTION_STRING is missing.");

        var builder = new NpgsqlConnectionStringBuilder(
            connectionString)
        {
            Database = "salonk_test"
        };

        _connectionString = builder.ConnectionString;
    }

    private SalonKDbContext CreateContext()
    {
        var options =
            new DbContextOptionsBuilder<SalonKDbContext>()
                .UseNpgsql(_connectionString)
                .Options;

        return new SalonKDbContext(options);
    }

    private static RegistrationService CreateService(
        SalonKDbContext context)
    {
        var clientRepository =
            new ClientRepository(context);

        var artistRepository =
            new ArtistRepository(context);

        var clientService =
            new ClientService(clientRepository);

        var artistService =
            new ArtistService(artistRepository);

        return new RegistrationService(
            clientService,
            artistService);
    }

    private static RegistrationRequestDTO ValidRequest()
    {
        return new RegistrationRequestDTO
        {
            FullName = "Integration Test User",
            Email = $"integration-{Guid.NewGuid():N}@example.com",
            PhoneNumber = "+15145551234"
        };
    }

    public async Task InitializeAsync()
    {
        await using var context = CreateContext();

        // Create the test database if it does not exist
        // and apply all pending migrations.
        await context.Database.MigrateAsync();

        _databaseInitialized = true;
    }

    public async Task DisposeAsync()
    {
        // Avoid cleanup if database initialization failed.
        if (!_databaseInitialized)
        {
            return;
        }

        await using var context = CreateContext();

        // Only delete records created by this test.
        await context.Artists
            .Where(a =>
                a.AuthUserId == _authUserId ||
                a.AuthUserId == _secondAuthUserId)
            .ExecuteDeleteAsync();

        await context.Clients
            .Where(c =>
                c.AuthUserId == _authUserId ||
                c.AuthUserId == _secondAuthUserId)
            .ExecuteDeleteAsync();
    }

    [Fact]
    public async Task Register_Client_PersistsCorrectDetails()
    {
        var request = ValidRequest();

        await using (var context = CreateContext())
        {
            var service = CreateService(context);

            await service.RegisterAsync(
                _authUserId,
                "client",
                request);
        }

        await using var verificationContext = CreateContext();

        var client = await verificationContext.Clients
            .AsNoTracking()
            .SingleAsync(c => c.AuthUserId == _authUserId);

        Assert.Equal(_authUserId, client.AuthUserId);
        Assert.Equal(request.FullName, client.FullName);
        Assert.Equal(request.Email, client.Email);
        Assert.Equal(request.PhoneNumber, client.PhoneNumber);

        Assert.True(client.ClientId.Value > 0);

        Assert.False(
            await verificationContext.Artists.AnyAsync(
                a => a.AuthUserId == _authUserId));
    }

    [Fact]
    public async Task Register_Artist_PersistsCorrectDetails()
    {
        var request = ValidRequest();

        await using (var context = CreateContext())
        {
            var service = CreateService(context);

            await service.RegisterAsync(
                _authUserId,
                "artist",
                request);
        }

        await using var verificationContext = CreateContext();

        var artist = await verificationContext.Artists
            .AsNoTracking()
            .SingleAsync(a => a.AuthUserId == _authUserId);

        Assert.Equal(_authUserId, artist.AuthUserId);
        Assert.Equal(request.FullName, artist.Name);
        Assert.Equal(request.Email, artist.Email);
        Assert.Equal(request.PhoneNumber, artist.PhoneNumber);

        Assert.True(artist.ArtistId.Value > 0);

        Assert.False(
            await verificationContext.Clients.AnyAsync(
                c => c.AuthUserId == _authUserId));
    }

    [Fact]
    public async Task Register_Artist_PersistsUnauthorizedStatus()
    {
        await using (var context = CreateContext())
        {
            var service = CreateService(context);

            await service.RegisterAsync(
                _authUserId,
                "artist",
                ValidRequest());
        }

        await using var verificationContext = CreateContext();

        var artist = await verificationContext.Artists
            .AsNoTracking()
            .SingleAsync(a => a.AuthUserId == _authUserId);

        Assert.False(artist.IsAuthorized);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" ")]
    public async Task Register_Client_WithoutPhoneNumber_PersistsAccount(
        string? phoneNumber)
    {
        var request = ValidRequest();
        request.PhoneNumber = phoneNumber!;

        await using (var context = CreateContext())
        {
            var service = CreateService(context);

            await service.RegisterAsync(
                _authUserId,
                "client",
                request);
        }

        await using var verificationContext = CreateContext();

        var client = await verificationContext.Clients
            .AsNoTracking()
            .SingleAsync(c => c.AuthUserId == _authUserId);

        Assert.Equal(request.FullName, client.FullName);
        Assert.Equal(request.Email, client.Email);
        Assert.Equal(string.Empty, client.PhoneNumber);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" ")]
    public async Task Register_Artist_WithoutPhoneNumber_PersistsAccount(
        string? phoneNumber)
    {
        var request = ValidRequest();
        request.PhoneNumber = phoneNumber!;

        await using (var context = CreateContext())
        {
            var service = CreateService(context);

            await service.RegisterAsync(
                _authUserId,
                "artist",
                request);
        }

        await using var verificationContext = CreateContext();

        var artist = await verificationContext.Artists
            .AsNoTracking()
            .SingleAsync(a => a.AuthUserId == _authUserId);

        Assert.Equal(request.FullName, artist.Name);
        Assert.Equal(request.Email, artist.Email);
        Assert.Equal(string.Empty, artist.PhoneNumber);
        Assert.False(artist.IsAuthorized);
    }

    [Theory]
    [InlineData("client", null)]
    [InlineData("client", "")]
    [InlineData("client", " ")]
    [InlineData("artist", null)]
    [InlineData("artist", "")]
    [InlineData("artist", " ")]
    public async Task Register_MissingEmail_DoesNotPersistAccount(
        string accountType,
        string? email)
    {
        var request = ValidRequest();
        request.Email = email!;

        await using (var context = CreateContext())
        {
            var service = CreateService(context);

            await Assert.ThrowsAsync<ArgumentException>(
                () => service.RegisterAsync(
                    _authUserId,
                    accountType,
                    request));
        }

        await using var verificationContext = CreateContext();

        Assert.False(
            await verificationContext.Clients.AnyAsync(
                c => c.AuthUserId == _authUserId));

        Assert.False(
            await verificationContext.Artists.AnyAsync(
                a => a.AuthUserId == _authUserId));
    }

    [Theory]
    [InlineData("client")]
    [InlineData("artist")]
    public async Task Register_MultipleUsersWithoutPhoneNumbers_PersistsBoth(
        string accountType)
    {
        var firstRequest = ValidRequest();
        firstRequest.PhoneNumber = string.Empty;

        var secondRequest = ValidRequest();
        secondRequest.PhoneNumber = string.Empty;

        await using (var context = CreateContext())
        {
            var service = CreateService(context);

            await service.RegisterAsync(
                _authUserId,
                accountType,
                firstRequest);

            await service.RegisterAsync(
                _secondAuthUserId,
                accountType,
                secondRequest);
        }

        await using var verificationContext = CreateContext();

        if (accountType == "client")
        {
            var clients = await verificationContext.Clients
                .AsNoTracking()
                .Where(c =>
                    c.AuthUserId == _authUserId ||
                    c.AuthUserId == _secondAuthUserId)
                .ToListAsync();

            Assert.Equal(2, clients.Count);

            Assert.All(
                clients,
                client => Assert.Equal(
                    string.Empty,
                    client.PhoneNumber));
        }
        else
        {
            var artists = await verificationContext.Artists
                .AsNoTracking()
                .Where(a =>
                    a.AuthUserId == _authUserId ||
                    a.AuthUserId == _secondAuthUserId)
                .ToListAsync();

            Assert.Equal(2, artists.Count);

            Assert.All(
                artists,
                artist => Assert.Equal(
                    string.Empty,
                    artist.PhoneNumber));
        }
    }

    [Theory]
    [InlineData("client")]
    [InlineData("artist")]
    public async Task Register_DuplicateAccount_DoesNotCreateSecondRecord(
        string accountType)
    {
        await using (var context = CreateContext())
        {
            var service = CreateService(context);

            await service.RegisterAsync(
                _authUserId,
                accountType,
                ValidRequest());
        }

        await using (var context = CreateContext())
        {
            var service = CreateService(context);

            await Assert.ThrowsAsync<InvalidOperationException>(
                () => service.RegisterAsync(
                    _authUserId,
                    accountType,
                    ValidRequest()));
        }

        await using var verificationContext = CreateContext();

        var clientCount = await verificationContext.Clients
            .CountAsync(c => c.AuthUserId == _authUserId);

        var artistCount = await verificationContext.Artists
            .CountAsync(a => a.AuthUserId == _authUserId);

        Assert.Equal(1, clientCount + artistCount);
    }

    [Theory]
    [InlineData("client", "artist")]
    [InlineData("artist", "client")]
    public async Task Register_ExistingAccountCannotChangeType(
        string originalAccountType,
        string newAccountType)
    {
        await using (var context = CreateContext())
        {
            var service = CreateService(context);

            await service.RegisterAsync(
                _authUserId,
                originalAccountType,
                ValidRequest());
        }

        await using (var context = CreateContext())
        {
            var service = CreateService(context);

            await Assert.ThrowsAsync<InvalidOperationException>(
                () => service.RegisterAsync(
                    _authUserId,
                    newAccountType,
                    ValidRequest()));
        }

        await using var verificationContext = CreateContext();

        var clientCount = await verificationContext.Clients
            .CountAsync(c => c.AuthUserId == _authUserId);

        var artistCount = await verificationContext.Artists
            .CountAsync(a => a.AuthUserId == _authUserId);

        Assert.Equal(
            originalAccountType == "client" ? 1 : 0,
            clientCount);

        Assert.Equal(
            originalAccountType == "artist" ? 1 : 0,
            artistCount);
    }

    [Fact]
    public async Task Register_WithoutAuthentication_Returns401()
    {
        using var factory =
            new WebApplicationFactory<Program>()
                .WithWebHostBuilder(builder =>
                {
                    builder.ConfigureAppConfiguration(
                        (_, configuration) =>
                        {
                            configuration.AddInMemoryCollection(
                                new Dictionary<string, string?>
                                {
                                    ["ConnectionStrings:DefaultConnection"] =
                                        _connectionString
                                });
                        });
                });

        using var client = factory.CreateClient(
            new WebApplicationFactoryClientOptions
            {
                AllowAutoRedirect = false,
                BaseAddress = new Uri("https://localhost")
            });

        var response = await client.PostAsync(
            "/api/registration",
            null);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }
}