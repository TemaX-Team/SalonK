
using System.Net.Http.Json;
using backend.DTOs.ArtistResourceRental.Reservation;

namespace backend.Tests.Integration.Reservations;

public class ResourceScheduleIntegrationTests
    : IClassFixture<ReservationIntegrationFixture>
{
    private readonly ReservationIntegrationFixture _fixture;

    public ResourceScheduleIntegrationTests(
        ReservationIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    private async Task<List<ResourceScheduleDTO>> GetScheduleAsync(
        int startHour,
        int endHour)
    {
        using var client = _fixture.Factory.CreateRoleClient("Owner");

        var response = await client.GetFromJsonAsync<
            List<ResourceScheduleDTO>>(
            "/api/v1/reservations/schedule" +
            $"?start=2026-12-15T{startHour:D2}:00:00Z" +
            $"&end=2026-12-15T{endHour:D2}:00:00Z");

        return Assert.IsType<List<ResourceScheduleDTO>>(response);
    }

    private static ResourceScheduleDTO GetResource(
        List<ResourceScheduleDTO> schedule,
        uint resourceId)
    {
        return Assert.Single(
            schedule,
            r => r.ResourceId == resourceId);
    }

    [Fact]
    public async Task ChairOnlyAppointment_DoesNotBlockBed()
    {
        var schedule = await GetScheduleAsync(14, 15);

        var chair = GetResource(schedule, _fixture.ChairId);
        var bed = GetResource(schedule, _fixture.BedId);

        Assert.Contains(chair.Occupancies, o =>
            o.Source == "Appointment" &&
            o.ReferenceId == _fixture.ChairAppointmentId);

        Assert.DoesNotContain(bed.Occupancies, o =>
            o.Source == "Appointment" &&
            o.ReferenceId == _fixture.ChairAppointmentId);
    }

    [Fact]
    public async Task AppointmentRequiringBoth_BlocksChairAndBed()
    {
        var schedule = await GetScheduleAsync(16, 17);

        var chair = GetResource(schedule, _fixture.ChairId);
        var bed = GetResource(schedule, _fixture.BedId);

        Assert.Contains(chair.Occupancies, o =>
            o.Source == "Appointment" &&
            o.ReferenceId == _fixture.BothAppointmentId);

        Assert.Contains(bed.Occupancies, o =>
            o.Source == "Appointment" &&
            o.ReferenceId == _fixture.BothAppointmentId);
    }

    [Fact]
    public async Task ArtistBedReservation_DoesNotOccupyChair()
    {
        var schedule = await GetScheduleAsync(14, 15);

        var chair = GetResource(schedule, _fixture.ChairId);
        var bed = GetResource(schedule, _fixture.BedId);

        Assert.Contains(bed.Occupancies, o =>
            o.Source == "Reservation" &&
            o.ReferenceId == _fixture.BedReservationId);

        Assert.DoesNotContain(chair.Occupancies, o =>
            o.Source == "Reservation" &&
            o.ReferenceId == _fixture.BedReservationId);
    }

    [Fact]
    public async Task OwnerBlockedPeriod_DoesNotOccupyResources()
    {
        // The owner is blocked for the entire test day,
        // but artist reservations must still appear.
        var schedule = await GetScheduleAsync(15, 16);

        var chair = GetResource(schedule, _fixture.ChairId);
        var bed = GetResource(schedule, _fixture.BedId);

        Assert.Contains(chair.Occupancies, o =>
            o.Source == "Reservation" &&
            o.ReferenceId == _fixture.ChairReservationId);

        Assert.Empty(bed.Occupancies);
    }

    [Fact]
    public async Task CancelledAppointment_DoesNotOccupyChair()
    {
        var schedule = await GetScheduleAsync(18, 19);
        var chair = GetResource(schedule, _fixture.ChairId);

        Assert.Empty(chair.Occupancies);
    }

    [Fact]
    public async Task CancelledReservation_DoesNotOccupyBed()
    {
        var schedule = await GetScheduleAsync(17, 18);
        var bed = GetResource(schedule, _fixture.BedId);

        Assert.Empty(bed.Occupancies);
    }

    [Fact]
    public async Task NoShowAppointment_DoesNotOccupyChair()
    {
        var schedule = await GetScheduleAsync(19, 20);
        var chair = GetResource(schedule, _fixture.ChairId);

        Assert.Empty(chair.Occupancies);
    }

    [Fact]
    public async Task AppointmentEndingAtStart_DoesNotOverlap()
    {
        // The owner appointment ends at 15:00.
        // The artist reservation starts at 15:00.
        var schedule = await GetScheduleAsync(15, 16);
        var chair = GetResource(schedule, _fixture.ChairId);

        Assert.DoesNotContain(chair.Occupancies, o =>
            o.Source == "Appointment" &&
            o.ReferenceId == _fixture.ChairAppointmentId);

        var reservation = Assert.Single(chair.Occupancies);

        Assert.Equal("Reservation", reservation.Source);
        Assert.Equal(
            _fixture.ChairReservationId,
            reservation.ReferenceId);
    }

    [Fact]
    public async Task Schedule_ReturnsBothResources()
    {
        var schedule = await GetScheduleAsync(14, 20);

        Assert.Equal(2, schedule.Count);

        Assert.Contains(schedule, r =>
            r.ResourceId == _fixture.ChairId);

        Assert.Contains(schedule, r =>
            r.ResourceId == _fixture.BedId);
    }
}
