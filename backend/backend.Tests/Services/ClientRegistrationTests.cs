using backend.Models.ClientManagement;
using backend.Services.ClientManagement;
using backend.Services.AppointmentBooking.Appointment.Client;
using backend.Tests.TestDoubles;
using Xunit;

namespace backend.Tests.Services;

public class ClientRegistrationTests
{
    private readonly TestClientRepository _repository;
    private readonly ClientService _service;

    public ClientRegistrationTests()
    {
        _repository = new TestClientRepository();
        _service = new ClientService(_repository, new ClientReportQueryService(new TestClientReportRepository()));
    }

    [Fact]
    public async Task CreateClientAsync_CreatesClient()
    {
        await _service.CreateClientAsync(
            "auth0|client",
            "Test Client",
            "client@example.com",
            "5145551234");

        var client = Assert.Single(_repository.Clients);

        Assert.Equal("auth0|client", client.AuthUserId);
        Assert.Equal("Test Client", client.FullName);
        Assert.Equal("client@example.com", client.Email);
        Assert.Equal("5145551234", client.PhoneNumber);
    }

    [Fact]
    public async Task CreateClientAsync_TrimsInput()
    {
        await _service.CreateClientAsync(
            "auth0|client",
            "  Test Client  ",
            "  client@example.com  ",
            "  5145551234  ");

        var client = Assert.Single(_repository.Clients);

        Assert.Equal("Test Client", client.FullName);
        Assert.Equal("client@example.com", client.Email);
        Assert.Equal("5145551234", client.PhoneNumber);
    }

    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    public async Task CreateClientAsync_WithoutPhoneNumber_CreatesClient(
        string phoneNumber)
    {
        await _service.CreateClientAsync(
            "auth0|client",
            "Test Client",
            "client@example.com",
            phoneNumber);

        var client = Assert.Single(_repository.Clients);

        Assert.Equal("auth0|client", client.AuthUserId);
        Assert.Equal("Test Client", client.FullName);
        Assert.Equal("client@example.com", client.Email);
        Assert.Equal(string.Empty, client.PhoneNumber);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" ")]
    public async Task CreateClientAsync_MissingEmail_ThrowsException(
        string? email)
    {
        await Assert.ThrowsAsync<ArgumentException>(
            () => _service.CreateClientAsync(
                "auth0|client",
                "Test Client",
                email!,
                "5145551234"));

        Assert.Empty(_repository.Clients);
    }

    [Fact]
    public async Task ExistsAsync_ExistingClient_ReturnsTrue()
    {
        _repository.Clients.Add(new Client
        {
            AuthUserId = "auth0|client"
        });

        var exists = await _service.ExistsAsync(
            "auth0|client");

        Assert.True(exists);
    }

    [Fact]
    public async Task ExistsAsync_UnknownClient_ReturnsFalse()
    {
        var exists = await _service.ExistsAsync(
            "auth0|unknown");

        Assert.False(exists);
    }

    [Fact]
    public async Task ExistsAsync_DifferentAuthUserId_ReturnsFalse()
    {
        _repository.Clients.Add(new Client
        {
            AuthUserId = "auth0|another-client"
        });

        var exists = await _service.ExistsAsync(
            "auth0|client");

        Assert.False(exists);
    }
}