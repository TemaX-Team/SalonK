using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Data;
using backend.DTOs.ClientManagement;
using backend.Models.ClientManagement;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

public class OwnerClientsApiTests
    : IClassFixture<ScheduleIntegrationFixture>, IAsyncLifetime
{
    private readonly ScheduleIntegrationFixture _fixture;

    private ClientId _clientId;

    public OwnerClientsApiTests(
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

        var client = await context.Clients.FirstAsync(
            c => c.ClientId == _fixture.ClientId);

        client.FullName = "Maria Garcia";
        client.Email = "maria@example.com";
        client.PhoneNumber = "5145550105";
        client.Notes = "Private owner notes";
        client.AuthUserId = "test-client";

        await context.SaveChangesAsync();

        _clientId = client.ClientId;
    }

    public Task DisposeAsync() => Task.CompletedTask;

    private string ProfileUrl(string version = "v2") =>
        $"/api/{version}/clients/{_clientId.Value}/owner-profile";

    private static UpdateClientProfileDTO ValidRequest() => new()
    {
        FullName = "Maria Updated",
        Email = "updated@example.com",
        PhoneNumber = "+15145550123",
        Notes = "Updated private notes"
    };

    [Theory]
    [InlineData("v1")]
    [InlineData("v2")]
    public async Task Owner_CanBrowseClients(string version)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var clients = await http
            .GetFromJsonAsync<List<OwnerClientSummaryDTO>>(
                $"/api/{version}/clients");

        Assert.NotNull(clients);

        Assert.Contains(
            clients,
            c => c.ClientId == _clientId.Value.ToString());
    }

    [Theory]
    [InlineData("Maria")]
    [InlineData("MARIA")]
    [InlineData("Garcia")]
    [InlineData("maria@example.com")]
    [InlineData("5145550105")]
    public async Task Owner_CanSearchClients(string searchTerm)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var clients = await http
            .GetFromJsonAsync<List<OwnerClientSummaryDTO>>(
                $"/api/v2/clients?searchTerm={Uri.EscapeDataString(searchTerm)}");

        Assert.NotNull(clients);

        Assert.Contains(
            clients,
            c => c.ClientId == _clientId.Value.ToString());
    }

    [Fact]
    public async Task Search_ReturnsEmpty_WhenNoMatch()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var clients = await http
            .GetFromJsonAsync<List<OwnerClientSummaryDTO>>(
                "/api/v2/clients?searchTerm=nonexistent-client-987654");

        Assert.NotNull(clients);
        Assert.Empty(clients);
    }

    [Theory]
    [InlineData("v1")]
    [InlineData("v2")]
    public async Task Owner_CanReadFullProfile(string version)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var profile = await http
            .GetFromJsonAsync<OwnerClientProfileDTO>(
                ProfileUrl(version));

        Assert.NotNull(profile);
        Assert.Equal(_clientId.Value.ToString(), profile.ClientId);
        Assert.Equal("Maria Garcia", profile.FullName);
        Assert.Equal("maria@example.com", profile.Email);
        Assert.Equal("5145550105", profile.PhoneNumber);
        Assert.Equal("Private owner notes", profile.Notes);
    }

    [Fact]
    public async Task Owner_CanReadAppointmentHistory()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var profile = await http
            .GetFromJsonAsync<OwnerClientProfileDTO>(
                ProfileUrl());

        Assert.NotNull(profile);
        Assert.Equal(2, profile.AppointmentHistory.Count);

        Assert.True(
            profile.AppointmentHistory[0].StartTime >=
            profile.AppointmentHistory[1].StartTime);
    }

    [Theory]
    [InlineData("v1")]
    [InlineData("v2")]
    public async Task Owner_CanUpdateProfile(string version)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.PutAsJsonAsync(
            ProfileUrl(version),
            ValidRequest());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var profile = await response.Content
            .ReadFromJsonAsync<OwnerClientProfileDTO>();

        Assert.NotNull(profile);
        Assert.Equal("Maria Updated", profile.FullName);
        Assert.Equal("updated@example.com", profile.Email);
        Assert.Equal("+15145550123", profile.PhoneNumber);
        Assert.Equal("Updated private notes", profile.Notes);
    }

    [Fact]
    public async Task UpdateProfile_PersistsChangesInDatabase()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.PutAsJsonAsync(
            ProfileUrl(),
            ValidRequest());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var client = await context.Clients
            .AsNoTracking()
            .SingleAsync(c => c.ClientId == _clientId);

        Assert.Equal("Maria Updated", client.FullName);
        Assert.Equal("updated@example.com", client.Email);
        Assert.Equal("+15145550123", client.PhoneNumber);
        Assert.Equal("Updated private notes", client.Notes);
        Assert.Equal("test-client", client.AuthUserId);
    }

    [Fact]
    public async Task Owner_CanClearNotes()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var request = ValidRequest();
        request.Notes = "";

        var response = await http.PutAsJsonAsync(
            ProfileUrl(),
            request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var profile = await response.Content
            .ReadFromJsonAsync<OwnerClientProfileDTO>();

        Assert.NotNull(profile);
        Assert.Null(profile.Notes);
    }

    [Theory]
    [InlineData("0")]
    [InlineData("abc")]
    [InlineData("999999")]
    public async Task Owner_GetsNotFound_WhenClientDoesNotExist(
        string clientId)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.GetAsync(
            $"/api/v2/clients/{clientId}/owner-profile");

        Assert.Equal(
            HttpStatusCode.NotFound,
            response.StatusCode);

        var body = await response.Content
            .ReadFromJsonAsync<Dictionary<string, string>>();

        Assert.Equal(
            "CLIENT_PROFILE_NOT_FOUND",
            body!["code"]);
    }

    [Theory]
    [InlineData("0")]
    [InlineData("abc")]
    [InlineData("999999")]
    public async Task Update_ReturnsNotFound_WhenClientDoesNotExist(
        string clientId)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.PutAsJsonAsync(
            $"/api/v2/clients/{clientId}/owner-profile",
            ValidRequest());

        Assert.Equal(
            HttpStatusCode.NotFound,
            response.StatusCode);
    }

    [Theory]
    [InlineData("Client")]
    [InlineData("Artist")]
    public async Task NonOwners_CannotBrowseClients(string role)
    {
        using var http =
            _fixture.Factory.CreateRoleClient(role);

        var response = await http.GetAsync("/api/v2/clients");

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);
    }

    [Theory]
    [InlineData("Client")]
    [InlineData("Artist")]
    public async Task NonOwners_CannotReadOwnerProfile(string role)
    {
        using var http =
            _fixture.Factory.CreateRoleClient(role);

        var response = await http.GetAsync(ProfileUrl());

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);
    }

    [Theory]
    [InlineData("Client")]
    [InlineData("Artist")]
    public async Task NonOwners_CannotUpdateProfile(string role)
    {
        using var http =
            _fixture.Factory.CreateRoleClient(role);

        var response = await http.PutAsJsonAsync(
            ProfileUrl(),
            ValidRequest());

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);
    }

    [Fact]
    public async Task Anonymous_CannotBrowseClients()
    {
        using var http =
            _fixture.Factory.CreateRoleClient();

        var response = await http.GetAsync("/api/v2/clients");

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    [Fact]
    public async Task Anonymous_CannotReadOwnerProfile()
    {
        using var http =
            _fixture.Factory.CreateRoleClient();

        var response = await http.GetAsync(ProfileUrl());

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    [Fact]
    public async Task Anonymous_CannotUpdateProfile()
    {
        using var http =
            _fixture.Factory.CreateRoleClient();

        var response = await http.PutAsJsonAsync(
            ProfileUrl(),
            ValidRequest());

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    [Fact]
    public async Task Client_CannotSeePrivateNotes()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Client");

        var response = await http.GetAsync(
            "/api/v2/clients/me");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var json = await response.Content.ReadAsStringAsync();

        using var document = JsonDocument.Parse(json);

        Assert.False(
            document.RootElement.TryGetProperty(
                "notes", out _));

        Assert.DoesNotContain("Private owner notes", json);
    }

    [Fact]
    public async Task SearchResults_DoNotExposePrivateNotes()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.GetAsync("/api/v2/clients");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var json = await response.Content.ReadAsStringAsync();

        using var document = JsonDocument.Parse(json);

        foreach (var client in document.RootElement.EnumerateArray())
        {
            Assert.False(client.TryGetProperty("notes", out _));
            Assert.False(
                client.TryGetProperty("appointmentHistory", out _));
        }
    }

    [Theory]
    [InlineData("", "valid@example.com", "5145550105")]
    [InlineData("Maria", "invalid-email", "5145550105")]
    [InlineData("Maria", "valid@example.com", "abc")]
    public async Task Update_RejectsInvalidInput(
        string name,
        string email,
        string phone)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var request = new UpdateClientProfileDTO
        {
            FullName = name,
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