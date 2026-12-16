using backend.DTOs.Registration;
using backend.Models.ClientManagement;
using backend.Models.ArtistResourceRental.Artist;
using backend.Services.ClientManagement;
using backend.Services.AppointmentBooking.Appointment.Client;
using backend.Services.ArtistResourceRental.Artist;
using backend.Services.Registration;
using backend.Tests.TestDoubles;
using Xunit;

namespace backend.Tests.Services;

public class RegistrationServiceTests
{
    private readonly TestClientRepository _clientRepository;
    private readonly TestArtistRepository _artistRepository;
    private readonly RegistrationService _service;

    private const string AuthUserId = "auth0|test-user";

    public RegistrationServiceTests()
    {
        _clientRepository = new TestClientRepository();
        _artistRepository = new TestArtistRepository();

        var clientService =
            new ClientService(_clientRepository, new ClientReportQueryService(new TestClientReportRepository()));

        var artistService =
            new ArtistService(_artistRepository);

        _service = new RegistrationService(
            clientService,
            artistService);
    }

    private static RegistrationRequestDTO ValidRequest()
    {
        return new RegistrationRequestDTO
        {
            FullName = "Test User",
            Email = "test@example.com",
            PhoneNumber = "5145551234"
        };
    }

    [Fact]
    public async Task RegisterAsync_Client_CreatesClient()
    {
        await _service.RegisterAsync(
            AuthUserId,
            "client",
            ValidRequest());

        Assert.Single(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
    }

    [Fact]
    public async Task RegisterAsync_Artist_CreatesArtist()
    {
        await _service.RegisterAsync(
            AuthUserId,
            "artist",
            ValidRequest());

        Assert.Single(_artistRepository.Artists);
        Assert.Empty(_clientRepository.Clients);
    }

    [Fact]
    public async Task RegisterAsync_Client_MapsCorrectInformation()
    {
        var request = ValidRequest();

        await _service.RegisterAsync(
            AuthUserId,
            "client",
            request);

        var client = Assert.Single(
            _clientRepository.Clients);

        Assert.Equal(AuthUserId, client.AuthUserId);
        Assert.Equal(request.FullName, client.FullName);
        Assert.Equal(request.Email, client.Email);
        Assert.Equal(request.PhoneNumber, client.PhoneNumber);
    }

    [Fact]
    public async Task RegisterAsync_Artist_MapsCorrectInformation()
    {
        var request = ValidRequest();

        await _service.RegisterAsync(
            AuthUserId,
            "artist",
            request);

        var artist = Assert.Single(
            _artistRepository.Artists);

        Assert.Equal(AuthUserId, artist.AuthUserId);
        Assert.Equal(request.FullName, artist.Name);
        Assert.Equal(request.Email, artist.Email);
        Assert.Equal(request.PhoneNumber, artist.PhoneNumber);
    }

    [Fact]
    public async Task RegisterAsync_Artist_IsUnauthorizedByDefault()
    {
        await _service.RegisterAsync(
            AuthUserId,
            "artist",
            ValidRequest());

        var artist = Assert.Single(
            _artistRepository.Artists);

        Assert.False(artist.IsAuthorized);
    }

    [Theory]
    [InlineData("owner")]
    [InlineData("admin")]
    [InlineData("unknown")]
    [InlineData("")]
    [InlineData(" ")]
    [InlineData("CLIENT")]
    public async Task RegisterAsync_InvalidAccountType_ThrowsException(
        string accountType)
    {
        await Assert.ThrowsAsync<ArgumentException>(
            () => _service.RegisterAsync(
                AuthUserId,
                accountType,
                ValidRequest()));

        Assert.Empty(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
    }

    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    public async Task RegisterAsync_InvalidAuthUserId_ThrowsException(
        string authUserId)
    {
        await Assert.ThrowsAsync<ArgumentException>(
            () => _service.RegisterAsync(
                authUserId,
                "client",
                ValidRequest()));

        Assert.Empty(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
    }

    [Fact]
    public async Task RegisterAsync_AuthUserIdTooLong_ThrowsException()
    {
        var authUserId = new string('a', 129);

        await Assert.ThrowsAsync<ArgumentException>(
            () => _service.RegisterAsync(
                authUserId,
                "client",
                ValidRequest()));
    }

    [Fact]
    public async Task RegisterAsync_DuplicateClient_ThrowsException()
    {
        await _service.RegisterAsync(
            AuthUserId,
            "client",
            ValidRequest());

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => _service.RegisterAsync(
                AuthUserId,
                "client",
                ValidRequest()));

        Assert.Single(_clientRepository.Clients);
    }

    [Fact]
    public async Task RegisterAsync_DuplicateArtist_ThrowsException()
    {
        await _service.RegisterAsync(
            AuthUserId,
            "artist",
            ValidRequest());

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => _service.RegisterAsync(
                AuthUserId,
                "artist",
                ValidRequest()));

        Assert.Single(_artistRepository.Artists);
    }

    [Fact]
    public async Task RegisterAsync_ExistingClientCannotBecomeArtist()
    {
        _clientRepository.Clients.Add(new Client
        {
            AuthUserId = AuthUserId
        });

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => _service.RegisterAsync(
                AuthUserId,
                "artist",
                ValidRequest()));

        Assert.Empty(_artistRepository.Artists);
    }

