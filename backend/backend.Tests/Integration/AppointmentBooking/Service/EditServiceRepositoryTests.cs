using backend.Data;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ArtistResourceRental.Resource;
using backend.Models.ClientManagement;
using backend.Models.ClientManagement.Waivers;
using backend.Repositories.AppointmentBooking.Services;
using backend.Repositories.ClientManagement.Waivers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests.Integration;

/// <summary>
/// OWN-SLK-75 Edit and deactivate a service: ServiceRepository saves an edited
/// service, switches it on or off without deleting it, and finds the active
/// appointments that use it.
/// </summary>
[Collection(SalonKApiCollection.Name)]
public class EditServiceRepositoryTests(SalonKApiFactory factory)
{
    private static readonly DateTimeOffset Now = new(2026, 12, 15, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public async Task Update_SavesEveryFieldAndReplacesTheRequiredWaivers()
    {
        await factory.ReplaceCatalogAsync();
        var (first, second, third) = (await AddWaiverAsync(), await AddWaiverAsync(), await AddWaiverAsync());
        var id = await AddServiceAsync(TestServices.Active("Cils", "Lashes"), first, second);

        using (var scope = factory.Services.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IServiceRepository>();
            var updated = await repository.UpdateAsync(new Service
            {
                ServiceId = id,
                NameFr = "Cils volume",
                NameEn = "Volume lashes",
                DescriptionFr = null,
                DescriptionEn = "Russian volume",
                Duration = new ServiceDuration(120),
                Price = new ServicePrice(150.25m),
                Active = true,
                resourceNeeded = [ResourceType.Bed],
                RequiredWaivers = [second, third],
            });
            Assert.NotNull(updated);
        }

        var loaded = await FindAsync(id);
        Assert.Equal("Cils volume", loaded.NameFr);
        Assert.Equal("Volume lashes", loaded.NameEn);
        Assert.Null(loaded.DescriptionFr);
        Assert.Equal("Russian volume", loaded.DescriptionEn);
        Assert.Equal(120, loaded.Duration.Duration);
        Assert.Equal(150.25m, loaded.Price.Amount);
        Assert.Equal([ResourceType.Bed], loaded.resourceNeeded);
        Assert.Equal(
            [second.WaiverId, third.WaiverId],
            loaded.RequiredWaivers.Select(w => w.WaiverId).OrderBy(w => w.Value));
    }

    [Fact]
    public async Task Update_UnknownService_ReturnsNullAndAddsNothing()
    {
        await factory.ReplaceCatalogAsync();
        using var scope = factory.Services.CreateScope();
        var repository = scope.ServiceProvider.GetRequiredService<IServiceRepository>();

        var updated = await repository.UpdateAsync(TestServices.Active("Fantôme", id: 999));

        Assert.Null(updated);
        Assert.Empty(await repository.GetAllAsync());
    }

    // Only deactivate and reactivate change Active. An edit made from an older copy of
    // the service (say the Owner deactivated it in another tab) must not undo that.
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Update_NeverChangesWhetherTheServiceIsActive(bool storedActive)
    {
        await factory.ReplaceCatalogAsync();
        var id = await AddServiceAsync(TestServices.Active("Cils"));
        await SetActiveAsync(id, storedActive);

        using (var scope = factory.Services.CreateScope())
        {
            var edit = TestServices.Active("Cils volume", id: id.Value);
            edit.Active = !storedActive;
            var updated = await scope.ServiceProvider.GetRequiredService<IServiceRepository>().UpdateAsync(edit);
            Assert.Equal(storedActive, updated!.Active);
        }

        var loaded = await FindAsync(id);
        Assert.Equal("Cils volume", loaded.NameFr);
        Assert.Equal(storedActive, loaded.Active);
    }

    // Deactivated services are NOT hard deleted: the row stays, only Active changes.
    [Fact]
    public async Task SetActive_SwitchesTheServiceOffAndOnWithoutDeletingIt()
    {
        await factory.ReplaceCatalogAsync();
        var id = await AddServiceAsync(TestServices.Active("Cils"));

        Assert.True(await SetActiveAsync(id, false));
        Assert.False((await FindAsync(id)).Active);

        Assert.True(await SetActiveAsync(id, true));
        Assert.True((await FindAsync(id)).Active);
    }

    [Fact]
    public async Task SetActive_UnknownService_ReturnsFalse()
    {
        await factory.ReplaceCatalogAsync();

        Assert.False(await SetActiveAsync(new ServiceId(999), false));
    }

    // Active = booked and not yet over (in progress counts), sorted by start time.
    [Fact]
    public async Task GetActiveAppointments_ReturnsBookedAndPaidOnesNotYetOverThatUseTheService()
    {
        var services = await factory.ReplaceCatalogAsync(
            TestServices.Active("Cils", "Lashes", durationMinutes: 60),
            TestServices.Active("Sourcils", "Brows", durationMinutes: 30));
        var (lashes, brows) = (services[0], services[1]);
        uint later, inProgress, paid;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
            db.AttachRange(lashes, brows);
            var client = new Client { FullName = "Maria Garcia", Email = "maria@example.com", PhoneNumber = "514-555-0105" };
            var laterAppointment = Appointment(client, Now.AddDays(3), AppointmentStatus.Booked, lashes, brows);
            var inProgressAppointment = Appointment(client, Now.AddMinutes(-30), AppointmentStatus.Booked, lashes);
            // Paid still means the client is coming: only Cancelled and NoShow are left out.
            var paidAppointment = Appointment(client, Now.AddDays(1), AppointmentStatus.Paid, lashes);
            db.Appointments.AddRange(
                laterAppointment,
                inProgressAppointment,
                paidAppointment,
                Appointment(client, Now.AddHours(-2), AppointmentStatus.Booked, lashes),
                Appointment(client, Now.AddDays(1), AppointmentStatus.Cancelled, lashes),
                Appointment(client, Now.AddDays(1), AppointmentStatus.NoShow, lashes),
                Appointment(client, Now.AddDays(1), AppointmentStatus.Booked, brows));
            await db.SaveChangesAsync();
            (later, inProgress, paid) = (
                laterAppointment.AppointmentId.Value,
                inProgressAppointment.AppointmentId.Value,
                paidAppointment.AppointmentId.Value);
        }

        using var readScope = factory.Services.CreateScope();
        var result = await readScope.ServiceProvider.GetRequiredService<IServiceRepository>()
            .GetActiveAppointmentsAsync(lashes.ServiceId, Now);

        Assert.Equal([inProgress, paid, later], result.Select(a => a.AppointmentId.Value));
        var withBoth = result[2];
        Assert.Equal("Maria Garcia", withBoth.Client.FullName);
        Assert.Equal(["Brows", "Lashes"], withBoth.Services.Select(s => s.NameEn).Order());
    }

