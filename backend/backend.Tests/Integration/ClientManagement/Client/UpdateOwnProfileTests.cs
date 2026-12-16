using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using backend.DTOs.ClientManagement;
using backend.Models.ClientManagement;
using backend.Services.ClientManagement;
using backend.Tests.TestDoubles;

namespace backend.Tests.Services;

public class UpdateOwnProfileTests
{
    private readonly TestClientRepository _repository = new();
    private readonly ClientService _service;

    private readonly Client _client = new()
    {
        ClientId = new ClientId(1),
        AuthUserId = "auth0|client",
        FullName = "Maria Garcia",
        Email = "maria@example.com",
        PhoneNumber = "5145550105",
        Notes = "Private owner notes",
        CanBookRecurring = true,
        NotificationPreference = NotificationPreference.Phone
    };

    private readonly Client _otherClient = new()
    {
        ClientId = new ClientId(2),
        AuthUserId = "auth0|other",
        FullName = "Sophie Tremblay",
        Email = "sophie@example.com",
        PhoneNumber = "5145550101"
    };

    public UpdateOwnProfileTests()
    {
        _repository.Clients.AddRange(new[]
        {
            _client,
            _otherClient
        });

        _service = new ClientService(
            _repository,
            new ClientReportQueryService(
                new TestClientReportRepository()
            )
        );
    }

    private static ClaimsPrincipal User(
        string role = Roles.Client,
        string sub = "auth0|client")
    {
        return new ClaimsPrincipal(
            new ClaimsIdentity(
                new[]
                {
                    new Claim("sub", sub),
                    new Claim(ClaimTypes.Role, role)
                },
                "Test"));
    }

    private static UpdateOwnProfileDTO ValidRequest()
    {
        return new UpdateOwnProfileDTO
        {
            FullName = "Maria Updated",
            Email = "updated@example.com",
            PhoneNumber = "5145559999"
        };
    }

    [Fact]
    public async Task UpdateMyProfile_UpdatesPersonalInformation()
    {
        var result = await _service.UpdateMyProfileAsync(
            User(),
            ValidRequest());

        Assert.NotNull(result);
        Assert.Equal("1", result.ClientId);
        Assert.Equal("Maria Updated", result.FullName);
        Assert.Equal("updated@example.com", result.Email);
        Assert.Equal("5145559999", result.PhoneNumber);

        Assert.Equal("Maria Updated", _client.FullName);
        Assert.Equal("updated@example.com", _client.Email);
        Assert.Equal("5145559999", _client.PhoneNumber);
    }

    [Fact]
    public async Task UpdateMyProfile_PreservesOwnerOnlyInformation()
    {
        var originalStatus = _client.Status;

        await _service.UpdateMyProfileAsync(
            User(),
            ValidRequest());

        Assert.Equal("Private owner notes", _client.Notes);
        Assert.True(_client.CanBookRecurring);
        Assert.Equal(
            NotificationPreference.Phone,
            _client.NotificationPreference);
        Assert.Equal(originalStatus, _client.Status);
        Assert.Equal("auth0|client", _client.AuthUserId);
        Assert.Equal(new ClientId(1), _client.ClientId);
    }

    [Fact]
    public async Task UpdateMyProfile_DoesNotModifyOtherClients()
    {
        await _service.UpdateMyProfileAsync(
            User(),
            ValidRequest());

        Assert.Equal("Sophie Tremblay", _otherClient.FullName);
        Assert.Equal("sophie@example.com", _otherClient.Email);
        Assert.Equal("5145550101", _otherClient.PhoneNumber);
    }

