using System.Security.Claims;
using backend.Controllers;
using backend.Services.ClientManagement;
using backend.Services.AppointmentBooking.Appointment.Client;
using backend.Services.ArtistResourceRental.Artist;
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
            new ClientService(_clientRepository, new ClientReportQueryService(new TestClientReportRepository())),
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
            "+15145551234",
            "client@example.com");

        await _controller.Register(CancellationToken.None);

        var client = Assert.Single(_clientRepository.Clients);

        Assert.Equal("auth0|client", client.AuthUserId);
        Assert.Equal("Test Client", client.FullName);
        Assert.Equal("+15145551234", client.PhoneNumber);
        Assert.Equal("client@example.com", client.Email);
    }

    [Fact]
    public async Task Register_Artist_MapsClaimsCorrectly()
    {
        SetUser(
            "auth0|artist",
            "artist",
            "Test Artist",
            "+15145551234",
            "artist@example.com");

        await _controller.Register(CancellationToken.None);

        var artist = Assert.Single(_artistRepository.Artists);

        Assert.Equal("auth0|artist", artist.AuthUserId);
        Assert.Equal("Test Artist", artist.Name);
        Assert.Equal("+15145551234", artist.PhoneNumber);
        Assert.Equal("artist@example.com", artist.Email);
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
    [InlineData("artist", null)]
    [InlineData("artist", "")]
    public async Task Register_MissingPhoneNumber_Returns201(
        string accountType,
        string? phoneNumber)
    {
        SetUser(
            "auth0|user",
            accountType,
            phoneNumber: phoneNumber);

        var result = await _controller.Register(
            CancellationToken.None);

        var response = Assert.IsType<ObjectResult>(result);

        Assert.Equal(201, response.StatusCode);

        if (accountType == "client")
        {
            var client = Assert.Single(_clientRepository.Clients);

            Assert.Equal(string.Empty, client.PhoneNumber);
            Assert.Empty(_artistRepository.Artists);
        }
        else
        {
            var artist = Assert.Single(_artistRepository.Artists);

            Assert.Equal(string.Empty, artist.PhoneNumber);
            Assert.Empty(_clientRepository.Clients);
        }
    }

    [Theory]
    [InlineData("client", "abc")]
    [InlineData("client", "123")]
    [InlineData("client", "1234567890123456")]
    [InlineData("client", "514-555-1234")]
    [InlineData("client", "514 555 1234")]
    [InlineData("client", "++15145551234")]
    [InlineData("artist", "abc")]
    [InlineData("artist", "123")]
    [InlineData("artist", "1234567890123456")]
    [InlineData("artist", "514-555-1234")]
    [InlineData("artist", "514 555 1234")]
    [InlineData("artist", "++15145551234")]
    public async Task Register_InvalidPhoneNumber_Returns400(
        string accountType,
        string phoneNumber)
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
    [InlineData("client", "5145551234")]
    [InlineData("client", "+15145551234")]
    [InlineData("client", "1234567")]
    [InlineData("client", "123456789012345")]
    [InlineData("artist", "5145551234")]
    [InlineData("artist", "+15145551234")]
    [InlineData("artist", "1234567")]
    [InlineData("artist", "123456789012345")]
    public async Task Register_ValidPhoneNumber_Returns201(
        string accountType,
        string phoneNumber)
    {
        SetUser(
            "auth0|user",
            accountType,
            phoneNumber: phoneNumber);

        var result = await _controller.Register(
            CancellationToken.None);

        var response = Assert.IsType<ObjectResult>(result);

        Assert.Equal(201, response.StatusCode);

        if (accountType == "client")
        {
            var client = Assert.Single(_clientRepository.Clients);

            Assert.Equal(phoneNumber, client.PhoneNumber);
        }
        else
        {
            var artist = Assert.Single(_artistRepository.Artists);

            Assert.Equal(phoneNumber, artist.PhoneNumber);
        }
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

    [Theory]
    [InlineData("client", "invalid-email")]
    [InlineData("client", "test")]
    [InlineData("artist", "invalid-email")]
    [InlineData("artist", "test")]
    public async Task Register_InvalidEmail_Returns400(
        string accountType,
        string email)
    {
        SetUser(
            "auth0|user",
            accountType,
            email: email);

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
    public async Task Register_MissingEmail_Returns400(
        string accountType,
        string? email)
    {
        SetUser(
            "auth0|user",
            accountType,
            email: email);

        var result = await _controller.Register(
            CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Empty(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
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