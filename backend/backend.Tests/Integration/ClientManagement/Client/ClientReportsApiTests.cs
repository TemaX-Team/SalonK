using backend.Repositories.ClientManagement;

using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Data;
using backend.DTOs.ClientManagement;
using backend.Models.ClientManagement;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

public class ClientReportsApiTests
    : IClassFixture<ScheduleIntegrationFixture>, IAsyncLifetime
{
    private readonly ScheduleIntegrationFixture _fixture;
    private ClientId _clientId;

    public ClientReportsApiTests(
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

        client.AuthUserId = "test-client";
        client.Status = ClientStatus.Active;

        _clientId = client.ClientId;

        await context.ClientReports
            .Where(r => r.ClientId == _clientId)
            .ExecuteDeleteAsync();

        await context.SaveChangesAsync();
    }

    public async Task DisposeAsync()
    {
        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        await context.ClientReports
            .Where(r => r.ClientId == _clientId)
            .ExecuteDeleteAsync();
    }

    private string ReportsUrl(string version = "v2") =>
        $"/api/{version}/clients/{_clientId.Value}/reports";

    private static CreateClientReportDTO ValidRequest() => new()
    {
        Reason = ClientReportReason.NoShow,
        Notes = "Missed appointment"
    };

    [Theory]
    [InlineData("v1")]
    [InlineData("v2")]
    public async Task Owner_CanCreateReport(string version)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.PostAsJsonAsync(
            ReportsUrl(version),
            ValidRequest());

        Assert.Equal(
            HttpStatusCode.Created,
            response.StatusCode);

        var report = await response.Content
            .ReadFromJsonAsync<ClientReportDTO>();

        Assert.NotNull(report);
        Assert.False(
            string.IsNullOrWhiteSpace(report.ClientReportId));
        Assert.Equal("NoShow", report.Reason);
        Assert.Equal("Missed appointment", report.Notes);
    }

    [Theory]
    [InlineData(ClientReportReason.NoShow)]
    [InlineData(ClientReportReason.RequestedModification)]
    [InlineData(ClientReportReason.DifficultClient)]
    public async Task Owner_CanUseEveryReportReason(
        ClientReportReason reason)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var request = new CreateClientReportDTO
        {
            Reason = reason
        };

        var response = await http.PostAsJsonAsync(
            ReportsUrl(),
            request);

        Assert.Equal(
            HttpStatusCode.Created,
            response.StatusCode);

        var report = await response.Content
            .ReadFromJsonAsync<ClientReportDTO>();

        Assert.NotNull(report);
        Assert.Equal(reason.ToString(), report.Reason);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Owner_CanCreateReportWithoutNotes(
        string? notes)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var request = ValidRequest();
        request.Notes = notes;

        var response = await http.PostAsJsonAsync(
            ReportsUrl(),
            request);

        Assert.Equal(
            HttpStatusCode.Created,
            response.StatusCode);

        var report = await response.Content
            .ReadFromJsonAsync<ClientReportDTO>();

        Assert.NotNull(report);
        Assert.Null(report.Notes);
    }

    [Fact]
    public async Task CreateReport_TrimsNotes()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var request = ValidRequest();
        request.Notes = "   Missed appointment   ";

        var response = await http.PostAsJsonAsync(
            ReportsUrl(),
            request);

        Assert.Equal(
            HttpStatusCode.Created,
            response.StatusCode);

        var report = await response.Content
            .ReadFromJsonAsync<ClientReportDTO>();

        Assert.NotNull(report);
        Assert.Equal("Missed appointment", report.Notes);
    }

    [Fact]
    public async Task CreateReport_PersistsInDatabase()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.PostAsJsonAsync(
            ReportsUrl(),
            ValidRequest());

        Assert.Equal(
            HttpStatusCode.Created,
            response.StatusCode);

        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var report = await context.ClientReports
            .AsNoTracking()
            .SingleAsync(r => r.ClientId == _clientId);

        Assert.Equal(
            ClientReportReason.NoShow,
            report.Reason);

        Assert.Equal(
            "Missed appointment",
            report.Notes);

        Assert.True(
            report.CreatedAt <= DateTime.UtcNow);
    }

    [Fact]
    public async Task Owner_GetsEmptyReportHistory()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var reports = await http
            .GetFromJsonAsync<ClientReportsDTO>(
                ReportsUrl());

        Assert.NotNull(reports);
        Assert.Equal(0, reports.TotalReports);
        Assert.Empty(reports.Reports);
    }

    [Theory]
    [InlineData("v1")]
    [InlineData("v2")]
    public async Task Owner_CanReadReportHistory(
        string version)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var first = await http.PostAsJsonAsync(
            ReportsUrl(),
            ValidRequest());

        first.EnsureSuccessStatusCode();

        var second = await http.PostAsJsonAsync(
            ReportsUrl(),
            new CreateClientReportDTO
            {
                Reason = ClientReportReason.DifficultClient,
                Notes = "Second report"
            });

        second.EnsureSuccessStatusCode();

        var reports = await http
            .GetFromJsonAsync<ClientReportsDTO>(
                ReportsUrl(version));

        Assert.NotNull(reports);
        Assert.Equal(_clientId.Value.ToString(), reports.ClientId);
        Assert.Equal(2, reports.TotalReports);
        Assert.Equal(2, reports.Reports.Count);

        Assert.Equal(
            "DifficultClient",
            reports.Reports[0].Reason);

        Assert.Equal(
            "NoShow",
            reports.Reports[1].Reason);
    }

    [Fact]
    public async Task Reports_AreSeparatedByClient()
    {
        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var otherClient = new Client
        {
            FullName = "Other Test Client",
            Email = $"{Guid.NewGuid()}@example.com",
            PhoneNumber = "5145550199"
        };

        context.Clients.Add(otherClient);
        await context.SaveChangesAsync();

        try
        {
            using var http =
                _fixture.Factory.CreateRoleClient("Owner");

            var response = await http.PostAsJsonAsync(
                ReportsUrl(),
                ValidRequest());

            response.EnsureSuccessStatusCode();

            var otherReports = await http
                .GetFromJsonAsync<ClientReportsDTO>(
                    $"/api/v2/clients/{otherClient.ClientId.Value}/reports");

            Assert.NotNull(otherReports);
            Assert.Equal(0, otherReports.TotalReports);
            Assert.Empty(otherReports.Reports);
        }
        finally
        {
            context.Clients.Remove(otherClient);
            await context.SaveChangesAsync();
        }
    }

    [Theory]
    [InlineData(null)]
    [InlineData(0)]
    [InlineData(99)]
    [InlineData(-1)]
    public async Task CreateReport_RejectsInvalidReason(
        int? reason)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.PostAsJsonAsync(
            ReportsUrl(),
            new
            {
                reason,
                notes = "Invalid report"
            });

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);
    }

    [Fact]
    public async Task CreateReport_RejectsOversizedNotes()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var request = ValidRequest();
        request.Notes = new string('A', 2001);

        var response = await http.PostAsJsonAsync(
            ReportsUrl(),
            request);

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);
    }

    [Theory]
    [InlineData("0")]
    [InlineData("abc")]
    [InlineData("999999")]
    public async Task GetReports_ReturnsNotFound(
        string clientId)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.GetAsync(
            $"/api/v2/clients/{clientId}/reports");

        Assert.Equal(
            HttpStatusCode.NotFound,
            response.StatusCode);
    }

    [Theory]
    [InlineData("0")]
    [InlineData("abc")]
    [InlineData("999999")]
    public async Task CreateReport_ReturnsNotFound(
        string clientId)
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        var response = await http.PostAsJsonAsync(
            $"/api/v2/clients/{clientId}/reports",
            ValidRequest());

        Assert.Equal(
            HttpStatusCode.NotFound,
            response.StatusCode);
    }

    [Theory]
    [InlineData("Client")]
    [InlineData("Artist")]
    public async Task NonOwners_CannotReadReports(
        string role)
    {
        using var http =
            _fixture.Factory.CreateRoleClient(role);

        var response = await http.GetAsync(
            ReportsUrl());

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);
    }

    [Theory]
    [InlineData("Client")]
    [InlineData("Artist")]
    public async Task NonOwners_CannotCreateReports(
        string role)
    {
        using var http =
            _fixture.Factory.CreateRoleClient(role);

        var response = await http.PostAsJsonAsync(
            ReportsUrl(),
            ValidRequest());

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);
    }

    [Fact]
    public async Task Anonymous_CannotReadReports()
    {
        using var http =
            _fixture.Factory.CreateRoleClient();

        var response = await http.GetAsync(
            ReportsUrl());

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    [Fact]
    public async Task Anonymous_CannotCreateReports()
    {
        using var http =
            _fixture.Factory.CreateRoleClient();

        var response = await http.PostAsJsonAsync(
            ReportsUrl(),
            ValidRequest());

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);
    }

    [Fact]
    public async Task ClientProfile_DoesNotExposeReports()
    {
        using var owner =
            _fixture.Factory.CreateRoleClient("Owner");

        var request = ValidRequest();
        request.Notes = "Confidential incident details";

        var created = await owner.PostAsJsonAsync(
            ReportsUrl(),
            request);

        created.EnsureSuccessStatusCode();

        using var client =
            _fixture.Factory.CreateRoleClient("Client");

        var response = await client.GetAsync(
            "/api/v2/clients/me");

        Assert.Equal(
            HttpStatusCode.OK,
            response.StatusCode);

        var json = await response.Content
            .ReadAsStringAsync();

        using var document = JsonDocument.Parse(json);

        Assert.False(
            document.RootElement.TryGetProperty(
                "reports", out _));

        Assert.False(
            document.RootElement.TryGetProperty(
                "totalReports", out _));

        Assert.DoesNotContain(
            "Confidential incident details",
            json);
    }

    [Fact]
    public async Task CreatingReports_DoesNotChangeClientStatus()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        for (var i = 0; i < 5; i++)
        {
            var response = await http.PostAsJsonAsync(
                ReportsUrl(),
                ValidRequest());

            response.EnsureSuccessStatusCode();
        }

        using var scope =
            _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var client = await context.Clients
            .AsNoTracking()
            .SingleAsync(c => c.ClientId == _clientId);

        Assert.Equal(ClientStatus.Active, client.Status);
    }
    [Fact]
    public async Task Repository_CountReturnsZero_WhenNoReports()
    {
        using var scope =
            _fixture.Factory.Services.CreateScope();

        var repository = scope.ServiceProvider
            .GetRequiredService<IClientReportRepository>();

        var count = await repository.CountByClientIdAsync(
            _clientId);

        Assert.Equal(0, count);
    }

    [Fact]
    public async Task Repository_CountReturnsCorrectTotal()
    {
        using var http =
            _fixture.Factory.CreateRoleClient("Owner");

        for (var i = 0; i < 3; i++)
        {
            var response = await http.PostAsJsonAsync(
                ReportsUrl(),
                ValidRequest());

            response.EnsureSuccessStatusCode();
        }

        using var scope =
            _fixture.Factory.Services.CreateScope();

        var repository = scope.ServiceProvider
            .GetRequiredService<IClientReportRepository>();

        var count = await repository.CountByClientIdAsync(
            _clientId);

        Assert.Equal(3, count);
        }
        [Theory]
        [InlineData(0, false)]
        [InlineData(1, false)]
        [InlineData(2, false)]
        [InlineData(3, true)]
        [InlineData(4, true)]
        [InlineData(10, true)]
        public async Task SLK47_ReportHistory_ReturnsCorrectFlag(
            int reportCount,
            bool expectedFlag)
        {
            using var http =
                _fixture.Factory.CreateRoleClient("Owner");

            for (var i = 0; i < reportCount; i++)
            {
                var response = await http.PostAsJsonAsync(
                    ReportsUrl(),
                    ValidRequest());

                response.EnsureSuccessStatusCode();
            }

            var reports = await http
                .GetFromJsonAsync<ClientReportsDTO>(
                    ReportsUrl());

            Assert.NotNull(reports);
            Assert.Equal(reportCount, reports.TotalReports);
            Assert.Equal(expectedFlag, reports.IsFlagged);
            Assert.Equal(3, reports.FlagThreshold);
        }

        [Theory]
        [InlineData(0, false)]
        [InlineData(2, false)]
        [InlineData(3, true)]
        [InlineData(5, true)]
        public async Task SLK47_OwnerProfile_ReturnsCorrectFlag(
            int reportCount,
            bool expectedFlag)
        {
            using var http =
                _fixture.Factory.CreateRoleClient("Owner");

            for (var i = 0; i < reportCount; i++)
            {
                var response = await http.PostAsJsonAsync(
                    ReportsUrl(),
                    ValidRequest());

                response.EnsureSuccessStatusCode();
            }

            var profile = await http
                .GetFromJsonAsync<OwnerClientProfileDTO>(
                    $"/api/v2/clients/{_clientId.Value}/owner-profile");

            Assert.NotNull(profile);
            Assert.Equal(expectedFlag, profile.IsFlagged);
        }

        [Fact]
        public async Task SLK47_ClientCannotSeeOwnFlag()
        {
            using var owner =
                _fixture.Factory.CreateRoleClient("Owner");

            for (var i = 0; i < 3; i++)
            {
                var response = await owner.PostAsJsonAsync(
                    ReportsUrl(),
                    ValidRequest());

                response.EnsureSuccessStatusCode();
            }

            using var client =
                _fixture.Factory.CreateRoleClient("Client");

            var profileResponse = await client.GetAsync(
                "/api/v2/clients/me");

            profileResponse.EnsureSuccessStatusCode();

            var json = await profileResponse.Content
                .ReadAsStringAsync();

            using var document = JsonDocument.Parse(json);

            Assert.False(
                document.RootElement.TryGetProperty(
                    "isFlagged", out _));

            Assert.False(
                document.RootElement.TryGetProperty(
                    "flagThreshold", out _));

            Assert.False(
                document.RootElement.TryGetProperty(
                    "totalReports", out _));
        }

        [Theory]
        [InlineData("Client")]
        [InlineData("Artist")]
        public async Task SLK47_NonOwnersCannotReadFlaggedProfile(
            string role)
        {
            using var owner =
                _fixture.Factory.CreateRoleClient("Owner");

            for (var i = 0; i < 3; i++)
            {
                var response = await owner.PostAsJsonAsync(
                    ReportsUrl(),
                    ValidRequest());

                response.EnsureSuccessStatusCode();
            }

            using var http =
                _fixture.Factory.CreateRoleClient(role);

            var result = await http.GetAsync(
                $"/api/v2/clients/{_clientId.Value}/owner-profile");

            Assert.Equal(
                HttpStatusCode.Forbidden,
                result.StatusCode);
        }

        [Fact]
        public async Task SLK47_Repository_ReturnsGroupedReportCounts()
        {
            using var http =
                _fixture.Factory.CreateRoleClient("Owner");

            for (var i = 0; i < 3; i++)
            {
                var response = await http.PostAsJsonAsync(
                    ReportsUrl(),
                    ValidRequest());

                response.EnsureSuccessStatusCode();
            }

            using var scope =
                _fixture.Factory.Services.CreateScope();

            var repository = scope.ServiceProvider
                .GetRequiredService<IClientReportRepository>();

            var counts = await repository.GetReportCountsAsync();

            Assert.True(counts.ContainsKey(_clientId));
            Assert.Equal(3, counts[_clientId]);
        }

        [Fact]
        public async Task SLK47_Repository_HandlesClientsWithoutReports()
        {
            using var scope =
                _fixture.Factory.Services.CreateScope();

            var repository = scope.ServiceProvider
                .GetRequiredService<IClientReportRepository>();

            var counts = await repository.GetReportCountsAsync();

            Assert.False(counts.ContainsKey(_clientId));
        }

        [Theory]
        [InlineData(0, false)]
        [InlineData(1, false)]
        [InlineData(2, false)]
        [InlineData(3, true)]
        [InlineData(4, true)]
        [InlineData(100, true)]
        public void SLK47_FlaggingPolicy_HandlesThreshold(
            int reportCount,
            bool expectedFlag)
        {
            Assert.Equal(
                expectedFlag,
                ClientFlaggingPolicy.IsFlagged(reportCount));
        }
    }
