using System.Security.Claims;
using backend.DTOs.AppointmentBooking.Appointment.Owner;
using backend.DTOs.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Artist;
using backend.Models.ArtistResourceRental.Reservation;
using backend.Models.ArtistResourceRental.Resource;
using backend.Repositories.ArtistResourceRental.Reservation;
using backend.Services.AppointmentBooking.Appointment.Scheduling;
using backend.Services.ArtistResourceRental.Artist;
using backend.Services.ArtistResourceRental.Reservation;
using backend.Services.ArtistResourceRental.Resource;
using backend.Tests.TestDoubles;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Npgsql;

using ArtistModel = backend.Models.ArtistResourceRental.Artist.Artist;
using ReservationModel = backend.Models.ArtistResourceRental.Reservation.Reservation;
using ResourceModel = backend.Models.ArtistResourceRental.Resource.Resource;
using AppointmentModel = backend.Models.AppointmentBooking.Appointments.Appointment;

namespace backend.Tests.Unit.ArtistResourceRental.Reservation;

public class ReservationConcurrencyTests
{
    private readonly ArtistId _artistId = new(1);
    private readonly FakeReservationRepository _repository;
    private readonly ReservationService _service;

    public ReservationConcurrencyTests()
    {
        _repository = new FakeReservationRepository();

        var artistRepository = new TestArtistRepository();

        artistRepository.Artists.Add(new ArtistModel
        {
            ArtistId = _artistId,
            Name = "Test Artist",
            AuthUserId = "test-artist",
            Email = "artist@salonk.test",
            IsAuthorized = true
        });

        var contextAccessor = new HttpContextAccessor
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(
                    new ClaimsIdentity(
                        new[]
                        {
                            new Claim(
                                ClaimTypes.NameIdentifier,
                                "test-owner"),

                            new Claim("sub", "test-owner"),

                            new Claim(
                                ClaimTypes.Role,
                                "Owner")
                        },
                        "TestAuth"))
            }
        };

        _service = new ReservationService(
            _repository,
            new FakeResourceService(),
            new ArtistService(artistRepository),
            new FakeAppointmentService(),
            contextAccessor);
    }

    private static CreateReservationRequestDTO CreateRequest()
    {
        return new CreateReservationRequestDTO
        {
            StartTime = new DateTimeOffset(
                DateTime.UtcNow.Date.AddDays(7).AddHours(15),
                TimeSpan.Zero),

            DurationMinutes = 60,
            ResourceType = ResourceType.Chair
        };
    }

    private static PostgresException SerializationFailure()
    {
        return new PostgresException(
            "Serialization failure",
            "ERROR",
            "ERROR",
            PostgresErrorCodes.SerializationFailure);
    }

    private static Exception CreateFailure(bool wrapped)
    {
        var exception = SerializationFailure();

        return wrapped
            ? new DbUpdateException(
                "Database update failed",
                exception)
            : exception;
    }

    [Fact]
    public async Task MakeReservation_NoConflict_SucceedsImmediately()
    {
        var result = await _service.MakeReservationAsync(
            CreateRequest(),
            _artistId);

        Assert.Equal("RESERVATION_CREATED", result.Message);
        Assert.Equal(1, _repository.TransactionAttempts);
        Assert.Equal(1, _repository.SaveAttempts);
        Assert.Equal(1, _repository.CommitCount);
        Assert.Equal(0, _repository.ClearTrackerCount);
    }

    [Theory]
    [InlineData(false, 1)]
    [InlineData(false, 2)]
    [InlineData(true, 1)]
    [InlineData(true, 2)]
    public async Task MakeReservation_SerializationFailure_RetriesAndSucceeds(
        bool wrapped,
        int failureCount)
    {
        for (var i = 0; i < failureCount; i++)
        {
            _repository.Failures.Enqueue(
                CreateFailure(wrapped));
        }

        var result = await _service.MakeReservationAsync(
            CreateRequest(),
            _artistId);

        Assert.Equal(
            "RESERVATION_CREATED",
            result.Message);

        Assert.Equal(
            failureCount + 1,
            _repository.TransactionAttempts);

        Assert.Equal(
            failureCount + 1,
            _repository.SaveAttempts);

        Assert.Equal(
            failureCount,
            _repository.ClearTrackerCount);

        Assert.Equal(1, _repository.CommitCount);

        Assert.Equal(
            failureCount + 1,
            _repository.DisposedTransactions);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task MakeReservation_ThreeSerializationFailures_ReturnsConflict(
        bool wrapped)
    {
        for (var i = 0; i < 3; i++)
        {
            _repository.Failures.Enqueue(
                CreateFailure(wrapped));
        }

        var exception =
            await Assert.ThrowsAsync<InvalidOperationException>(
                () => _service.MakeReservationAsync(
                    CreateRequest(),
                    _artistId));

        Assert.Equal(
            "RESERVATION_CONFLICT",
            exception.Message);

        Assert.NotNull(exception.InnerException);

        Assert.Equal(3, _repository.TransactionAttempts);
        Assert.Equal(3, _repository.SaveAttempts);
        Assert.Equal(3, _repository.ClearTrackerCount);
        Assert.Equal(3, _repository.DisposedTransactions);
        Assert.Equal(0, _repository.CommitCount);
    }

    [Fact]
    public async Task MakeReservation_UnrelatedPostgresError_DoesNotRetry()
    {
        var failure = new PostgresException(
            "Unique constraint violation",
            "ERROR",
            "ERROR",
            PostgresErrorCodes.UniqueViolation);

        _repository.Failures.Enqueue(failure);

        var exception =
            await Assert.ThrowsAsync<PostgresException>(
                () => _service.MakeReservationAsync(
                    CreateRequest(),
                    _artistId));

        Assert.Same(failure, exception);

        Assert.Equal(1, _repository.TransactionAttempts);
        Assert.Equal(1, _repository.SaveAttempts);
        Assert.Equal(0, _repository.ClearTrackerCount);
        Assert.Equal(0, _repository.CommitCount);
        Assert.Equal(1, _repository.DisposedTransactions);
    }

    [Fact]
    public async Task MakeReservation_UnrelatedDbUpdateError_DoesNotRetry()
    {
        var failure = new DbUpdateException(
            "Unrelated database error");

        _repository.Failures.Enqueue(failure);

        var exception =
            await Assert.ThrowsAsync<DbUpdateException>(
                () => _service.MakeReservationAsync(
                    CreateRequest(),
                    _artistId));

        Assert.Same(failure, exception);

        Assert.Equal(1, _repository.TransactionAttempts);
        Assert.Equal(1, _repository.SaveAttempts);
        Assert.Equal(0, _repository.ClearTrackerCount);
        Assert.Equal(0, _repository.CommitCount);
    }

    [Fact]
    public async Task MakeReservation_CancelledRequest_DoesNotStartTransaction()
    {
        using var cancellation = new CancellationTokenSource();

        cancellation.Cancel();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => _service.MakeReservationAsync(
                CreateRequest(),
                _artistId,
                cancellation.Token));

        Assert.Equal(0, _repository.TransactionAttempts);
        Assert.Equal(0, _repository.SaveAttempts);
        Assert.Equal(0, _repository.CommitCount);
    }

    [Fact]
    public async Task MakeReservation_CancelledDuringRetry_StopsRetrying()
    {
        using var cancellation = new CancellationTokenSource();

        _repository.Failures.Enqueue(
            SerializationFailure());

        _repository.OnClearTracker =
            () => cancellation.Cancel();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => _service.MakeReservationAsync(
                CreateRequest(),
                _artistId,
                cancellation.Token));

        Assert.Equal(1, _repository.TransactionAttempts);
        Assert.Equal(1, _repository.SaveAttempts);
        Assert.Equal(1, _repository.ClearTrackerCount);
        Assert.Equal(0, _repository.CommitCount);
    }

    private sealed class FakeReservationRepository
        : IReservationRepository
    {
        public Queue<Exception> Failures { get; } = new();

        public int TransactionAttempts { get; private set; }
        public int SaveAttempts { get; private set; }
        public int CommitCount { get; private set; }
        public int ClearTrackerCount { get; private set; }
        public int DisposedTransactions { get; private set; }

        public Action? OnClearTracker { get; set; }

        public Task<IDbContextTransaction> BeginTransactionAsync(
            CancellationToken cancellationToken = default)
        {
            cancellationToken.ThrowIfCancellationRequested();

            TransactionAttempts++;

            return Task.FromResult<IDbContextTransaction>(
                new FakeTransaction(
                    () => CommitCount++,
                    () => DisposedTransactions++));
        }

        public Task<ReservationModel> SaveAsync(
            ReservationModel reservation,
            CancellationToken cancellationToken = default)
        {
            SaveAttempts++;

            cancellationToken.ThrowIfCancellationRequested();

            if (Failures.Count > 0)
            {
                throw Failures.Dequeue();
            }

            reservation.reservationId =
                new ReservationId(100);

            return Task.FromResult(reservation);
        }

        public void ClearChangeTracker()
        {
            ClearTrackerCount++;
            OnClearTracker?.Invoke();
        }

        public Task<List<ResourceId>>
            FindOverlappingResourceIdsAsynch(
                List<ResourceId> resourceIds,
                DateTimeOffset start,
                DateTimeOffset end,
                CancellationToken cancellationToken = default)
        {
            return Task.FromResult(
                new List<ResourceId>());
        }

        public Task<IReadOnlyList<ReservationModel>>
            GetOverlappingReservationsAsync(
                DateTimeOffset start,
                DateTimeOffset end,
                CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }

        public Task<IReadOnlyList<ReservationModel>>
            GetByResourceIdAsync(
                ResourceId resourceId,
                DateTimeOffset start,
                DateTimeOffset end,
                CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }

        public Task<ReservationModel?> GetByIdAndArtistIdAsync(
            ReservationId reservationId,
            ArtistId artistId,
            CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }

        public Task<ReservationModel?> GetByIdAsync(
            ReservationId reservationId,
            CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }
    }

    private sealed class FakeTransaction
        : IDbContextTransaction
    {
        private readonly Action _onCommit;
        private readonly Action _onDispose;

        public Guid TransactionId { get; } = Guid.NewGuid();

        public FakeTransaction(
            Action onCommit,
            Action onDispose)
        {
            _onCommit = onCommit;
            _onDispose = onDispose;
        }

        public void Commit()
        {
            _onCommit();
        }

        public Task CommitAsync(
            CancellationToken cancellationToken = default)
        {
            cancellationToken.ThrowIfCancellationRequested();

            Commit();

            return Task.CompletedTask;
        }

        public void Rollback()
        {
        }

        public Task RollbackAsync(
            CancellationToken cancellationToken = default)
        {
            return Task.CompletedTask;
        }

        public void Dispose()
        {
            _onDispose();
        }

        public ValueTask DisposeAsync()
        {
            Dispose();

            return ValueTask.CompletedTask;
        }
    }


    private sealed class FakeResourceService
        : IResourceService
    {
        public Task<ResourceModel> CreateAsync(
            ResourceType resourceType,
            CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }

        public Task<IReadOnlyList<ResourceModel>>
            GetAvailableResourcesByTypeAsync(
                ResourceType resourceType,
                CancellationToken cancellationToken = default)
        {
            IReadOnlyList<ResourceModel> resources =
                new List<ResourceModel>
                {
                new ResourceModel
                {
                    resourceId = new ResourceId(1),
                    resourceType = resourceType,
                    availabilityStatus =
                        ResourceAvailabilityStatus.Available
                }
                };

            return Task.FromResult(resources);
        }

        public Task<IReadOnlyList<ResourceModel>> GetAllAsync(
            CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }

        public Task<ResourceModel?> GetByIdAsync(
            ResourceId resourceId,
            CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }

        public Task<bool> UpdateAvailabilityAsync(
            ResourceId resourceId,
            ResourceAvailabilityStatus availabilityStatus,
            CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }
    }

    private sealed class FakeAppointmentService
        : IAppointmentService
    {
        public Task<List<ResourceId>>
            FindOverlappingResourceIdsAsync(
                List<ResourceId> resourceIds,
                DateTimeOffset start,
                DateTimeOffset end,
                CancellationToken cancellationToken = default)
        {
            return Task.FromResult(
                new List<ResourceId>());
        }

        public Task<ScheduleResponseDTO> GetScheduleAsync(
            DateOnly selectedDate,
            string view,
            CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }

        public Task<AppointmentDetailsDTO?>
            GetAppointmentDetailsAsync(
                string appointmentId,
                CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }

        public Task<IReadOnlyList<AppointmentModel>>
            GetOverlappingResourceAppointmentsAsync(
                DateTimeOffset start,
                DateTimeOffset end,
                CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }

        public Task<IReadOnlyList<AppointmentSummaryDTO>> GetActiveAppointmentsAsync(
            DateOnly startDate,
            DateOnly endDate,
            CancellationToken cancellationToken = default)
                {
                    return Task.FromResult<IReadOnlyList<AppointmentSummaryDTO>>(
                        Array.Empty<AppointmentSummaryDTO>());
                }
    }
}