    [Fact]
    public async Task UpdateMyProfile_ReturnsUpdatedProfileWhenRetrieved()
    {
        await _service.UpdateMyProfileAsync(
            User(),
            ValidRequest());

        var profile = await _service.GetMyProfileAsync(User());

        Assert.NotNull(profile);
        Assert.Equal("Maria Updated", profile.FullName);
        Assert.Equal("updated@example.com", profile.Email);
        Assert.Equal("5145559999", profile.PhoneNumber);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public async Task UpdateMyProfile_AllowsEmptyPhone(string? phone)
    {
        var request = ValidRequest();
        request.PhoneNumber = phone;

        var result = await _service.UpdateMyProfileAsync(
            User(),
            request);

        Assert.NotNull(result);
        Assert.Equal(string.Empty, result.PhoneNumber);
        Assert.Equal(string.Empty, _client.PhoneNumber);
    }

    [Fact]
    public async Task UpdateMyProfile_TrimsName()
    {
        var request = ValidRequest();
        request.FullName = "  Maria Updated  ";

        var result = await _service.UpdateMyProfileAsync(
            User(),
            request);

        Assert.NotNull(result);
        Assert.Equal("Maria Updated", result.FullName);
    }

    [Theory]
    [InlineData("Émilie Tremblay")]
    [InlineData("Anne-Marie O'Connor")]
    [InlineData("Jean-François")]
    public async Task UpdateMyProfile_AcceptsValidNames(string name)
    {
        var request = ValidRequest();
        request.FullName = name;

        var result = await _service.UpdateMyProfileAsync(
            User(),
            request);

        Assert.NotNull(result);
        Assert.Equal(name, result.FullName);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("123456")]
    [InlineData("Maria123")]
    [InlineData("Maria@")]
    public async Task UpdateMyProfile_RejectsInvalidNames(string name)
    {
        var request = ValidRequest();
        request.FullName = name;

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateMyProfileAsync(
                User(),
                request));

        Assert.Equal("Maria Garcia", _client.FullName);
    }

    [Theory]
    [InlineData("")]
    [InlineData("invalid")]
    [InlineData("maria@")]
    [InlineData("maria@example")]
    [InlineData("maria example@test.com")]
    public async Task UpdateMyProfile_RejectsInvalidEmails(string email)
    {
        var request = ValidRequest();
        request.Email = email;

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateMyProfileAsync(
                User(),
                request));

        Assert.Equal("maria@example.com", _client.Email);
    }

    [Theory]
    [InlineData("123")]
    [InlineData("12345678901")]
    [InlineData("abcdefghij")]
    [InlineData("514-555-9999")]
    public async Task UpdateMyProfile_RejectsInvalidPhones(string phone)
    {
        var request = ValidRequest();
        request.PhoneNumber = phone;

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateMyProfileAsync(
                User(),
                request));

        Assert.Equal("5145550105", _client.PhoneNumber);
    }

    [Fact]
    public async Task UpdateMyProfile_RejectsNameExceedingMaximumLength()
    {
        var request = ValidRequest();
        request.FullName = new string('A', 151);

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateMyProfileAsync(
                User(),
                request));
    }

    [Fact]
    public async Task UpdateMyProfile_RejectsEmailExceedingMaximumLength()
    {
        var request = ValidRequest();
        request.Email =
            new string('a', 255) + "@example.com";

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateMyProfileAsync(
                User(),
                request));
    }

    [Theory]
    [InlineData(Roles.Owner)]
    [InlineData(Roles.Artist)]
    public async Task UpdateMyProfile_RejectsOtherRoles(string role)
    {
        var result = await _service.UpdateMyProfileAsync(
            User(role),
            ValidRequest());

        Assert.Null(result);
        Assert.Equal("Maria Garcia", _client.FullName);
    }

    [Fact]
    public async Task UpdateMyProfile_ReturnsNullWhenClientDoesNotExist()
    {
        var result = await _service.UpdateMyProfileAsync(
            User(sub: "auth0|unknown"),
            ValidRequest());

        Assert.Null(result);
    }

    [Fact]
    public async Task UpdateMyProfile_ReturnsNullWhenUserHasNoIdentity()
    {
        var user = new ClaimsPrincipal(
            new ClaimsIdentity(
                new[]
                {
                    new Claim(ClaimTypes.Role, Roles.Client)
                },
                "Test"));

        var result = await _service.UpdateMyProfileAsync(
            user,
            ValidRequest());

        Assert.Null(result);
    }
}