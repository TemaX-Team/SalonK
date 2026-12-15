using System.ComponentModel.DataAnnotations;
using backend.DTOs.ClientManagement;
using backend.Models.AppointmentBooking.Appointments;
using backend.Models.AppointmentBooking.Services;
using backend.Models.ClientManagement;
using backend.Services.ClientManagement;
using backend.Tests.TestDoubles;

namespace backend.Tests.Services;

public class OwnerClientServiceTests
{
    private readonly TestClientRepository _repository = new();
    private readonly ClientService _service;

    private readonly Client _maria = new()
    {
        ClientId = new ClientId(1),
        FullName = "Maria Garcia",
        Email = "maria@example.com",
        PhoneNumber = "5145550105",
        Notes = "Prefers morning appointments",
        AuthUserId = "auth0|maria",
        CanBookRecurring = true,
        NotificationPreference = NotificationPreference.Phone
    };

    private readonly Client _sophie = new()
    {
        ClientId = new ClientId(2),
        FullName = "Sophie Tremblay",
        Email = "sophie@example.com",
        PhoneNumber = "5145550101"
    };

    public OwnerClientServiceTests()
    {
        _repository.Clients.AddRange(
            new[] { _sophie, _maria });

        var manicure = new Service
        {
            NameFr = "Manucure",
            NameEn = "Manicure",
            Duration = new ServiceDuration(45),
            Price = new ServicePrice(50)
        };

        _repository.Appointments.AddRange(new[]
        {
            CreateAppointment(1, _maria, 5, manicure),
            CreateAppointment(2, _maria, 10, manicure),
            CreateAppointment(3, _sophie, 6, manicure)
        });

        _service = new ClientService(_repository, new ClientReportQueryService(new TestClientReportRepository()));
    }

    private static Appointment CreateAppointment(
        uint id,
        Client client,
        int day,
        Service service) => new()
    {
        AppointmentId = new AppointmentId(id),
        ClientId = client.ClientId,
        Client = client,
        AppointmentStartTime = new DateTimeOffset(
            2026, 12, day, 18, 0, 0, TimeSpan.Zero),
        Duration = 45,
        Services = new List<Service> { service },
        Status = AppointmentStatus.Booked
    };

    private static UpdateClientProfileDTO ValidRequest() => new()
    {
        FullName = "Maria Updated",
        Email = "updated@example.com",
        PhoneNumber = "5145550123",
        Notes = "Updated notes"
    };

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task SearchClients_ReturnsAllClientsAlphabetically(
        string? searchTerm)
    {
        var result = await _service.SearchClientsAsync(searchTerm);

        Assert.Equal(2, result.Count);
        Assert.Equal("Maria Garcia", result[0].FullName);
        Assert.Equal("Sophie Tremblay", result[1].FullName);
    }

    [Theory]
    [InlineData("Maria")]
    [InlineData("MARIA")]
    [InlineData("  maria  ")]
    [InlineData("maria@example.com")]
    [InlineData("5145550105")]
    [InlineData("Garcia")]
    public async Task SearchClients_FindsMatchingClient(
        string searchTerm)
    {
        var result = await _service.SearchClientsAsync(searchTerm);

        var client = Assert.Single(result);

        Assert.Equal("1", client.ClientId);
        Assert.Equal(_maria.FullName, client.FullName);
        Assert.Equal(_maria.Email, client.Email);
        Assert.Equal(_maria.PhoneNumber, client.PhoneNumber);
    }

    [Fact]
    public async Task SearchClients_ReturnsEmpty_WhenNoMatch()
    {
        var result = await _service.SearchClientsAsync(
            "unknown-client");

        Assert.Empty(result);
    }

    [Fact]
    public async Task GetOwnerProfile_ReturnsContactInformationAndNotes()
    {
        var profile = await _service.GetOwnerClientProfileAsync("1");

        Assert.NotNull(profile);
        Assert.Equal("1", profile.ClientId);
        Assert.Equal(_maria.FullName, profile.FullName);
        Assert.Equal(_maria.Email, profile.Email);
        Assert.Equal(_maria.PhoneNumber, profile.PhoneNumber);
        Assert.Equal(_maria.Notes, profile.Notes);
    }

    [Fact]
    public async Task GetOwnerProfile_ReturnsOnlySelectedClientAppointments()
    {
        var profile = await _service.GetOwnerClientProfileAsync("1");

        Assert.NotNull(profile);
        Assert.Equal(2, profile.AppointmentHistory.Count);

        Assert.DoesNotContain(
            profile.AppointmentHistory,
            a => a.AppointmentId == "3");
    }

    [Fact]
    public async Task GetOwnerProfile_ReturnsAppointmentsNewestFirst()
    {
        var profile = await _service.GetOwnerClientProfileAsync("1");

        Assert.NotNull(profile);

        Assert.True(
            profile.AppointmentHistory[0].StartTime >
            profile.AppointmentHistory[1].StartTime);

        Assert.Equal(
            "Manicure",
            profile.AppointmentHistory[0].ServiceNamesEn.Single());

        Assert.Equal(
            "Manucure",
            profile.AppointmentHistory[0].ServiceNamesFr.Single());
    }

