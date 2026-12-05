using System.Security.Claims;
using backend.Controllers;
using backend.Services.Clients;
using backend.Services.Artists;
using backend.Services.Registration;
using backend.Tests.TestDoubles;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Xunit;

namespace backend.Tests.Controllers;

public class RegistrationControllerTests
{
    private readonly TestClientRepository _clientRepository;
    private readonly TestArtistRepository _artistRepository;
    private readonly RegistrationController _controller;

    private const string ClaimNamespace = "https://salonk.app/";

    public RegistrationControllerTests()
    {
        _clientRepository = new TestClientRepository();
        _artistRepository = new TestArtistRepository();

        var registrationService = new RegistrationService(
            new ClientService(_clientRepository),
            new ArtistService(_artistRepository));

        _controller = new RegistrationController(registrationService);
    }

    private void SetUser(
        string? authUserId,
        string? accountType,
        string? fullName = "Test User",
        string? phoneNumber = "5145551234",
        string? email = "test@example.com",
        bool useNameIdentifier = false)
    {
        var claims = new List<Claim>();

        if (authUserId is not null)
        {
            claims.Add(new Claim(
                useNameIdentifier
                    ? ClaimTypes.NameIdentifier
                    : "sub",
                authUserId));
        }

        if (accountType is not null)
        {
            claims.Add(new Claim(
                ClaimNamespace + "account_type",
                accountType));
        }

        if (fullName is not null)
        {
            claims.Add(new Claim(
                ClaimNamespace + "full_name",
                fullName));
        }

        if (phoneNumber is not null)
        {
            claims.Add(new Claim(
                ClaimNamespace + "phone_number",
                phoneNumber));
        }

        if (email is not null)
        {
            claims.Add(new Claim(
                ClaimNamespace + "email",
                email));
        }

        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(
                    new ClaimsIdentity(claims, "TestAuth"))
            }
        };
    }

    [Fact]
    public async Task Register_Client_Returns201()
    {
        SetUser("auth0|client", "client");

        var result = await _controller.Register(
            CancellationToken.None);

        var response = Assert.IsType<ObjectResult>(result);

        Assert.Equal(201, response.StatusCode);
        Assert.Single(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
    }

    [Fact]
    public async Task Register_Artist_Returns201()
    {
        SetUser("auth0|artist", "artist");

        var result = await _controller.Register(
            CancellationToken.None);

        var response = Assert.IsType<ObjectResult>(result);

        Assert.Equal(201, response.StatusCode);
        Assert.Single(_artistRepository.Artists);
        Assert.Empty(_clientRepository.Clients);
    }

    [Fact]
    public async Task Register_Client_MapsClaimsCorrectly()
    {
        SetUser(
            "auth0|client",
            "client",
            "Test Client",
            "5145551234",
            "client@example.com");

        await _controller.Register(CancellationToken.None);

        var client = Assert.Single(_clientRepository.Clients);

        Assert.Equal("auth0|client", client.AuthUserId);
        Assert.Equal("Test Client", client.FullName);
        Assert.Equal("5145551234", client.PhoneNumber);
        Assert.Equal("client@example.com", client.Email);
    }

    [Fact]
    public async Task Register_Artist_MapsClaimsCorrectly()
    {
        SetUser(
            "auth0|artist",
            "artist",
            "Test Artist",
            "5145551234");

        await _controller.Register(CancellationToken.None);

        var artist = Assert.Single(_artistRepository.Artists);

        Assert.Equal("auth0|artist", artist.AuthUserId);
        Assert.Equal("Test Artist", artist.Name);
        Assert.Equal("5145551234", artist.PhoneNumber);
    }

    [Fact]
    public async Task Register_Artist_IsUnauthorizedByDefault()
    {
        SetUser("auth0|artist", "artist");

        await _controller.Register(CancellationToken.None);

        var artist = Assert.Single(_artistRepository.Artists);

        Assert.False(artist.IsAuthorized);
    }

    [Fact]
    public async Task Register_MissingIdentity_Returns401()
    {
        SetUser(null, "client");

        var result = await _controller.Register(
            CancellationToken.None);

        Assert.IsType<UnauthorizedObjectResult>(result);
        Assert.Empty(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
    }

    [Fact]
    public async Task Register_MissingAccountType_Returns400()
    {
        SetUser("auth0|user", null);

        var result = await _controller.Register(
            CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
    }

    [Theory]
    [InlineData("owner")]
    [InlineData("admin")]
    [InlineData("invalid")]
    public async Task Register_InvalidAccountType_Returns400(
        string accountType)
    {
        SetUser("auth0|user", accountType);

        var result = await _controller.Register(
            CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
    }

    [Theory]
    [InlineData("client", null)]
    [InlineData("client", "")]
    [InlineData("client", " ")]
    [InlineData("artist", null)]
    [InlineData("artist", "")]
    [InlineData("artist", " ")]
    public async Task Register_MissingFullName_Returns400(
        string accountType,
        string? fullName)
    {
        SetUser(
            "auth0|user",
            accountType,
            fullName: fullName);

        var result = await _controller.Register(
            CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
    }

    [Theory]
    [InlineData("client", null)]
    [InlineData("client", "")]
    [InlineData("client", " ")]
    [InlineData("artist", null)]
    [InlineData("artist", "")]
    [InlineData("artist", " ")]
    public async Task Register_MissingPhoneNumber_Returns400(
        string accountType,
        string? phoneNumber)
    {
        SetUser(
            "auth0|user",
            accountType,
            phoneNumber: phoneNumber);

        var result = await _controller.Register(
            CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
    }

    [Theory]
    [InlineData("abc")]
    [InlineData("123")]
    [InlineData("1234567890123456")]
    [InlineData("514-555-1234")]
    [InlineData("514 555 1234")]
    [InlineData("++15145551234")]
    public async Task Register_InvalidPhoneNumber_Returns400(
        string phoneNumber)
    {
        SetUser(
            "auth0|user",
            "client",
            phoneNumber: phoneNumber);

        var result = await _controller.Register(
            CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
    }

    [Theory]
    [InlineData("5145551234")]
    [InlineData("+15145551234")]
    [InlineData("1234567")]
    [InlineData("123456789012345")]
    public async Task Register_ValidPhoneNumber_Returns201(
        string phoneNumber)
    {
        SetUser(
            "auth0|user",
            "client",
            phoneNumber: phoneNumber);

        var result = await _controller.Register(
            CancellationToken.None);

        var response = Assert.IsType<ObjectResult>(result);
        var client = Assert.Single(_clientRepository.Clients);

        Assert.Equal(201, response.StatusCode);
        Assert.Equal(phoneNumber, client.PhoneNumber);
    }

    [Fact]
    public async Task Register_FullNameTooLong_Returns400()
    {
        SetUser(
            "auth0|user",
            "client",
            fullName: new string('a', 151));

        var result = await _controller.Register(
            CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(_clientRepository.Clients);
    }

    [Fact]
    public async Task Register_FullNameAtMaximumLength_Returns201()
    {
        var fullName = new string('a', 150);

        SetUser(
            "auth0|user",
            "client",
            fullName: fullName);

        var result = await _controller.Register(
            CancellationToken.None);

        var response = Assert.IsType<ObjectResult>(result);
        var client = Assert.Single(_clientRepository.Clients);

        Assert.Equal(201, response.StatusCode);
        Assert.Equal(fullName, client.FullName);
    }

    [Fact]
    public async Task Register_InvalidEmail_Returns400()
    {
        SetUser(
            "auth0|user",
            "client",
            email: "invalid-email");

        var result = await _controller.Register(
            CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(_clientRepository.Clients);
    }

    [Fact]
    public async Task Register_MissingEmail_IsAccepted()
    {
        SetUser(
            "auth0|user",
            "client",
            email: null);

        var result = await _controller.Register(
            CancellationToken.None);

        var response = Assert.IsType<ObjectResult>(result);
        var client = Assert.Single(_clientRepository.Clients);

        Assert.Equal(201, response.StatusCode);
        Assert.Null(client.Email);
    }

    [Theory]
    [InlineData("client")]
    [InlineData("artist")]
    public async Task Register_DuplicateAccount_Returns409(
        string accountType)
    {
        SetUser("auth0|user", accountType);

        await _controller.Register(CancellationToken.None);

        var result = await _controller.Register(
            CancellationToken.None);

        Assert.IsType<ConflictObjectResult>(result);

        Assert.Equal(
            1,
            _clientRepository.Clients.Count +
            _artistRepository.Artists.Count);
    }

    [Fact]
    public async Task Register_NameIdentifierClaim_IsSupported()
    {
        SetUser(
            "auth0|client",
            "client",
            useNameIdentifier: true);

        var result = await _controller.Register(
            CancellationToken.None);

        var response = Assert.IsType<ObjectResult>(result);
        var client = Assert.Single(_clientRepository.Clients);

        Assert.Equal(201, response.StatusCode);
        Assert.Equal("auth0|client", client.AuthUserId);
    }

    [Fact]
    public async Task Register_ExistingClientAsArtist_Returns409()
    {
        SetUser("auth0|user", "client");

        await _controller.Register(CancellationToken.None);

        SetUser("auth0|user", "artist");

        var result = await _controller.Register(
            CancellationToken.None);

        Assert.IsType<ConflictObjectResult>(result);
        Assert.Single(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
    }

    [Fact]
    public async Task Register_ExistingArtistAsClient_Returns409()
    {
        SetUser("auth0|user", "artist");

        await _controller.Register(CancellationToken.None);

        SetUser("auth0|user", "client");

        var result = await _controller.Register(
            CancellationToken.None);

        Assert.IsType<ConflictObjectResult>(result);
        Assert.Single(_artistRepository.Artists);
        Assert.Empty(_clientRepository.Clients);
    }
}