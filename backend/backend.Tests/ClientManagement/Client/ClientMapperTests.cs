using backend.Models.AppointmentBooking.Appointments;
using backend.Models.ClientManagement;
using backend.Models.AppointmentBooking.Services;
using backend.Mappers;

namespace backend.Tests.Services;

public class ClientMapperTests
{
    [Theory]
    [InlineData("1", true)]
    [InlineData("4294967295", true)]
    [InlineData("0", false)]
    [InlineData("-1", false)]
    [InlineData("abc", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void TryParseClientId_AcceptsOnlyPositiveNumbers(string? value, bool expected)
    {
        Assert.Equal(expected, ClientMapper.TryParseClientId(value, out _));
    }

    [Fact]
    public void ToProfileDTO_MapsStatusAndPreferences()
    {
        var dto = ClientMapper.ToProfileDTO(new Client
        {
            ClientId = new ClientId(7),
            FullName = "Maria Garcia",
            PhoneNumber = "514-555-0105",
            Status = ClientStatus.Banned,
            CanBookRecurring = true,
            NotificationPreference = NotificationPreference.Phone
        });

        Assert.Equal("7", dto.ClientId);
        Assert.Equal("Banned", dto.Status);
        Assert.True(dto.CanBookRecurring);
        Assert.Equal("Phone", dto.NotificationPreference);
    }

    [Fact]
    public void ToAppointmentDTO_UsesSalonTime()
    {
        var dto = ClientMapper.ToAppointmentDTO(new Appointment
        {
            AppointmentId = new AppointmentId(3),
            AppointmentStartTime = new DateTimeOffset(2026, 12, 8, 15, 0, 0, TimeSpan.Zero),
            Duration = 45,
            Status = AppointmentStatus.Booked,
            Services = new List<Service>
            {
                new() { NameFr = "Manucure", NameEn = "Manicure", Duration = new ServiceDuration(45), Price = new ServicePrice(50) }
            }
        });

        Assert.Equal(TimeSpan.FromHours(-5), dto.StartTime.Offset);
        Assert.Equal(10, dto.StartTime.Hour);
        Assert.Equal(dto.StartTime.AddMinutes(45), dto.EndTime);
        Assert.Equal(new List<string> { "Manucure" }, dto.ServiceNamesFr);
    }
}
