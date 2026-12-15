# SLK-34 OWN-Manage appointment availability

As the owner, I want to block dates when I am unavailable so that clients cannot
book appointments during my time off.

## What already existed

- `BlockedPeriod` (start date, end date, optional reason) and its table, from SLK-35.
- `ScheduleAvailabilityCalculator` marks blocked dates as `BLOCKED`, so the owner
  schedule already shows them, and booking (SLK-27) already refuses those times.

This ticket adds the part the owner uses to manage them.

## Backend

`BlockedPeriodController`, Owner only, under `/api/v1` and `/api/v2`:

| Endpoint Name | Method | Endpoint |
|---|---|---|
| Get Blocked Periods | GET | /api/v1/blocked-periods |
| Block Period | POST | /api/v1/blocked-periods |
| Remove Blocked Period | DELETE | /api/v1/blocked-periods/{blockedPeriodId} |

- **GET**: periods that have not ended yet (ending today or later), earliest first.
- **POST** body: `startDate`, optional `endDate` (none = one day), optional `reason`
  (max 500), `confirmOverlap`.
  - 201 with the period and any `overlappingAppointments`.
  - 400 with `errors` when the request is invalid (no start date, end before start,
    more than 366 days, reason too long).
  - 400 `BLOCKED_PERIOD_IN_PAST` when the start date is today or earlier.
  - 409 `BLOCKED_PERIOD_ALREADY_BLOCKED` when part of the period is already blocked.
  - 409 `APPOINTMENTS_OVERLAP` with `overlappingAppointments` when appointments
    (not cancelled or no-show) fall in the period and `confirmOverlap` is false.
    Nothing is stored. Sending the same period with `confirmOverlap: true` stores it.
    Appointments are never cancelled.
- **DELETE**: 204, or 404 `BLOCKED_PERIOD_NOT_FOUND`.

Layers: `BlockedPeriodController` → `BlockedPeriodService` → `IBlockedPeriodRepository`
(its own repository). For appointments it calls `IAppointmentService.GetActiveAppointmentsAsync`
(new), not the appointment repository. "Today" is the salon's date (America/Toronto);
the service takes an optional `TimeProvider` for tests.

No migration: the table already existed.

**Booking and blocking at the same moment.** Saving a blocked period takes the same
Postgres advisory lock as saving a booking (`AppointmentRepository.ScheduleLockKey`), and
each re-checks the other while holding it: a booking checks for blocked days, and a block
checks that the active appointments in the period are exactly the ones the owner was shown.
So whichever goes first wins and the other is refused (booking: `TIME_UNAVAILABLE`; block:
`APPOINTMENTS_OVERLAP` with the up-to-date list). Tested by
`BlockingAndBookingTheSameDayAtOnce_ExactlyOneSucceeds`.

## Frontend

`/owner/availability` (owner sidebar: **Disponibilités / Availability**):

- Form: start date, end date (empty = one day), reason. Date pickers start at tomorrow.
  The form is checked like the server before anything is sent.
- If appointments fall in the period, the page lists them (time, client, services)
  and explains they will not be cancelled. **Bloquer quand même** saves; **Ne pas bloquer**
  goes back. Changing the dates asks the server again.
- List of upcoming blocked dates with **Retirer** on each, and a link to the owner schedule.
- FR/EN in `public/locale/{fr,en}/availability.json`.

## Acceptance criteria

| Criterion | Where |
|---|---|
| The owner can mark a future date or date range as unavailable | POST, page form |
| Clients cannot book a new appointment in the blocked period | Already done by the availability calculator and SLK-27 booking |
| The unavailable dates appear in the owner schedule | Already done (`BLOCKED` slots); integration test checks it |
| Overlapping appointment → warning, not cancelled | 409 + confirm step |
| The owner can remove a blocked period; it becomes available if nothing else applies | DELETE, **Retirer** |
| Invalid dates or failed saves leave availability unchanged | Validation, single save, "Rien n'a été modifié" messages |

## Tests

- Backend unit: `BlockedPeriodServiceTests`, `CreateBlockedPeriodDTOTests`, `BlockedPeriodControllerTests`.
- Backend integration: `BlockedPeriodsApiTests` (real database: create, list, schedule shows BLOCKED,
  overlap warning then confirm, remove, past date, end before start, already blocked, 401/403, v2 route).
- Frontend: `OwnerAvailability.test.tsx`, `availabilityApi.test.ts`, `availabilityForm.test.ts`.
- E2E: `tests/e2e/availability/` (desktop + phone). The overlap test fakes the POST so it does not
  need a real appointment; the range test really saves and then removes its block.
