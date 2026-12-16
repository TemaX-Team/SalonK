using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Data;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Resource;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// OWN-SLK-75 Edit and deactivate a service, over HTTP:
/// GET /api/v1/services/manage, PUT /api/v1/services/{id},
/// GET /api/v1/services/{id}/active-appointments and
/// POST /api/v1/services/{id}/deactivate|reactivate. All are for the Owner only.
/// Uses the test authentication scheme (X-Test-Role).
/// </summary>
public class EditServiceApiTests(ScheduleIntegrationFixture fixture)
    : IClassFixture<ScheduleIntegrationFixture>
{
    private const string ServicesPath = "/api/v1/services";

    private static object Edit(string nameFr, params uint[] waiverIds) => new
    {
        nameFr,
        nameEn = nameFr + " (EN)",
        descriptionFr = "Nouvelle description",
        descriptionEn = "New description",
        duration = 75,
        price = 95.50m,
        resourcesNeeded = new[] { (int)ResourceType.Chair },
        waiverIds,
    };

    // AC: the owner edits a service and the new information displays on it.
    [Fact]
    public async Task Owner_EditsService_TheCatalogueShowsTheNewInformation()
    {
        var id = await AddServiceAsync("Avant", active: true);
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await owner.PutAsJsonAsync($"{ServicesPath}/{id}", Edit("Après"));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await ReadAsync(response);
        Assert.Equal("Après", body.GetProperty("nameFr").GetString());
        Assert.Equal(new[] { (int)ResourceType.Chair }, body.GetProperty("resourcesNeeded").EnumerateArray().Select(r => r.GetInt32()));

        using var anonymous = fixture.Factory.CreateRoleClient();
        var details = await ReadAsync(await anonymous.GetAsync($"{ServicesPath}/{id}"));
        Assert.Equal("Après", details.GetProperty("nameFr").GetString());
        Assert.Equal("Après (EN)", details.GetProperty("nameEn").GetString());
        Assert.Equal("Nouvelle description", details.GetProperty("descriptionFr").GetString());
        Assert.Equal(75, details.GetProperty("duration").GetInt32());
        Assert.Equal(95.50m, details.GetProperty("price").GetDecimal());
    }

    [Fact]
    public async Task Owner_EditsService_CanChangeItsWaivers()
    {
        var id = await AddServiceAsync("Décharges", active: true);
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);
        var waiverId = await AddWaiverAsync(owner, "Colle à cils");

        await owner.PutAsJsonAsync($"{ServicesPath}/{id}", Edit("Décharges", waiverId));
        var withWaiver = await ReadAsync(await owner.GetAsync($"{ServicesPath}/{id}"));
        Assert.Equal(waiverId, Assert.Single(withWaiver.GetProperty("waivers").EnumerateArray()).GetProperty("waiverId").GetUInt32());

        await owner.PutAsJsonAsync($"{ServicesPath}/{id}", Edit("Décharges"));
        var withoutWaiver = await ReadAsync(await owner.GetAsync($"{ServicesPath}/{id}"));
        Assert.Empty(withoutWaiver.GetProperty("waivers").EnumerateArray());
    }

    [Fact]
    public async Task Owner_EditsUnknownService_Returns404()
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await owner.PutAsJsonAsync($"{ServicesPath}/999999", Edit("Fantôme"));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Owner_InvalidEdit_Returns400AndChangesNothing()
    {
        var id = await AddServiceAsync("Intacte", active: true);
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await owner.PutAsJsonAsync($"{ServicesPath}/{id}", new { nameFr = "", nameEn = "x", duration = 7, price = -1m });
        var unknownWaiver = await owner.PutAsJsonAsync($"{ServicesPath}/{id}", Edit("Intacte", 999999));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, unknownWaiver.StatusCode);
        Assert.True((await ReadAsync(unknownWaiver)).GetProperty("errors").TryGetProperty("WaiverIds", out _));
        Assert.Equal("Intacte", (await FindAsync(id)).NameFr);
        Assert.Equal(60, (await FindAsync(id)).Duration.Duration);
    }

    // AC: deactivated services cannot be viewed or booked by clients, and are NOT hard deleted.
    [Fact]
    public async Task Owner_DeactivatesService_ClientsNoLongerSeeItButItIsKept()
    {
        var id = await AddServiceAsync("À retirer", active: true);
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await owner.PostAsync($"{ServicesPath}/{id}/deactivate", null);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        using var client = fixture.Factory.CreateRoleClient(Roles.Client);
        var catalogue = await ReadAsync(await client.GetAsync(ServicesPath));
        Assert.DoesNotContain(catalogue.EnumerateArray(), s => s.GetProperty("serviceId").GetUInt32() == id);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"{ServicesPath}/{id}")).StatusCode);

        Assert.False((await FindAsync(id)).Active);
        var managed = await ReadAsync(await owner.GetAsync($"{ServicesPath}/manage"));
        var listed = Assert.Single(managed.EnumerateArray(), s => s.GetProperty("serviceId").GetUInt32() == id);
        Assert.False(listed.GetProperty("active").GetBoolean());
    }

    [Fact]
    public async Task Owner_ReactivatesService_ClientsSeeItAgain()
    {
        var id = await AddServiceAsync("De retour", active: false);
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await owner.PostAsync($"{ServicesPath}/{id}/reactivate", null);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        using var anonymous = fixture.Factory.CreateRoleClient();
        Assert.Equal(HttpStatusCode.OK, (await anonymous.GetAsync($"{ServicesPath}/{id}")).StatusCode);
    }

    [Theory]
    [InlineData("deactivate")]
    [InlineData("reactivate")]
    public async Task Owner_SwitchesUnknownService_Returns404(string action)
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await owner.PostAsync($"{ServicesPath}/999999/{action}", null);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    // Deactivating does not cancel appointments; the owner is told which ones use the service.
    [Fact]
    public async Task Owner_SeesActiveAppointments_AndDeactivatingKeepsThem()
    {
        var id = await AddServiceAsync("Réservée", active: true);
        var start = DateTimeOffset.UtcNow.AddDays(3);
        var appointmentId = await AddBookedAppointmentAsync(id, start);
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);

        var listed = await ReadAsync(await owner.GetAsync($"{ServicesPath}/{id}/active-appointments"));
        var deactivated = await owner.PostAsync($"{ServicesPath}/{id}/deactivate", null);

        var appointment = Assert.Single(listed.EnumerateArray());
        Assert.Equal(appointmentId, appointment.GetProperty("appointmentId").GetUInt32());
        Assert.Equal("Integration Test Client", appointment.GetProperty("clientName").GetString());
        Assert.Equal("Réservée", Assert.Single(appointment.GetProperty("services").EnumerateArray()).GetProperty("nameFr").GetString());
        Assert.Equal(HttpStatusCode.NoContent, deactivated.StatusCode);

        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        var kept = await db.Appointments.Include(a => a.Services)
            .SingleAsync(a => a.AppointmentId == new AppointmentId(appointmentId));
        Assert.Equal(AppointmentStatus.Booked, kept.Status);
        Assert.Equal(id, Assert.Single(kept.Services).ServiceId.Value);
    }

    [Fact]
    public async Task Owner_ActiveAppointmentsOfUnknownService_Returns404()
    {
        using var owner = fixture.Factory.CreateRoleClient(Roles.Owner);

        var response = await owner.GetAsync($"{ServicesPath}/999999/active-appointments");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Theory]
    [InlineData(null, HttpStatusCode.Unauthorized)]
    [InlineData(Roles.Client, HttpStatusCode.Forbidden)]
    [InlineData(Roles.Artist, HttpStatusCode.Forbidden)]
    public async Task NonOwner_CannotEditDeactivateOrListForTheOwner(string? role, HttpStatusCode expected)
    {
        var id = await AddServiceAsync($"Protégée {role}", active: true);
        using var http = fixture.Factory.CreateRoleClient(role);

        var responses = new[]
        {
            await http.PutAsJsonAsync($"{ServicesPath}/{id}", Edit("Piratée")),
            await http.PostAsync($"{ServicesPath}/{id}/deactivate", null),
            await http.PostAsync($"{ServicesPath}/{id}/reactivate", null),
            await http.GetAsync($"{ServicesPath}/{id}/active-appointments"),
            await http.GetAsync($"{ServicesPath}/manage"),
        };

        Assert.All(responses, r => Assert.Equal(expected, r.StatusCode));
        var stored = await FindAsync(id);
        Assert.Equal($"Protégée {role}", stored.NameFr);
        Assert.True(stored.Active);
    }

    private async Task<uint> AddServiceAsync(string nameFr, bool active)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        var service = active ? TestServices.Active(nameFr) : TestServices.Inactive(nameFr);
        db.Services.Add(service);
        await db.SaveChangesAsync();
        return service.ServiceId.Value;
    }

    private async Task<uint> AddBookedAppointmentAsync(uint serviceId, DateTimeOffset start)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        var service = await db.Services.SingleAsync(s => s.ServiceId == new ServiceId(serviceId));
        var appointment = new Appointment
        {
            ClientId = fixture.ClientId,
            AppointmentStartTime = start,
            Duration = 60,
            Status = AppointmentStatus.Booked,
            TotalPrice = 50,
            Services = [service],
        };
        db.Appointments.Add(appointment);
        await db.SaveChangesAsync();
        return appointment.AppointmentId.Value;
    }

    private async Task<Service> FindAsync(uint id)
    {
        using var scope = fixture.Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        return await db.Services.AsNoTracking().SingleAsync(s => s.ServiceId == new ServiceId(id));
    }

    private static async Task<uint> AddWaiverAsync(HttpClient http, string titleFr)
    {
        var response = await http.PostAsJsonAsync("/api/v1/waivers", new
        {
            titleFr,
            titleEn = titleFr + " (EN)",
            bodyFr = "Je comprends les risques.",
            bodyEn = "I understand the risks.",
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ReadAsync(response)).GetProperty("waiverId").GetUInt32();
    }

    private static async Task<JsonElement> ReadAsync(HttpResponseMessage response)
    {
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.Clone();
    }
}