    [Fact]
    public async Task RegisterAsync_ExistingArtistCannotBecomeClient()
    {
        _artistRepository.Artists.Add(new Artist
        {
            AuthUserId = AuthUserId
        });

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => _service.RegisterAsync(
                AuthUserId,
                "client",
                ValidRequest()));

        Assert.Empty(_clientRepository.Clients);
    }

    [Theory]
    [InlineData("client", "")]
    [InlineData("client", " ")]
    [InlineData("artist", "")]
    [InlineData("artist", " ")]
    public async Task RegisterAsync_MissingName_ThrowsException(
        string accountType,
        string fullName)
    {
        var request = ValidRequest();
        request.FullName = fullName;

        await Assert.ThrowsAsync<ArgumentException>(
            () => _service.RegisterAsync(
                AuthUserId,
                accountType,
                request));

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
    public async Task RegisterAsync_MissingPhoneNumber_CreatesAccount(
        string accountType,
        string? phoneNumber)
    {
        var request = ValidRequest();
        request.PhoneNumber = phoneNumber!;

        await _service.RegisterAsync(
            AuthUserId,
            accountType,
            request);

        if (accountType == "client")
        {
            var client = Assert.Single(
                _clientRepository.Clients);

            Assert.Equal(string.Empty, client.PhoneNumber);
            Assert.Empty(_artistRepository.Artists);
        }
        else
        {
            var artist = Assert.Single(
                _artistRepository.Artists);

            Assert.Equal(string.Empty, artist.PhoneNumber);
            Assert.Empty(_clientRepository.Clients);
        }
    }

    [Theory]
    [InlineData("client", null)]
    [InlineData("client", "")]
    [InlineData("client", " ")]
    [InlineData("artist", null)]
    [InlineData("artist", "")]
    [InlineData("artist", " ")]
    public async Task RegisterAsync_MissingEmail_ThrowsException(
        string accountType,
        string? email)
    {
        var request = ValidRequest();
        request.Email = email!;

        await Assert.ThrowsAsync<ArgumentException>(
            () => _service.RegisterAsync(
                AuthUserId,
                accountType,
                request));

        Assert.Empty(_clientRepository.Clients);
        Assert.Empty(_artistRepository.Artists);
    }

    [Fact]
    public async Task RegisterAsync_DifferentUsers_CreatesSeparateAccounts()
    {
        await _service.RegisterAsync(
            "auth0|client-user",
            "client",
            ValidRequest());

        await _service.RegisterAsync(
            "auth0|artist-user",
            "artist",
            ValidRequest());

        Assert.Single(_clientRepository.Clients);
        Assert.Single(_artistRepository.Artists);
    }
}