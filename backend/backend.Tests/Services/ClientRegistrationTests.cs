using backend.Models.Clients;
using backend.Services.Clients;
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
        _service = new ClientService(_repository);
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

    [Fact]
    public async Task CreateClientAsync_NullEmail_IsAccepted()
    {
        await _service.CreateClientAsync(
            "auth0|client",
            "Test Client",
            null,
            "5145551234");

        var client = Assert.Single(_repository.Clients);

        Assert.Null(client.Email);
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