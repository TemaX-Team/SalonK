using System.Security.Claims;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.ClientManagement;
using backend.Models.AppointmentBooking.Services;
using backend.Services.ClientManagement;
using backend.Services.AppointmentBooking.Appointment.Client;
using backend.Tests.TestDoubles;

namespace backend.Tests.Services;

public class ClientServiceTests
{
    private readonly TestClientRepository _repository = new();
    private readonly ClientService _service;

    private readonly Client _maria = new()
    {
        ClientId = new ClientId(1),
        FullName = "Maria Garcia",
        Email = "maria@example.com",
        PhoneNumber = "514-555-0105",
        AuthUserId = "auth0|maria",
        CanBookRecurring = true,
        NotificationPreference = NotificationPreference.Phone
    };

    private readonly Client _otherClient = new()
    {
        ClientId = new ClientId(2),
        FullName = "Sophie Tremblay",
        PhoneNumber = "514-555-0101",
        AuthUserId = "auth0|sophie"
    };

    public ClientServiceTests()
    {
        _repository.Clients.AddRange(new[] { _maria, _otherClient });

        var manicure = new Service
        {
            NameFr = "Manucure",
            NameEn = "Manicure",
            Duration = new ServiceDuration(45),
            Price = new ServicePrice(50)
        };

        _repository.Appointments.AddRange(new[]
        {
            Appointment(_maria, new DateTimeOffset(2026, 12, 10, 18, 0, 0, TimeSpan.Zero), manicure),
            Appointment(_maria, new DateTimeOffset(2026, 12, 5, 18, 0, 0, TimeSpan.Zero), manicure),
            Appointment(_otherClient, new DateTimeOffset(2026, 12, 6, 18, 0, 0, TimeSpan.Zero), manicure)
        });

        _service = new ClientService(_repository, new ClientReportQueryService(new TestClientReportRepository()));
    }

    private static uint _nextAppointmentId = 1;

    private static Appointment Appointment(Client client, DateTimeOffset start, Service service) => new()
    {
        AppointmentId = new AppointmentId(_nextAppointmentId++),
        ClientId = client.ClientId,
        Client = client,
        AppointmentStartTime = start,
        Duration = 45,
        Services = new List<Service> { service },
        Status = AppointmentStatus.Booked
    };

    private static ClaimsPrincipal User(string role, string sub) =>
        new(new ClaimsIdentity(
            new[] { new Claim("sub", sub), new Claim(ClaimTypes.Role, role) },
            authenticationType: "Test"));

    [Fact]
    public async Task GetMyProfile_ReturnsTheSignedInClient()
    {
        var profile = await _service.GetMyProfileAsync(User(Roles.Client, "auth0|maria"));

        Assert.Equal("1", profile!.ClientId);
        Assert.Equal("Maria Garcia", profile.FullName);
        Assert.Equal("Active", profile.Status);
        Assert.True(profile.CanBookRecurring);
        Assert.Equal("Phone", profile.NotificationPreference);
    }

    [Fact]
    public async Task GetMyProfile_ReturnsNull_WhenNoClientIsLinked()
    {
        Assert.Null(await _service.GetMyProfileAsync(User(Roles.Client, "auth0|nobody")));
    }

    [Fact]
    public async Task GetMyProfile_ReturnsNull_WhenTheUserHasNoId()
    {
        var noSub = new ClaimsPrincipal(new ClaimsIdentity(
            new[] { new Claim(ClaimTypes.Role, Roles.Client) }, "Test"));

        Assert.Null(await _service.GetMyProfileAsync(noSub));
    }

    [Fact]
    public async Task GetMyAppointments_ReturnsOnlyOwnAppointments_SoonestFirst()
    {
        var appointments = await _service.GetMyAppointmentsAsync(User(Roles.Client, "auth0|maria"));

        Assert.Equal(2, appointments!.Count);
        Assert.True(appointments[0].StartTime < appointments[1].StartTime);
        Assert.All(appointments, a => Assert.Equal(new List<string> { "Manicure" }, a.ServiceNamesEn));
    }

    [Fact]
    public async Task GetMyAppointments_ReturnsNull_WhenNoClientIsLinked()
    {
        Assert.Null(await _service.GetMyAppointmentsAsync(User(Roles.Client, "auth0|nobody")));
    }

    [Fact]
    public async Task Client_CanViewOwnRecord()
    {
        Assert.True(await _service.CanViewClientAsync(User(Roles.Client, "auth0|maria"), "1"));
    }

    [Theory]
    [InlineData("2")]
    [InlineData("999")]
    [InlineData("not-a-number")]
    [InlineData("0")]
    public async Task Client_CannotViewOtherOrUnknownRecords(string clientId)
    {
        Assert.False(await _service.CanViewClientAsync(User(Roles.Client, "auth0|maria"), clientId));
    }

    [Fact]
    public async Task Owner_CanViewAnyRecord()
    {
        Assert.True(await _service.CanViewClientAsync(User(Roles.Owner, "auth0|owner"), "2"));
    }

    [Fact]
    public async Task Artist_CannotViewClientRecords()
    {
        Assert.False(await _service.CanViewClientAsync(User(Roles.Artist, "auth0|artist"), "1"));
    }

    [Fact]
    public async Task GetClient_ReturnsTheClient_OrNullWhenMissingOrInvalid()
    {
        Assert.Equal("Sophie Tremblay", (await _service.GetClientAsync("2"))!.FullName);
        Assert.Null(await _service.GetClientAsync("999"));
        Assert.Null(await _service.GetClientAsync("abc"));
    }
}
