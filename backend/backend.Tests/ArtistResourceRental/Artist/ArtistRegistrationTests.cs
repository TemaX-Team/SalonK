using backend.Models.ArtistResourceRental.Artist;
using backend.Services.ArtistResourceRental.Artist;
using backend.Tests.TestDoubles;
using Xunit;

namespace backend.Tests.Services;

public class ArtistRegistrationTests
{
    private readonly TestArtistRepository _repository;
    private readonly ArtistService _service;

    public ArtistRegistrationTests()
    {
        _repository = new TestArtistRepository();
        _service = new ArtistService(_repository);
    }

    [Fact]
    public async Task CreateArtistAsync_CreatesArtist()
    {
        await _service.CreateArtistAsync(
            "auth0|artist",
            "Test Artist",
            "artist@example.com",
            "5145551234");

        var artist = Assert.Single(_repository.Artists);

        Assert.Equal("auth0|artist", artist.AuthUserId);
        Assert.Equal("Test Artist", artist.Name);
        Assert.Equal("artist@example.com", artist.Email);
        Assert.Equal("5145551234", artist.PhoneNumber);
    }

    [Fact]
    public async Task CreateArtistAsync_IsUnauthorizedByDefault()
    {
        await _service.CreateArtistAsync(
            "auth0|artist",
            "Test Artist",
            "artist@example.com",
            "5145551234");

        var artist = Assert.Single(_repository.Artists);

        Assert.False(artist.IsAuthorized);
    }

    [Fact]
    public async Task CreateArtistAsync_TrimsInput()
    {
        await _service.CreateArtistAsync(
            "auth0|artist",
            "  Test Artist  ",
            "  artist@example.com  ",
            "  5145551234  ");

        var artist = Assert.Single(_repository.Artists);

        Assert.Equal("Test Artist", artist.Name);
        Assert.Equal("artist@example.com", artist.Email);
        Assert.Equal("5145551234", artist.PhoneNumber);
    }

    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    public async Task CreateArtistAsync_WithoutPhoneNumber_CreatesArtist(
        string phoneNumber)
    {
        await _service.CreateArtistAsync(
            "auth0|artist",
            "Test Artist",
            "artist@example.com",
            phoneNumber);

        var artist = Assert.Single(_repository.Artists);

        Assert.Equal("auth0|artist", artist.AuthUserId);
        Assert.Equal("Test Artist", artist.Name);
        Assert.Equal("artist@example.com", artist.Email);
        Assert.Equal(string.Empty, artist.PhoneNumber);
        Assert.False(artist.IsAuthorized);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" ")]
    public async Task CreateArtistAsync_MissingEmail_ThrowsException(
        string? email)
    {
        await Assert.ThrowsAsync<ArgumentException>(
            () => _service.CreateArtistAsync(
                "auth0|artist",
                "Test Artist",
                email!,
                "5145551234"));

        Assert.Empty(_repository.Artists);
    }

    [Fact]
    public async Task ExistsAsync_ExistingArtist_ReturnsTrue()
    {
        _repository.Artists.Add(new Artist
        {
            AuthUserId = "auth0|artist"
        });

        var exists = await _service.ExistsAsync(
            "auth0|artist");

        Assert.True(exists);
    }

    [Fact]
    public async Task ExistsAsync_UnknownArtist_ReturnsFalse()
    {
        var exists = await _service.ExistsAsync(
            "auth0|unknown");

        Assert.False(exists);
    }

    [Fact]
    public async Task ExistsAsync_DifferentAuthUserId_ReturnsFalse()
    {
        _repository.Artists.Add(new Artist
        {
            AuthUserId = "auth0|another-artist"
        });

        var exists = await _service.ExistsAsync(
            "auth0|artist");

        Assert.False(exists);
    }
}