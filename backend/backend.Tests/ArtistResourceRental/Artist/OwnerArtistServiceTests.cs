using System.ComponentModel.DataAnnotations;
using backend.DTOs.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Artist;
using backend.Services.ArtistResourceRental.Artist;
using backend.Tests.TestDoubles;

namespace backend.Tests.Services;

public class OwnerArtistServiceTests
{
    private readonly TestArtistRepository _repository = new();
    private readonly ArtistService _service;

    private readonly Artist _emma = new()
    {
        ArtistId = new ArtistId(1),
        Name = "Emma Laurent",
        Email = "emma@example.com",
        PhoneNumber = "5145550101",
        Notes = "Prefers mornings",
        AuthUserId = "auth0|emma",
        IsAuthorized = true
    };

    private readonly Artist _sophie = new()
    {
        ArtistId = new ArtistId(2),
        Name = "Sophie Roy",
        Email = "sophie@example.com",
        PhoneNumber = "5145550102"
    };

    public OwnerArtistServiceTests()
    {
        _repository.Artists.AddRange(
            new[] { _sophie, _emma });

        _service = new ArtistService(_repository);
    }

    private static UpdateArtistProfileDTO ValidRequest() => new()
    {
        Name = "Emma Updated",
        Email = "updated@example.com",
        PhoneNumber = "5145550123",
        Notes = "Updated notes"
    };

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Search_ReturnsAllArtistsAlphabetically(
        string? searchTerm)
    {
        var result = await _service.SearchArtistsAsync(searchTerm);

        Assert.Equal(2, result.Count);
        Assert.Equal("Emma Laurent", result[0].Name);
        Assert.Equal("Sophie Roy", result[1].Name);
    }

    [Theory]
    [InlineData("Emma")]
    [InlineData("  EMMA  ")]
    [InlineData("emma@example.com")]
    [InlineData("5145550101")]
    public async Task Search_FindsMatchingArtist(string searchTerm)
    {
        var result = await _service.SearchArtistsAsync(searchTerm);
        var artist = Assert.Single(result);

        Assert.Equal("1", artist.ArtistId);
        Assert.Equal(_emma.Name, artist.Name);
        Assert.Equal(_emma.Email, artist.Email);
        Assert.Equal(_emma.PhoneNumber, artist.PhoneNumber);
    }

    [Fact]
    public async Task Search_ReturnsEmpty_WhenNoMatch()
    {
        var result = await _service.SearchArtistsAsync("Unknown");

        Assert.Empty(result);
    }

    [Fact]
    public async Task GetProfile_ReturnsContactInformationAndNotes()
    {
        var profile = await _service.GetOwnerArtistProfileAsync("1");

        Assert.NotNull(profile);
        Assert.Equal("1", profile.ArtistId);
        Assert.Equal(_emma.Name, profile.Name);
        Assert.Equal(_emma.Email, profile.Email);
        Assert.Equal(_emma.PhoneNumber, profile.PhoneNumber);
        Assert.Equal(_emma.Notes, profile.Notes);
    }

    [Theory]
    [InlineData("abc")]
    [InlineData("0")]
    [InlineData("999")]
    public async Task GetProfile_ReturnsNull_WhenArtistDoesNotExist(
        string artistId)
    {
        var result = await _service.GetOwnerArtistProfileAsync(artistId);

        Assert.Null(result);
    }

    [Fact]
    public async Task UpdateProfile_UpdatesInformationAndPreservesIdentity()
    {
        var request = ValidRequest();

        var result = await _service.UpdateArtistProfileAsync(
            "1", request);

        Assert.NotNull(result);
        Assert.Equal(request.Name, result.Name);
        Assert.Equal(request.Email, result.Email);
        Assert.Equal(request.PhoneNumber, result.PhoneNumber);
        Assert.Equal(request.Notes, result.Notes);

        Assert.Equal(request.Name, _emma.Name);
        Assert.Equal(request.Email, _emma.Email);
        Assert.Equal(request.PhoneNumber, _emma.PhoneNumber);
        Assert.Equal(request.Notes, _emma.Notes);

        Assert.Equal("auth0|emma", _emma.AuthUserId);
        Assert.True(_emma.IsAuthorized);
        Assert.Equal(new ArtistId(1), _emma.ArtistId);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task UpdateProfile_ClearsOptionalFields(string? notes)
    {
        var request = ValidRequest();

        request.PhoneNumber = null;
        request.Notes = notes;

        var result = await _service.UpdateArtistProfileAsync(
            "1", request);

        Assert.NotNull(result);
        Assert.Equal(string.Empty, result.PhoneNumber);
        Assert.Null(result.Notes);
        Assert.Null(_emma.Notes);
    }

    [Theory]
    [InlineData("abc")]
    [InlineData("0")]
    [InlineData("999")]
    public async Task UpdateProfile_ReturnsNull_WhenArtistDoesNotExist(
        string artistId)
    {
        var result = await _service.UpdateArtistProfileAsync(
            artistId, ValidRequest());

        Assert.Null(result);
    }

    [Theory]
    [InlineData("", "emma@example.com", "5145550123")]
    [InlineData("12345", "emma@example.com", "5145550123")]
    [InlineData("Emma Laurent", "invalid-email", "5145550123")]
    [InlineData("Emma Laurent", "emma@example", "5145550123")]
    [InlineData("Emma Laurent", "emma@example.com", "123")]
    [InlineData("Emma Laurent", "emma@example.com", "12345678901")]
    [InlineData("Emma Laurent", "emma@example.com", "abcdefghij")]
    public async Task UpdateProfile_RejectsInvalidInformation(
        string name,
        string email,
        string phoneNumber)
    {
        var request = ValidRequest();

        request.Name = name;
        request.Email = email;
        request.PhoneNumber = phoneNumber;

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateArtistProfileAsync("1", request));

        Assert.Equal("Emma Laurent", _emma.Name);
        Assert.Equal("emma@example.com", _emma.Email);
        Assert.Equal("5145550101", _emma.PhoneNumber);
    }

    [Fact]
    public async Task UpdateProfile_RejectsNotesExceedingMaximumLength()
    {
        var request = ValidRequest();

        request.Notes = new string('a', 2001);

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateArtistProfileAsync("1", request));

        Assert.Equal("Prefers mornings", _emma.Notes);
    }
}