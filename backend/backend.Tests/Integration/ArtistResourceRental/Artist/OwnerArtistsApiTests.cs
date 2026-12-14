using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Data;
using backend.DTOs.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Artist;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

public class OwnerArtistsApiTests
    : IClassFixture<ScheduleIntegrationFixture>, IAsyncLifetime
{
    private readonly ScheduleIntegrationFixture _fixture;

    private ArtistId _artistId;

    private readonly string _authUserId =
        $"test-artist-{Guid.NewGuid()}";

    public OwnerArtistsApiTests(
        ScheduleIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    public async Task InitializeAsync()
    {
        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var artist = new Artist
        {
            Name = "Emma Laurent",
            Email = "emma@example.com",
            PhoneNumber = "5145550105",
            Notes = "Private owner notes",
            AuthUserId = _authUserId,
            IsAuthorized = true
        };

        context.Artists.Add(artist);

        await context.SaveChangesAsync();

        _artistId = artist.ArtistId;
    }

    public async Task DisposeAsync()
    {
        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var artist = await context.Artists
            .FirstOrDefaultAsync(
                a => a.AuthUserId == _authUserId);

        if (artist is not null)
        {
            context.Artists.Remove(artist);
            await context.SaveChangesAsync();
        }
    }

    private string ProfileUrl(string version = "v2") =>
        $"/api/{version}/artists/{_artistId.Value}/owner-profile";

    private static UpdateArtistProfileDTO ValidRequest() => new()
    {
        Name = "Emma Updated",
        Email = "updated@example.com",
        PhoneNumber = "5145550123",
        Notes = "Updated private notes"
    };

    [Theory]
    [InlineData("v1")]
    [InlineData("v2")]
    public async Task Owner_CanBrowseArtists(string version)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.GetAsync(
            $"/api/{version}/artists");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var json = await response.Content.ReadAsStringAsync();

        var artists = JsonSerializer.Deserialize<
            List<OwnerArtistSummaryDTO>>(
                json,
                new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });

        Assert.NotNull(artists);

        Assert.Contains(
            artists,
            a => a.ArtistId == _artistId.Value.ToString());

        using var document = JsonDocument.Parse(json);

        foreach (var artist in document.RootElement.EnumerateArray())
        {
            Assert.False(
                artist.TryGetProperty("notes", out _));

            Assert.False(
                artist.TryGetProperty("authUserId", out _));
        }
    }

    [Theory]
    [InlineData("Emma")]
    [InlineData("  EMMA  ")]
    [InlineData("Laurent")]
    [InlineData("emma@example.com")]
    [InlineData("5145550105")]
    public async Task Owner_CanSearchArtists(string searchTerm)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var artists = await http
            .GetFromJsonAsync<List<OwnerArtistSummaryDTO>>(
                $"/api/v2/artists?searchTerm={Uri.EscapeDataString(searchTerm)}");

        Assert.NotNull(artists);

        Assert.Contains(
            artists,
            a => a.ArtistId == _artistId.Value.ToString());
    }

    [Fact]
    public async Task Search_ReturnsEmpty_WhenNoMatch()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var artists = await http
            .GetFromJsonAsync<List<OwnerArtistSummaryDTO>>(
                "/api/v2/artists?searchTerm=nonexistent-artist-987654");

        Assert.NotNull(artists);
        Assert.Empty(artists);
    }

    [Theory]
    [InlineData("v1")]
    [InlineData("v2")]
    public async Task Owner_CanReadFullProfile(string version)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var profile = await http
            .GetFromJsonAsync<OwnerArtistProfileDTO>(
                ProfileUrl(version));

        Assert.NotNull(profile);

        Assert.Equal(
            _artistId.Value.ToString(),
            profile.ArtistId);

        Assert.Equal("Emma Laurent", profile.Name);
        Assert.Equal("emma@example.com", profile.Email);
        Assert.Equal("5145550105", profile.PhoneNumber);
        Assert.Equal("Private owner notes", profile.Notes);
    }

    [Theory]
    [InlineData("v1")]
    [InlineData("v2")]
    public async Task Owner_CanUpdateProfileAndPersistChanges(
        string version)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var request = ValidRequest();

        var response = await http.PutAsJsonAsync(
            ProfileUrl(version),
            request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var profile = await response.Content
            .ReadFromJsonAsync<OwnerArtistProfileDTO>();

        Assert.NotNull(profile);

        Assert.Equal(request.Name, profile.Name);
        Assert.Equal(request.Email, profile.Email);
        Assert.Equal(request.PhoneNumber, profile.PhoneNumber);
        Assert.Equal(request.Notes, profile.Notes);

        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var artist = await context.Artists
            .AsNoTracking()
            .SingleAsync(a => a.ArtistId == _artistId);

        Assert.Equal(request.Name, artist.Name);
        Assert.Equal(request.Email, artist.Email);
        Assert.Equal(request.PhoneNumber, artist.PhoneNumber);
        Assert.Equal(request.Notes, artist.Notes);

        Assert.Equal(_authUserId, artist.AuthUserId);
        Assert.True(artist.IsAuthorized);
    }

    [Fact]
    public async Task Owner_CanClearOptionalFields()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var request = ValidRequest();

        request.PhoneNumber = null;
        request.Notes = "";

        var response = await http.PutAsJsonAsync(
            ProfileUrl(),
            request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var profile = await response.Content
            .ReadFromJsonAsync<OwnerArtistProfileDTO>();

        Assert.NotNull(profile);
        Assert.Equal(string.Empty, profile.PhoneNumber);
        Assert.Null(profile.Notes);
    }

    [Theory]
    [InlineData("0")]
    [InlineData("abc")]
    [InlineData("999999")]
    public async Task MissingArtist_ReturnsNotFound(
        string artistId)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var url =
            $"/api/v2/artists/{artistId}/owner-profile";

        var getResponse = await http.GetAsync(url);

        Assert.Equal(
            HttpStatusCode.NotFound,
            getResponse.StatusCode);

        var getBody = await getResponse.Content
            .ReadFromJsonAsync<Dictionary<string, string>>();

        Assert.NotNull(getBody);

        Assert.Equal(
            "ARTIST_PROFILE_NOT_FOUND",
            getBody["code"]);

        var putResponse = await http.PutAsJsonAsync(
            url,
            ValidRequest());

        Assert.Equal(
            HttpStatusCode.NotFound,
            putResponse.StatusCode);

        var putBody = await putResponse.Content
            .ReadFromJsonAsync<Dictionary<string, string>>();

        Assert.NotNull(putBody);

        Assert.Equal(
            "ARTIST_PROFILE_NOT_FOUND",
            putBody["code"]);
    }

    [Theory]
    [InlineData("Client")]
    [InlineData("Artist")]
    public async Task NonOwners_CannotAccessArtistManagement(
        string role)
    {
        using var http =
            _fixture.Factory.CreateRoleClient(role);

        var listResponse =
            await http.GetAsync("/api/v2/artists");

        var profileResponse =
            await http.GetAsync(ProfileUrl());

        var updateResponse =
            await http.PutAsJsonAsync(
                ProfileUrl(),
                ValidRequest());

        Assert.Equal(
            HttpStatusCode.Forbidden,
            listResponse.StatusCode);

        Assert.Equal(
            HttpStatusCode.Forbidden,
            profileResponse.StatusCode);

        Assert.Equal(
            HttpStatusCode.Forbidden,
            updateResponse.StatusCode);
    }

    [Fact]
    public async Task Anonymous_CannotAccessArtistManagement()
    {
        using var http =
            _fixture.Factory.CreateRoleClient();

        var listResponse =
            await http.GetAsync("/api/v2/artists");

        var profileResponse =
            await http.GetAsync(ProfileUrl());

        var updateResponse =
            await http.PutAsJsonAsync(
                ProfileUrl(),
                ValidRequest());

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            listResponse.StatusCode);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            profileResponse.StatusCode);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            updateResponse.StatusCode);
    }

    [Theory]
    [InlineData("", "valid@example.com", "5145550105")]
    [InlineData("Emma", "invalid-email", "5145550105")]
    [InlineData("Emma", "valid@example.com", "abc")]
    public async Task Update_RejectsInvalidInput(
        string name,
        string email,
        string phone)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var request = new UpdateArtistProfileDTO
        {
            Name = name,
            Email = email,
            PhoneNumber = phone
        };

        var response = await http.PutAsJsonAsync(
            ProfileUrl(),
            request);

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);
    }

    [Fact]
    public async Task Update_RejectsNotesOverMaximumLength()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var request = ValidRequest();

        request.Notes = new string('A', 2001);

        var response = await http.PutAsJsonAsync(
            ProfileUrl(),
            request);

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);
    }
}