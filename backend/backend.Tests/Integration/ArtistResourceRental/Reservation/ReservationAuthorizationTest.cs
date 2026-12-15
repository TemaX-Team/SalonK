
using System.Net;

namespace backend.Tests.Integration.Reservations;

public class ReservationAuthorizationTests
    : IClassFixture<ReservationIntegrationFixture>
{
    private readonly ReservationIntegrationFixture _fixture;

    private const string ValidUrl =
        "/api/v1/reservations/schedule" +
        "?start=2026-12-15T14:00:00Z" +
        "&end=2026-12-15T20:00:00Z";

    public ReservationAuthorizationTests(
        ReservationIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    [Theory]
    [InlineData("Owner")]
    [InlineData("Artist")]
    public async Task AuthorizedRole_CanViewResourceSchedule(
        string role)
    {
        using var client = _fixture.Factory.CreateRoleClient(role);

        var response = await client.GetAsync(ValidUrl);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Client_CannotViewResourceSchedule()
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Client");

        var response = await client.GetAsync(ValidUrl);

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);
    }

    [Fact]
    public async Task AnonymousUser_CannotViewResourceSchedule()
    {
        using var client =
            _fixture.Factory.CreateRoleClient();

        var response = await client.GetAsync(ValidUrl);

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    [Theory]
    [InlineData(
        "2026-12-15T20:00:00Z",
        "2026-12-15T14:00:00Z")]
    [InlineData(
        "2026-12-15T14:00:00Z",
        "2026-12-15T14:00:00Z")]
    public async Task InvalidRange_ReturnsBadRequest(
        string start,
        string end)
    {
        using var client =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await client.GetAsync(
            "/api/v1/reservations/schedule" +
            $"?start={start}&end={end}");

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);
    }
}
