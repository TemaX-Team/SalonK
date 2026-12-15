using System.Security.Claims;
using System.Text.Json;
using backend.Controllers.ArtistResourceRental.Artist;
using backend.DTOs.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Artist;
using backend.Services.ArtistResourceRental.Artist;
using backend.Tests.TestDoubles;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using ArtistModel = backend.Models.ArtistResourceRental.Artist.Artist;

namespace backend.Tests.Unit.ArtistResourceRental.Artist;

public class ArtistControllerTests
{
    private static readonly string[] ExpectedArtistNames =
    {
        "Alice",
        "Cam",
        "Zoe"
    };
    private readonly TestArtistRepository _repository;
    private readonly ArtistController _controller;

    public ArtistControllerTests()
    {
        _repository = new TestArtistRepository();

        var service = new ArtistService(_repository);

        _controller = new ArtistController(service)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext()
            }
        };
    }

    private void SetUser(
        string? authUserId,
        string role = "Artist")
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.Role, role)
        };

        if (authUserId is not null)
        {
            claims.Add(new Claim(
                ClaimTypes.NameIdentifier, authUserId));

            claims.Add(new Claim("sub", authUserId));
        }

        _controller.ControllerContext.HttpContext.User =
            new ClaimsPrincipal(
                new ClaimsIdentity(claims, "TestAuth"));
    }

    private void AddArtist(
        uint id,
        string name,
        string authUserId,
        bool isAuthorized)
    {
        _repository.Artists.Add(new ArtistModel
        {
            ArtistId = new ArtistId(id),
            Name = name,
            AuthUserId = authUserId,
            IsAuthorized = isAuthorized
        });
    }

    private static JsonElement ToJson(object? value)
    {
        return JsonSerializer.SerializeToElement(value);
    }

    [Fact]
    public async Task GetCurrentArtist_MissingAuthUserId_Returns401()
    {
        SetUser(null);

        var result = await _controller.GetCurrentArtist();

        var response =
            Assert.IsType<UnauthorizedObjectResult>(result);

        Assert.Equal(
            "ARTIST_ACCESS_DENIED",
            ToJson(response.Value)
                .GetProperty("code").GetString());
    }

    [Fact]
    public async Task GetCurrentArtist_UnknownArtist_Returns404()
    {
        SetUser("auth0|unknown");

        var result = await _controller.GetCurrentArtist();

        var response =
            Assert.IsType<NotFoundObjectResult>(result);

        Assert.Equal(
            "ARTIST_NOT_FOUND",
            ToJson(response.Value)
                .GetProperty("code").GetString());
    }

    [Fact]
    public async Task GetCurrentArtist_UnauthorizedArtist_Returns403()
    {
        SetUser("auth0|pending");

        AddArtist(
            1, "Pending Artist", "auth0|pending", false);

        var result = await _controller.GetCurrentArtist();

        var response =
            Assert.IsType<ObjectResult>(result);

        Assert.Equal(403, response.StatusCode);

        Assert.Equal(
            "ARTIST_NOT_AUTHORIZED",
            ToJson(response.Value)
                .GetProperty("code").GetString());
    }

    [Fact]
    public async Task GetCurrentArtist_AuthorizedArtist_Returns200()
    {
        SetUser("auth0|artist");

        AddArtist(
            7, "Authorized Artist", "auth0|artist", true);

        var result = await _controller.GetCurrentArtist();

        var response = Assert.IsType<OkObjectResult>(result);

        Assert.Equal(
            7u,
            ToJson(response.Value)
                .GetProperty("artistId").GetUInt32());
    }

    [Fact]
    public async Task GetCurrentArtist_ReturnsCorrectArtist()
    {
        SetUser("auth0|artist2");

        AddArtist(1, "Artist One", "auth0|artist1", true);
        AddArtist(2, "Artist Two", "auth0|artist2", true);

        var result = await _controller.GetCurrentArtist();

        var response = Assert.IsType<OkObjectResult>(result);

        Assert.Equal(
            2u,
            ToJson(response.Value)
                .GetProperty("artistId").GetUInt32());
    }

    [Fact]
    public async Task GetAuthorizedArtists_ReturnsAuthorizedArtistsOnly()
    {
        SetUser("auth0|owner", "Owner");

        AddArtist(1, "Alice", "auth0|alice", true);
        AddArtist(2, "Bob", "auth0|bob", false);
        AddArtist(3, "Charlotte", "auth0|charlotte", true);

        var result =
            await _controller.GetAuthorizedArtists();

        var response =
            Assert.IsType<OkObjectResult>(result.Result);

        var artists =
            Assert.IsAssignableFrom<IReadOnlyList<ArtistSelectionDTO>>(
                response.Value);

        Assert.Equal(2, artists.Count);

        Assert.Contains(artists, a => a.ArtistId == 1);
        Assert.Contains(artists, a => a.ArtistId == 3);
        Assert.DoesNotContain(artists, a => a.ArtistId == 2);
    }

    [Fact]
    public async Task GetAuthorizedArtists_ReturnsAlphabeticalOrder()
    {
        SetUser("auth0|owner", "Owner");

        AddArtist(1, "Zoe", "auth0|zoe", true);
        AddArtist(2, "Alice", "auth0|alice", true);
        AddArtist(3, "Cam", "auth0|cam", true);

        var result =
            await _controller.GetAuthorizedArtists();

        var response =
            Assert.IsType<OkObjectResult>(result.Result);

        var artists =
            Assert.IsAssignableFrom<IReadOnlyList<ArtistSelectionDTO>>(
                response.Value);

        Assert.Equal(
            ExpectedArtistNames,
            artists.Select(a => a.Name).ToArray());
    }

        [Fact]
    public async Task GetAuthorizedArtists_NoArtists_ReturnsEmptyList()
    {
        SetUser("auth0|owner", "Owner");

        var result =
            await _controller.GetAuthorizedArtists();

        var response =
            Assert.IsType<OkObjectResult>(result.Result);

        var artists =
            Assert.IsAssignableFrom<IReadOnlyList<ArtistSelectionDTO>>(
                response.Value);

        Assert.Empty(artists);
    }

    [Fact]
    public async Task GetAuthorizedArtists_AllPending_ReturnsEmptyList()
    {
        SetUser("auth0|owner", "Owner");

        AddArtist(1, "Alice", "auth0|alice", false);
        AddArtist(2, "Bob", "auth0|bob", false);

        var result =
            await _controller.GetAuthorizedArtists();

        var response =
            Assert.IsType<OkObjectResult>(result.Result);

        var artists =
            Assert.IsAssignableFrom<IReadOnlyList<ArtistSelectionDTO>>(
                response.Value);

        Assert.Empty(artists);
    }

    [Fact]
    public async Task GetAuthorizedArtists_MapsArtistIdAndName()
    {
        SetUser("auth0|owner", "Owner");

        AddArtist(42, "Cam", "auth0|cam", true);

        var result =
            await _controller.GetAuthorizedArtists();

        var response =
            Assert.IsType<OkObjectResult>(result.Result);

        var artists =
            Assert.IsAssignableFrom<IReadOnlyList<ArtistSelectionDTO>>(
                response.Value);

        var artist = Assert.Single(artists);

        Assert.Equal(42u, artist.ArtistId);
        Assert.Equal("Cam", artist.Name);
    }
}