    [Theory]
    [InlineData("0")]
    [InlineData("-1")]
    [InlineData("abc")]
    [InlineData("999")]
    public async Task GetOwnerProfile_ReturnsNull_WhenMissingOrInvalid(
        string clientId)
    {
        Assert.Null(
            await _service.GetOwnerClientProfileAsync(clientId));
    }

    [Fact]
    public async Task GetOwnerProfile_ReturnsEmptyHistory_WhenNoAppointments()
    {
        _repository.Appointments.Clear();

        var profile = await _service.GetOwnerClientProfileAsync("1");

        Assert.NotNull(profile);
        Assert.Empty(profile.AppointmentHistory);
    }

    [Fact]
    public async Task UpdateProfile_UpdatesContactInformationAndNotes()
    {
        var profile = await _service.UpdateClientProfileAsync(
            "1", ValidRequest());

        Assert.NotNull(profile);
        Assert.Equal("Maria Updated", profile.FullName);
        Assert.Equal("updated@example.com", profile.Email);
        Assert.Equal("5145550123", profile.PhoneNumber);
        Assert.Equal("Updated notes", profile.Notes);
    }

    [Fact]
    public async Task UpdateProfile_PersistsChangesInRepository()
    {
        await _service.UpdateClientProfileAsync(
            "1", ValidRequest());

        var storedClient = await _repository.GetByIdAsync(
            new ClientId(1));

        Assert.NotNull(storedClient);
        Assert.Equal("Maria Updated", storedClient.FullName);
        Assert.Equal("updated@example.com", storedClient.Email);
        Assert.Equal("5145550123", storedClient.PhoneNumber);
        Assert.Equal("Updated notes", storedClient.Notes);
    }

    [Fact]
    public async Task UpdateProfile_PreservesExistingPrivileges()
    {
        await _service.UpdateClientProfileAsync(
            "1", ValidRequest());

        Assert.Equal("auth0|maria", _maria.AuthUserId);
        Assert.Equal(ClientStatus.Active, _maria.Status);
        Assert.True(_maria.CanBookRecurring);

        Assert.Equal(
            NotificationPreference.Phone,
            _maria.NotificationPreference);
    }

    [Fact]
    public async Task UpdateProfile_DoesNotModifyOtherClients()
    {
        await _service.UpdateClientProfileAsync(
            "1", ValidRequest());

        Assert.Equal("Sophie Tremblay", _sophie.FullName);
        Assert.Equal("sophie@example.com", _sophie.Email);
        Assert.Equal("5145550101", _sophie.PhoneNumber);
        Assert.Null(_sophie.Notes);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task UpdateProfile_ClearsEmptyNotes(string? notes)
    {
        var request = ValidRequest();
        request.Notes = notes;

        var profile = await _service.UpdateClientProfileAsync(
            "1", request);

        Assert.NotNull(profile);
        Assert.Null(profile.Notes);
    }

    [Fact]
    public async Task UpdateProfile_TrimsWhitespace()
    {
        var request = ValidRequest();

        request.FullName = "  Maria Updated  ";
        request.Notes = "  Updated notes  ";

        var profile = await _service.UpdateClientProfileAsync(
            "1", request);

        Assert.NotNull(profile);
        Assert.Equal("Maria Updated", profile.FullName);
        Assert.Equal("Updated notes", profile.Notes);
    }

    [Fact]
    public async Task UpdateProfile_AllowsMissingPhoneNumber()
    {
        var request = ValidRequest();
        request.PhoneNumber = null;

        var profile = await _service.UpdateClientProfileAsync(
            "1", request);

        Assert.NotNull(profile);
        Assert.Equal(string.Empty, profile.PhoneNumber);
    }

    [Theory]
    [InlineData("0")]
    [InlineData("-1")]
    [InlineData("abc")]
    [InlineData("999")]
    public async Task UpdateProfile_ReturnsNull_WhenMissingOrInvalid(
        string clientId)
    {
        Assert.Null(
            await _service.UpdateClientProfileAsync(
                clientId, ValidRequest()));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task UpdateProfile_RejectsEmptyName(string name)
    {
        var request = ValidRequest();
        request.FullName = name;

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateClientProfileAsync("1", request));
    }

    [Theory]
    [InlineData("")]
    [InlineData("invalid-email")]
    public async Task UpdateProfile_RejectsInvalidEmail(string email)
    {
        var request = ValidRequest();
        request.Email = email;

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateClientProfileAsync("1", request));
    }

    [Theory]
    [InlineData("abc")]
    [InlineData("123")]
    [InlineData("12345678901234567")]
    public async Task UpdateProfile_RejectsInvalidPhone(string phone)
    {
        var request = ValidRequest();
        request.PhoneNumber = phone;

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateClientProfileAsync("1", request));
    }

    [Fact]
    public async Task UpdateProfile_RejectsLongName()
    {
        var request = ValidRequest();
        request.FullName = new string('A', 151);

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateClientProfileAsync("1", request));
    }

    [Fact]
    public async Task UpdateProfile_RejectsLongEmail()
    {
        var request = ValidRequest();
        request.Email = new string('a', 250) + "@example.com";

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateClientProfileAsync("1", request));
    }

    [Fact]
    public async Task UpdateProfile_RejectsLongNotes()
    {
        var request = ValidRequest();
        request.Notes = new string('A', 2001);

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateClientProfileAsync("1", request));
    }
}