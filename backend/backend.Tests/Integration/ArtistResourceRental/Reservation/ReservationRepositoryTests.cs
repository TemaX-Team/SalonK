using System.Data;
using backend.Data;
using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.ArtistResourceRental.Reservation;
using backend.Tests.Integration.Reservations;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using ReservationModel = backend.Models.ArtistResourceRental.Reservation.Reservation;

namespace backend.Tests.Integration.ArtistResourceRental.Reservation;

public class ReservationRepositoryTests
    : IClassFixture<ReservationIntegrationFixture>
{
    private readonly ReservationIntegrationFixture _fixture;

    public ReservationRepositoryTests(
        ReservationIntegrationFixture fixture)
    {
        _fixture = fixture;
    }

    private static DateTimeOffset At(int hour)
    {
        return new DateTimeOffset(
            2026, 12, 15, hour, 0, 0, TimeSpan.Zero);
    }

    private static async Task<ArtistId> GetArtistId(
        SalonKDbContext context,
        string authUserId = "test-artist")
    {
        var artist = await context.Artists.SingleAsync(
            artist => artist.AuthUserId == authUserId);

        return artist.ArtistId;
    }

    [Fact]
    public async Task GetOverlappingReservations_ReturnsMatchingReservations()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        var result = await repository
            .GetOverlappingReservationsAsync(At(14), At(16));

        Assert.Contains(result, reservation =>
            reservation.reservationId.Value ==
            _fixture.BedReservationId);

        Assert.Contains(result, reservation =>
            reservation.reservationId.Value ==
            _fixture.ChairReservationId);

        Assert.DoesNotContain(result, reservation =>
            reservation.reservationId.Value ==
            _fixture.OtherArtistReservationId);
    }

    [Fact]
    public async Task GetOverlappingReservations_AdjacentReservationsDoNotOverlap()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        var result = await repository
            .GetOverlappingReservationsAsync(At(15), At(16));

        Assert.DoesNotContain(result, reservation =>
            reservation.reservationId.Value ==
            _fixture.BedReservationId);

        Assert.Contains(result, reservation =>
            reservation.reservationId.Value ==
            _fixture.ChairReservationId);
    }

    [Fact]
    public async Task GetOverlappingReservations_NoOverlap_ReturnsEmpty()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        var result = await repository
            .GetOverlappingReservationsAsync(At(10), At(11));

        Assert.Empty(result);
    }

    [Fact]
    public async Task GetByResourceIdAsync_ReturnsOnlyMatchingResource()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        var result = await repository.GetByResourceIdAsync(
            new ResourceId(_fixture.BedId),
            At(14),
            At(16));

        var reservation = Assert.Single(result);

        Assert.Equal(
            _fixture.BedReservationId,
            reservation.reservationId.Value);

        Assert.Equal(
            _fixture.BedId,
            reservation.resourceId.Value);
    }

    [Fact]
    public async Task GetByResourceIdAsync_UnknownResource_ReturnsEmpty()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        var result = await repository.GetByResourceIdAsync(
            new ResourceId(uint.MaxValue),
            At(14),
            At(16));

        Assert.Empty(result);
    }

    [Fact]
    public async Task GetByIdAsync_ExistingReservation_ReturnsReservation()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        var result = await repository.GetByIdAsync(
            new ReservationId(_fixture.BedReservationId));

        Assert.NotNull(result);

        Assert.Equal(
            _fixture.BedReservationId,
            result.reservationId.Value);

        Assert.Equal("Test reservation note", result.note);
    }

    [Fact]
    public async Task GetByIdAsync_UnknownReservation_ReturnsNull()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        var result = await repository.GetByIdAsync(
            new ReservationId(uint.MaxValue));

        Assert.Null(result);
    }

    [Fact]
    public async Task GetByIdAndArtistIdAsync_CorrectArtist_ReturnsReservation()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        var artistId = await GetArtistId(context);

        var result = await repository.GetByIdAndArtistIdAsync(
            new ReservationId(_fixture.BedReservationId),
            artistId);

        Assert.NotNull(result);
        Assert.Equal(artistId, result.artistId);
    }

    [Fact]
    public async Task GetByIdAndArtistIdAsync_WrongArtist_ReturnsNull()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        var otherArtistId = await GetArtistId(
            context, "test-other-artist");

        var result = await repository.GetByIdAndArtistIdAsync(
            new ReservationId(_fixture.BedReservationId),
            otherArtistId);

        Assert.Null(result);
    }

    [Fact]
    public async Task FindOverlappingResourceIds_ReturnsOccupiedResources()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        IReservationRepository repository =
            new ReservationRepository(context);

        var result = await repository.FindOverlappingResourceIdsAsynch(
            new List<ResourceId>
            {
                new(_fixture.ChairId),
                new(_fixture.BedId)
            },
            At(14),
            At(16));

        Assert.Equal(2, result.Count);

        Assert.Contains(new ResourceId(_fixture.ChairId), result);
        Assert.Contains(new ResourceId(_fixture.BedId), result);
    }

    [Fact]
    public async Task FindOverlappingResourceIds_ExcludesCancelledReservations()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        IReservationRepository repository =
            new ReservationRepository(context);

        var result = await repository.FindOverlappingResourceIdsAsynch(
            new List<ResourceId>
            {
                new(_fixture.BedId)
            },
            At(17),
            At(18));

        Assert.Empty(result);
    }

    [Fact]
    public async Task FindOverlappingResourceIds_ExcludesAdjacentReservations()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        IReservationRepository repository =
            new ReservationRepository(context);

        var result = await repository.FindOverlappingResourceIdsAsynch(
            new List<ResourceId>
            {
                new(_fixture.BedId)
            },
            At(15),
            At(16));

        Assert.Empty(result);
    }

    [Fact]
    public async Task FindOverlappingResourceIds_OnlyChecksRequestedResources()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        IReservationRepository repository =
            new ReservationRepository(context);

        var result = await repository.FindOverlappingResourceIdsAsynch(
            new List<ResourceId>
            {
                new(_fixture.ChairId)
            },
            At(14),
            At(15));

        Assert.Empty(result);
    }

    [Fact]
    public async Task FindOverlappingResourceIds_EmptyResourceList_ReturnsEmpty()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        IReservationRepository repository =
            new ReservationRepository(context);

        var result = await repository.FindOverlappingResourceIdsAsynch(
            new List<ResourceId>(),
            At(14),
            At(16));

        Assert.Empty(result);
    }

    [Fact]
    public async Task SaveAsync_NewReservation_PersistsReservation()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        var artistId = await GetArtistId(context);

        await using var transaction =
            await repository.BeginTransactionAsync();

        var reservation = new ReservationModel(
            artistId,
            new ResourceId(_fixture.ChairId),
            At(10),
            At(11));

        var saved = await repository.SaveAsync(reservation);

        Assert.True(saved.reservationId.Value > 0);

        repository.ClearChangeTracker();

        var persisted = await repository.GetByIdAsync(
            saved.reservationId);

        Assert.NotNull(persisted);
        Assert.Equal(artistId, persisted.artistId);

        Assert.Equal(
            new ResourceId(_fixture.ChairId),
            persisted.resourceId);

        Assert.Equal(At(10), persisted.reservationDateTime);
        Assert.Equal(At(11), persisted.endDateTime);
        Assert.Equal(ReservationStatus.Active, persisted.status);

        await transaction.RollbackAsync();
    }

    [Fact]
    public async Task SaveAsync_ExistingReservation_UpdatesNote()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        await using var transaction =
            await repository.BeginTransactionAsync();

        var reservation = await repository.GetByIdAsync(
            new ReservationId(_fixture.BedReservationId));

        Assert.NotNull(reservation);

        reservation.AddNote("Updated reservation note");

        await repository.SaveAsync(reservation);

        repository.ClearChangeTracker();

        var persisted = await repository.GetByIdAsync(
            reservation.reservationId);

        Assert.NotNull(persisted);
        Assert.Equal("Updated reservation note", persisted.note);

        await transaction.RollbackAsync();
    }

    [Fact]
    public async Task SaveAsync_ExistingReservation_OnlyUpdatesNote()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        await using var transaction =
            await repository.BeginTransactionAsync();

        var reservation = await repository.GetByIdAsync(
            new ReservationId(_fixture.BedReservationId));

        Assert.NotNull(reservation);

        var originalStart = reservation.reservationDateTime;
        var originalEnd = reservation.endDateTime;
        var originalStatus = reservation.status;
        var originalResource = reservation.resourceId;

        reservation.AddNote("New note");

        // These changes must not be persisted by the note update.
        reservation.reservationDateTime = At(11);
        reservation.endDateTime = At(12);
        reservation.status = ReservationStatus.Cancelled;
        reservation.resourceId = new ResourceId(_fixture.ChairId);

        await repository.SaveAsync(reservation);

        repository.ClearChangeTracker();

        var persisted = await repository.GetByIdAsync(
            reservation.reservationId);

        Assert.NotNull(persisted);

        Assert.Equal("New note", persisted.note);
        Assert.Equal(originalStart, persisted.reservationDateTime);
        Assert.Equal(originalEnd, persisted.endDateTime);
        Assert.Equal(originalStatus, persisted.status);
        Assert.Equal(originalResource, persisted.resourceId);

        await transaction.RollbackAsync();
    }

    [Fact]
    public async Task BeginTransactionAsync_UsesSerializableIsolation()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        await using var transaction =
            await repository.BeginTransactionAsync();

        Assert.Equal(
            IsolationLevel.Serializable,
            transaction.GetDbTransaction().IsolationLevel);

        await transaction.RollbackAsync();
    }

    [Fact]
    public async Task ClearChangeTracker_RemovesTrackedEntities()
    {
        using var scope = _fixture.Factory.Services.CreateScope();

        var context = scope.ServiceProvider
            .GetRequiredService<SalonKDbContext>();

        var repository = new ReservationRepository(context);

        await context.Reservations.FirstAsync();

        Assert.NotEmpty(context.ChangeTracker.Entries());

        repository.ClearChangeTracker();

        Assert.Empty(context.ChangeTracker.Entries());
    }
}