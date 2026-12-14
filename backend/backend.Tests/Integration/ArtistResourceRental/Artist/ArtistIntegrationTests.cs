using System.Net;
using System.Net.Http.Json;
using backend.Data;
using backend.DTOs.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Artist;
using backend.Repositories.ArtistResourceRental.Artist;
using backend.Services.ArtistResourceRental.Artist;
using backend.Tests.Integration.Reservations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using ArtistModel = backend.Models.ArtistResourceRental.Artist.Artist;

namespace backend.Tests.Integration.ArtistResourceRental.Artist;

public class ArtistIntegrationTests
    : IClassFixture<ReservationIntegrationFixture>
{
    private readonly ReservationIntegrationFixture _fixture;

    private const string BaseUrl = "/api/v1/artists";
    private const string AuthorizedUrl = BaseUrl + "/authorized";

    public ArtistIntegrationTests(
        ReservationIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task GetAuthorizedArtists_ReturnsOnlyAuthorizedArtists()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ArtistRepository(context);

        var pendingArtist = new ArtistModel
        {
            Name = "Pending Artist",
            Email = "pending-artist@salonk.test",
            PhoneNumber = "5145551111",
            AuthUserId = "test-pending-artist",
            IsAuthorized = false
        };

        await repository.CreateAsync(pendingArtist);

        try
        {
            var artists =
                await repository.GetAuthorizedArtistsAsync();

            Assert.NotEmpty(artists);

            Assert.All(artists, artist =>
                Assert.True(artist.IsAuthorized));

            Assert.DoesNotContain(artists, artist =>
                artist.ArtistId == pendingArtist.ArtistId);

            Assert.Contains(artists, artist =>
                artist.AuthUserId == "test-artist");

            Assert.Contains(artists, artist =>
                artist.AuthUserId == "test-other-artist");
        }
        finally
        {
            context.Artists.Remove(pendingArtist);
            await context.SaveChangesAsync();
        }
    }

    [Fact]
    public async Task GetAuthorizedArtists_ReturnsAlphabeticalOrder()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ArtistRepository(context);

        var artists =
            await repository.GetAuthorizedArtistsAsync();

        var names = artists
            .Select(artist => artist.Name)
            .ToArray();

        Assert.True(names.Length >= 2);

        Assert.Equal(
            names.OrderBy(name => name).ToArray(),
            names);
    }

    [Fact]
    public async Task GetByIdAsync_ExistingArtist_ReturnsArtist()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ArtistRepository(context);

        var existing = await repository
            .GetByAuthUserIdAsync("test-artist");

        Assert.NotNull(existing);

        var result = await repository
            .GetByIdAsync(existing.ArtistId);

        Assert.NotNull(result);
        Assert.Equal(existing.ArtistId, result.ArtistId);
        Assert.Equal("Test Artist", result.Name);
        Assert.True(result.IsAuthorized);
    }

    [Fact]
    public async Task GetByIdAsync_UnknownArtist_ReturnsNull()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ArtistRepository(context);

        var result = await repository.GetByIdAsync(
            new ArtistId(uint.MaxValue));

        Assert.Null(result);
    }

    [Fact]
    public async Task GetAuthorizedArtists_DoesNotTrackEntities()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ArtistRepository(context);

        context.ChangeTracker.Clear();

        var result =
            await repository.GetAuthorizedArtistsAsync();

        Assert.NotEmpty(result);

        Assert.Empty(
            context.ChangeTracker.Entries<ArtistModel>());
    }

    [Fact]
    public async Task ArtistService_ReturnsArtistSelectionDTOs()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ArtistRepository(context);
        var service = new ArtistService(repository);

        var expected =
            await repository.GetAuthorizedArtistsAsync();

        var result =
            await service.GetAuthorizedArtistsAsync();

        Assert.Equal(expected.Count, result.Count);

        for (var i = 0; i < expected.Count; i++)
        {
            Assert.Equal(
                expected[i].ArtistId.Value,
                result[i].ArtistId);

            Assert.Equal(
                expected[i].Name,
                result[i].Name);
        }
    }

    [Fact]
    public async Task ArtistService_GetById_ReturnsCorrectArtist()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ArtistRepository(context);
        var service = new ArtistService(repository);

        var existing = await repository
            .GetByAuthUserIdAsync("test-artist");

        Assert.NotNull(existing);

        var result =
            await service.GetByIdAsync(existing.ArtistId);

        Assert.NotNull(result);
        Assert.Equal(existing.ArtistId, result.ArtistId);
        Assert.Equal(existing.Name, result.Name);
    }

    [Fact]
    public async Task Owner_CanRetrieveAuthorizedArtists()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await client.GetAsync(AuthorizedUrl);

        Assert.Equal(
            HttpStatusCode.OK,
            response.StatusCode);

        var artists = await response.Content
            .ReadFromJsonAsync<List<ArtistSelectionDTO>>();

        Assert.NotNull(artists);

        Assert.Contains(artists, artist =>
            artist.Name == "Test Artist");

        Assert.Contains(artists, artist =>
            artist.Name == "Other Artist");

        Assert.All(artists, artist =>
            Assert.True(artist.ArtistId > 0));
    }

    [Theory]
    [InlineData("Artist")]
    [InlineData("Client")]
    public async Task NonOwner_CannotRetrieveAuthorizedArtists(
        string role)
    {
        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var response = await client.GetAsync(AuthorizedUrl);

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);
    }

    [Fact]
    public async Task Anonymous_CannotRetrieveAuthorizedArtists()
    {
        using var client =
            _fixture.Factory.CreateRoleClient();

        var response = await client.GetAsync(AuthorizedUrlS);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    [Fact]
    public async Task Artist_CanRetrieveOwnArtistId()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Artist");

        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var expected = await context.Artists.SingleAsync(
            artist => artist.AuthUserId == "test-artist");

        var response =
            await client.GetAsync($"{BaseUrl}/me");

        Assert.Equal(
            HttpStatusCode.OK,
            response.StatusCode);

        var result = await response.Content
            .ReadFromJsonAsync<ArtistSelectionDTO>();

        Assert.NotNull(result);

        Assert.Equal(
            expected.ArtistId.Value,
            result.ArtistId);
    }

    [Theory]
    [InlineData("Owner")]
    [InlineData("Client")]
    public async Task NonArtist_CannotAccessArtistMeEndpoint(
        string role)
    {
        using var client =
            _fixture.Factory.CreateRoleClient(role);

        var response =
            await client.GetAsync($"{BaseUrl}/me");

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);
    }

    [Fact]
    public async Task Anonymous_CannotAccessArtistMeEndpoint()
    {
        using var client =
            _fixture.Factory.CreateRoleClient();

        var response =
            await client.GetAsync($"{BaseUrl}/me");

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }
}