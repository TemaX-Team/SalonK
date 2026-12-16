using backend.Models.ArtistResourceRental.Artist;
using backend.Services.ArtistResourceRental.Artist;
using backend.Tests.TestDoubles;

namespace backend.Tests.Services;

/// <summary>SLK-64 Authorize artist: ArtistService.SetArtistAuthorizationAsync and the status in the owner's views.</summary>
public class ArtistAuthorizationServiceTests
{
    private readonly TestArtistRepository _repository = new();
    private readonly ArtistService _sut;

    private readonly Artist _pending = new()
    {
        ArtistId = new ArtistId(1),
        Name = "Nina Pending",
        Email = "nina@example.com",
        PhoneNumber = "5145550111",
        AuthUserId = "auth0|nina",
        IsAuthorized = false,
    };

    private readonly Artist _approved = new()
    {
        ArtistId = new ArtistId(2),
        Name = "Sam Approved",
        Email = "sam@example.com",
        PhoneNumber = "5145550112",
        AuthUserId = "auth0|sam",
        IsAuthorized = true,
    };

    public ArtistAuthorizationServiceTests()
    {
        _repository.Artists.AddRange([_pending, _approved]);
        _sut = new ArtistService(_repository);
    }

    // AC: the owner can authorize an artist.
    [Fact]
    public async Task Approve_PendingArtist_IsApproved()
    {
        var profile = await _sut.SetArtistAuthorizationAsync("1", true);

        Assert.NotNull(profile);
        Assert.True(profile.IsAuthorized);
        Assert.True(_pending.IsAuthorized);
    }

    // AC: the owner can deauthorize an artist.
    [Fact]
    public async Task Remove_ApprovedArtist_IsNoLongerApproved()
    {
        var profile = await _sut.SetArtistAuthorizationAsync("2", false);

        Assert.NotNull(profile);
        Assert.False(profile.IsAuthorized);
        Assert.False(_approved.IsAuthorized);
    }

    [Theory]
    [InlineData("99")]
    [InlineData("0")]
    [InlineData("abc")]
    public async Task UnknownArtist_ReturnsNull(string artistId)
    {
        Assert.Null(await _sut.SetArtistAuthorizationAsync(artistId, true));
        Assert.False(_pending.IsAuthorized);
    }

    // AC: the owner can see the artists that registered, approved or not.
    [Fact]
    public async Task OwnerList_AndProfile_ShowTheStatus()
    {
        var list = await _sut.SearchArtistsAsync(null);

        Assert.False(list.Single(a => a.ArtistId == "1").IsAuthorized);
        Assert.True(list.Single(a => a.ArtistId == "2").IsAuthorized);
        Assert.False((await _sut.GetOwnerArtistProfileAsync("1"))!.IsAuthorized);
    }
}