    private static Appointment Appointment(Client client, DateTimeOffset start, AppointmentStatus status, params Service[] services) => new()
    {
        Client = client,
        AppointmentStartTime = start,
        Duration = services.Sum(s => s.Duration.Duration),
        Status = status,
        TotalPrice = 50,
        Services = services.ToList(),
    };

    private async Task<Waiver> AddWaiverAsync()
    {
        using var scope = factory.Services.CreateScope();
        var waivers = scope.ServiceProvider.GetRequiredService<IWaiverRepository>();
        var added = await waivers.AddAsync(new Waiver
        {
            CreatedAt = DateTimeOffset.UtcNow,
            Versions =
            [
                new WaiverVersion
                {
                    VersionNumber = 1,
                    TitleFr = "Décharge",
                    TitleEn = "Waiver",
                    BodyFr = "Texte",
                    BodyEn = "Text",
                    CreatedAt = DateTimeOffset.UtcNow,
                },
            ],
        });
        return (await waivers.FindByIdAsync(added.WaiverId))!;
    }

    private async Task<ServiceId> AddServiceAsync(Service service, params Waiver[] waivers)
    {
        using var scope = factory.Services.CreateScope();
        service.RequiredWaivers = waivers.ToList();
        var added = await scope.ServiceProvider.GetRequiredService<IServiceRepository>().AddAsync(service);
        return added.ServiceId;
    }

    private async Task<bool> SetActiveAsync(ServiceId id, bool active)
    {
        using var scope = factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<IServiceRepository>().SetActiveAsync(id, active);
    }

    private async Task<Service> FindAsync(ServiceId id)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalonKDbContext>();
        return await db.Services.AsNoTracking().Include(s => s.RequiredWaivers).SingleAsync(s => s.ServiceId == id);
    }
}
