using System.Net;
using System.Net.Http.Json;
using backend.Data;
using backend.DTOs.ClientManagement;
using backend.DTOs.AppointmentBooking.Appointment.Client;
using backend.Models.ClientManagement;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// SLK-65: clients reach their own data and nothing else.
/// The X-Test-Role header signs in as "test-{role}" (see TestAuthenticationHandler).
/// </summary>
public class ClientsApiTests
    : IClassFixture<ScheduleIntegrationFixture>, IAsyncLifetime
{
    private const string TestClientUserId = "test-client";

    private readonly ScheduleIntegrationFixture _fixture;

    private ClientId _otherClientId;

    public ClientsApiTests(ScheduleIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    public async Task InitializeAsync()
    {
        using var scope = _fixture.Factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();

        // Link the fixture's client to the test Client login.
        var client = await context.Clients.FirstAsync(c => c.ClientId == _fixture.ClientId);
        client.AuthUserId = TestClientUserId;

        var other = await context.Clients.FirstOrDefaultAsync(c => c.Email == "other@example.com");
        if (other is null)
        {
            other = new Client
            {
                FullName = "Other Client",
                Email = "other@example.com",
                PhoneNumber = "514-555-0199",
                AuthUserId = "someone-else"
            };
            context.Clients.Add(other);
        }

        await context.SaveChangesAsync();
        _otherClientId = other.ClientId;
    }

    public Task DisposeAsync() => Task.CompletedTask;

    private static async Task AssertCode(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        Assert.Equal(code, body!["code"]);
    }

    [Theory]
    [InlineData("v1")]
    [InlineData("v2")]
    public async Task Client_CanReadOwnProfile(string version)
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var profile = await http.GetFromJsonAsync<ClientProfileDTO>($"/api/{version}/clients/me");

        Assert.Equal(_fixture.ClientId.Value.ToString(), profile!.ClientId);
        Assert.Equal("Active", profile.Status);
        Assert.Equal("Email", profile.NotificationPreference);
        Assert.False(profile.CanBookRecurring);
    }

    [Fact]
    public async Task Client_CanReadOwnSchedule()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var appointments = await http.GetFromJsonAsync<List<ClientAppointmentDTO>>("/api/v1/clients/me/appointments");

        Assert.Equal(2, appointments!.Count);
        Assert.Contains(appointments, a => a.AppointmentId == _fixture.AppointmentId.ToString());
    }

    [Fact]
    public async Task Client_CanReadOwnRecordById()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var response = await http.GetAsync($"/api/v1/clients/{_fixture.ClientId.Value}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Client_CannotReadAnotherClient()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var response = await http.GetAsync($"/api/v1/clients/{_otherClientId.Value}");

        await AssertCode(response, HttpStatusCode.Forbidden, "ACCESS_DENIED");
    }

    [Fact]
    public async Task Client_GetsForbiddenForUnknownId_SoIdsAreNotRevealed()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var response = await http.GetAsync("/api/v1/clients/999999");

        await AssertCode(response, HttpStatusCode.Forbidden, "ACCESS_DENIED");
    }

    [Fact]
    public async Task Client_CannotUseOwnerOnlySchedule()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var response = await http.GetAsync("/api/v1/schedule?date=2026-12-01&view=day");

        await AssertCode(response, HttpStatusCode.Forbidden, "ACCESS_DENIED");
    }

    [Theory]
    [InlineData("Owner")]
    [InlineData("Artist")]
    public async Task OtherRoles_CannotUseClientOnlyEndpoints(string role)
    {
        using var http = _fixture.Factory.CreateRoleClient(role);

        var response = await http.GetAsync("/api/v1/clients/me/appointments");

        await AssertCode(response, HttpStatusCode.Forbidden, "ACCESS_DENIED");
    }

    [Fact]
    public async Task Owner_CanReadAnyClient_And404ForUnknown()
    {
        using var http = _fixture.Factory.CreateRoleClient("Owner");

        Assert.Equal(HttpStatusCode.OK, (await http.GetAsync($"/api/v1/clients/{_otherClientId.Value}")).StatusCode);
        await AssertCode(await http.GetAsync("/api/v1/clients/999999"), HttpStatusCode.NotFound, "CLIENT_PROFILE_NOT_FOUND");
    }

    [Fact]
    public async Task Artist_CannotReadClientRecords()
    {
        using var http = _fixture.Factory.CreateRoleClient("Artist");

        var response = await http.GetAsync($"/api/v1/clients/{_fixture.ClientId.Value}");

        await AssertCode(response, HttpStatusCode.Forbidden, "ACCESS_DENIED");
    }

    [Theory]
    [InlineData("/api/v1/clients/me")]
    [InlineData("/api/v1/clients/me/appointments")]
    public async Task Anonymous_GetsNotAuthenticated(string url)
    {
        using var http = _fixture.Factory.CreateRoleClient();

        var response = await http.GetAsync(url);

        await AssertCode(response, HttpStatusCode.Unauthorized, "NOT_AUTHENTICATED");
    }

    // ---- SLK-39: view available schedule ----

    [Fact]
    public async Task Client_CanBrowseSchedule_WithOwnAppointmentMarked()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var schedule = await http.GetFromJsonAsync<ClientScheduleResponseDTO>(
            $"/api/v1/clients/{_fixture.ClientId.Value}/appointments?date=2026-12-01&view=day");

        // The fixture's paid appointment is 14:00 UTC = 09:00 in Montréal, 60 minutes.
        var nineAm = schedule!.TimeSlots.Single(s =>
            s.StartTime == new DateTimeOffset(2026, 12, 1, 9, 0, 0, TimeSpan.FromHours(-5)));
        Assert.Equal(ClientSlotStatus.Mine, nineAm.Status);
        Assert.Equal(_fixture.AppointmentId.ToString(), nineAm.AppointmentId);
    }

    [Theory]
    [InlineData("?view=day", "SCHEDULE_DATE_REQUIRED")]
    [InlineData("?date=2026-12-01&view=month", "INVALID_SCHEDULE_VIEW")]
    public async Task Schedule_RejectsBadQueries(string query, string code)
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var url = $"/api/v1/clients/{_fixture.ClientId.Value}/appointments{query}";
        await AssertCode(await http.GetAsync(url), HttpStatusCode.BadRequest, code);
    }

    [Fact]
    public async Task Client_CannotBrowseAnotherClientsSchedule()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var response = await http.GetAsync(
            $"/api/v1/clients/{_otherClientId.Value}/appointments?date=2026-12-01&view=day");

        await AssertCode(response, HttpStatusCode.Forbidden, "ACCESS_DENIED");
    }

    [Fact]
    public async Task Artist_CannotUseTheClientSchedule()
    {
        using var http = _fixture.Factory.CreateRoleClient("Artist");

        var response = await http.GetAsync(
            $"/api/v1/clients/{_fixture.ClientId.Value}/appointments?date=2026-12-01&view=day");

        await AssertCode(response, HttpStatusCode.Forbidden, "ACCESS_DENIED");
    }

    [Fact]
    public async Task Owner_CanSeeAClientsSchedule_ToBookForThem()
    {
        // SLK-27: the owner books on a client's behalf from the same page.
        using var http = _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.GetAsync(
            $"/api/v1/clients/{_fixture.ClientId.Value}/appointments?date=2026-12-01&view=day");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
    [Fact]
    public async Task Client_CanUpdateOwnProfile_AndChangesPersist()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        const string url = "/api/v1/clients/me";

        var original =
            await http.GetFromJsonAsync<ClientProfileDTO>(url);

        Assert.NotNull(original);

        var request = new UpdateOwnProfileDTO
        {
            FullName = "Updated Client",
            Email = "updated@example.com",
            PhoneNumber = "5145559999"
        };

        try
        {
            var response = await http.PutAsJsonAsync(url, request);

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);

            var updated =
                await response.Content.ReadFromJsonAsync<ClientProfileDTO>();

            Assert.NotNull(updated);
            Assert.Equal(original.ClientId, updated.ClientId);
            Assert.Equal(request.FullName, updated.FullName);
            Assert.Equal(request.Email, updated.Email);
            Assert.Equal(request.PhoneNumber, updated.PhoneNumber);

            var persisted =
                await http.GetFromJsonAsync<ClientProfileDTO>(url);

            Assert.NotNull(persisted);
            Assert.Equal(request.FullName, persisted.FullName);
            Assert.Equal(request.Email, persisted.Email);
            Assert.Equal(request.PhoneNumber, persisted.PhoneNumber);

            // Verify that the owner's view also receives the update.
            using var owner =
                _fixture.Factory.CreateRoleClient("Owner");

            var ownerProfile =
                await owner.GetFromJsonAsync<OwnerClientProfileDTO>(
                    $"/api/v1/clients/{original.ClientId}/owner-profile");

            Assert.NotNull(ownerProfile);
            Assert.Equal(request.FullName, ownerProfile.FullName);
            Assert.Equal(request.Email, ownerProfile.Email);
            Assert.Equal(request.PhoneNumber, ownerProfile.PhoneNumber);
        }
        finally
        {
            // Restore the shared integration fixture.
            using var scope =
                _fixture.Factory.Services.CreateScope();

            var context =
                scope.ServiceProvider.GetRequiredService<SalonKDbContext>();

            var client = await context.Clients.FirstAsync(
                c => c.ClientId == _fixture.ClientId);

            client.FullName = original.FullName;
            client.Email = original.Email ?? string.Empty;
            client.PhoneNumber = original.PhoneNumber;

            await context.SaveChangesAsync();
        }
    }

    [Theory]
    [InlineData("", "valid@example.com", "5145551234")]
    [InlineData("Client123", "valid@example.com", "5145551234")]
    [InlineData("Valid Client", "invalid-email", "5145551234")]
    [InlineData("Valid Client", "", "5145551234")]
    [InlineData("Valid Client", "valid@example.com", "123")]
    [InlineData("Valid Client", "valid@example.com", "abcdefghij")]
    public async Task Client_CannotUpdateProfileWithInvalidInformation(
        string name,
        string email,
        string phone)
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        const string url = "/api/v1/clients/me";

        var original =
            await http.GetFromJsonAsync<ClientProfileDTO>(url);

        Assert.NotNull(original);

        var response = await http.PutAsJsonAsync(
            url,
            new UpdateOwnProfileDTO
            {
                FullName = name,
                Email = email,
                PhoneNumber = phone
            });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var current =
            await http.GetFromJsonAsync<ClientProfileDTO>(url);

        Assert.NotNull(current);
        Assert.Equal(original.FullName, current.FullName);
        Assert.Equal(original.Email, current.Email);
        Assert.Equal(original.PhoneNumber, current.PhoneNumber);
    }

    [Theory]
    [InlineData("Owner")]
    [InlineData("Artist")]
    public async Task OtherRoles_CannotUpdateClientOwnProfile(string role)
    {
        using var http = _fixture.Factory.CreateRoleClient(role);

        var response = await http.PutAsJsonAsync(
            "/api/v1/clients/me",
            new UpdateOwnProfileDTO
            {
                FullName = "Updated Client",
                Email = "updated@example.com",
                PhoneNumber = "5145559999"
            });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Anonymous_CannotUpdateClientProfile()
    {
        using var http = _fixture.Factory.CreateRoleClient();

        var response = await http.PutAsJsonAsync(
            "/api/v1/clients/me",
            new UpdateOwnProfileDTO
            {
                FullName = "Updated Client",
                Email = "updated@example.com",
                PhoneNumber = "5145559999"
            });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Client_CannotUseOwnerProfileUpdateEndpoint()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        var response = await http.PutAsJsonAsync(
            $"/api/v1/clients/{_otherClientId.Value}/owner-profile",
            new UpdateClientProfileDTO
            {
                FullName = "Unauthorized Update",
                Email = "unauthorized@example.com",
                PhoneNumber = "5145559999",
                Notes = "Unauthorized notes"
            });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Client_CannotModifyRestrictedProfileProperties()
    {
        using var http = _fixture.Factory.CreateRoleClient("Client");

        using var scope = _fixture.Factory.Services.CreateScope();

        var context =
            scope.ServiceProvider.GetRequiredService<SalonKDbContext>();

        var original = await context.Clients
            .AsNoTracking()
            .FirstAsync(c => c.ClientId == _fixture.ClientId);

        var otherBefore = await context.Clients
            .AsNoTracking()
            .FirstAsync(c => c.ClientId == _otherClientId);

        var response = await http.PutAsJsonAsync(
            "/api/v1/clients/me",
            new
            {
                fullName = original.FullName,
                email = original.Email,
                phoneNumber = "5145559999",
                clientId = _otherClientId.Value.ToString(),
                notes = "Unauthorized notes",
                status = "Blocked",
                canBookRecurring = !original.CanBookRecurring,
                authUserId = "auth0|unauthorized"
            });

        try
        {
            Assert.True(
                response.StatusCode == HttpStatusCode.OK ||
                response.StatusCode == HttpStatusCode.BadRequest);

            var current = await context.Clients
                .AsNoTracking()
                .FirstAsync(c => c.ClientId == _fixture.ClientId);

            Assert.Equal(original.Notes, current.Notes);
            Assert.Equal(original.Status, current.Status);
            Assert.Equal(
                original.CanBookRecurring,
                current.CanBookRecurring);
            Assert.Equal(original.AuthUserId, current.AuthUserId);

            var otherAfter = await context.Clients
                .AsNoTracking()
                .FirstAsync(c => c.ClientId == _otherClientId);

            Assert.Equal(otherBefore.FullName, otherAfter.FullName);
            Assert.Equal(otherBefore.Email, otherAfter.Email);
            Assert.Equal(otherBefore.PhoneNumber, otherAfter.PhoneNumber);
        }
        finally
        {
            var client = await context.Clients.FirstAsync(
                c => c.ClientId == _fixture.ClientId);

            client.PhoneNumber = original.PhoneNumber;

            await context.SaveChangesAsync();
        }
    }
}
