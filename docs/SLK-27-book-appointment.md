# SLK-27 – CLT: Book appointment

A client books one or more beauty services at a free time, online.
UC02 "Book appointment" in the system document. Builds on SLK-39 (client
schedule) and SLK-35 (chairs/beds and artist reservations).

**Not in this ticket:** payment. The team decided to do payment later, so the
appointment is saved as `Booked` with its total price, and nothing is charged.

## Backend

- `POST /api/v1/clients/{clientId}/appointments` (Client only, and only for
  their own `clientId`; anyone else gets 403 `ACCESS_DENIED`).
  Body: `{ serviceIds: ["1", "3"], startTime: "2026-12-15T10:00:00-05:00", notes?: "..." }`.
  - `201` with the booked appointment: start/end (salon time), total duration,
    total price, services, `status: "Booked"`, `confirmationSent`.
  - `400` `SERVICES_REQUIRED`, `SERVICE_NOT_FOUND` (unknown or inactive),
    `INVALID_START_TIME` (in the past, or not on a 15-minute slot), `NOTES_TOO_LONG`.
  - `409` `TIME_UNAVAILABLE` (closed, blocked, or overlaps another appointment),
    `NO_RESOURCE_AVAILABLE` (no free chair/bed of a type a service needs).
  - `403` `CLIENT_CANNOT_BOOK` (banned client), `404` `CLIENT_PROFILE_NOT_FOUND`.
- `Services/AppointmentBooking/Appointment/Booking/AppointmentBookingService`:
  1. duration and price are the sums of the chosen services;
  2. every 15-minute slot of the appointment must be free, using the same
     `ScheduleAvailabilityCalculator` as the owner and client schedules;
  3. one free resource per type the services need (`Service.resourceNeeded`),
     skipping `Unavailable` resources, active artist reservations and resources
     already held by an appointment (same rule as `ReservationService`), so an
     artist can't then reserve that chair;
  4. saved through `IAppointmentRepository.AddAsync`;
  5. `IBookingConfirmationSender` sends the confirmation.
- `GET /api/v1/clients/{clientId}/appointments/bookable-starts?date=…&view=day|week&serviceIds=1&serviceIds=2`
  (same access rule) returns the start times the booking page may offer for
  those services. It runs the same checks as booking, including a free
  chair/bed for each service, so the page never offers a time that booking
  would refuse (e.g. when an artist has reserved the only chair).
- Confirmation: `LoggingBookingConfirmationSender` only logs it (client id and
  appointment, no email address). The email/SMS services (Resend/Twilio) plug in
  behind the same interface later.
- No new tables or migration: `Appointments`, `AppointmentServices` and
  `AppointmentResources` already exist.
- A client can book as many appointments as they want; only overlapping times
  are refused.

## Frontend

- **Timetable** (`client/ClientTimetable.tsx`): the salon schedule is now drawn
  like the owner's weekly calendar: hours 09:00–18:00 down the side, one column
  per day, blocks placed by time. Statuses are written on each block, not only
  shown by colour. Used by:
  - `/client/available-schedule` (SLK-39 page): the list/table is replaced by
    the timetable. The client's own appointments are links to their
    appointment list. Clicking a day heading opens that day. A "Prendre
    rendez-vous" link leads to `/book`.
  - `/book`: in booking mode there is no hours column; each free 15-minute row
    shows its time and is a button (`aria-pressed` when chosen) when the whole
    appointment fits there. Free time that is too short is grey and struck
    through. The chosen appointment becomes one block over all the rows it
    takes (time range, services, total), with "↑ 15 min / ↓ 15 min" buttons to
    move it. Prices on the booking page have no "$" (client's request; the
    services pages keep the shared formatPrice).
    Times already past show as unavailable on both pages.
- **Booking page** (`booking/BookAppointmentPage.tsx`, route `/book`, Client only;
  replaces the "coming soon" placeholder):
  1. choose one or more services (checkboxes); `?serviceId=` from a service's
     page is preselected; the count, total time and total price update live;
  2. choose a time on the timetable (week by week);
  3. review date, time, services, total duration and total price, add optional
     notes, confirm;
  4. confirmation screen (focus moves to its heading) with links to the salon
     schedule, "My appointments", and "Book another appointment".
  If the time was taken meanwhile, the error is shown and the timetable reloads.
- All text in `locale/{fr,en}/client.json` (`book`, `timetable`, `browse.bookLink`).
  The unused "coming soon" text was removed from `services.json`.

## Acceptance criteria

| Criterion | Where |
|---|---|
| Schedule looks like a timetable, not a list | `ClientTimetable` on `/client/available-schedule` and `/book` |
| Clients can select one or more beauty services | Step 1 checkboxes; `serviceIds` list |
| Clients can view and select available times | Step 2 timetable buttons (only times where the services fit) |
| Details and total price before confirmation | Step 3 summary |
| Payment | **Skipped** (team decision, done later) |
| Appointment saved and confirmation sent | `POST …/appointments` → `Booked`; `IBookingConfirmationSender` (logged for now) + confirmation screen |
| Localized | `client.json` fr/en |
| Accessible | Labelled checkboxes, `aria-pressed` time buttons with full spoken labels, text statuses, focus moved to the confirmation, `aria-live` totals and errors; axe test BK4 |
| Clients can easily access their booking in the schedule | Their appointment is a link on the timetable; "See it in the salon schedule" after booking |
| Clients can still book when they already have an appointment | No limit; tested (unit, integration, e2e) |
| Their own appointments show instead of "unavailable" | `MINE` blocks ("Votre rendez-vous" + services) |
| All other unavailable slots stay unavailable | Booking refuses them (`TIME_UNAVAILABLE`); timetable offers no button there |

## Tests

- Backend unit: `AppointmentBookingServiceTests` (totals, resources, overlaps,
  closed days, blocked days, 15-minute grid, past times, services, banned client).
- Backend integration: `BookAppointmentApiTests` (201 + saved + shows as `MINE`,
  second booking, overlap 409, other client/roles 403, bad service, past time).
- Frontend: `BookAppointmentPage.test.tsx`, `BookAppointmentRoute.test.tsx`
  (real fr/en text + axe), `ClientAvailableSchedule.test.tsx`, `scheduleBlocks.test.ts`.
- E2E: `tests/e2e/booking/book-appointment.spec.ts` and `.mobile.spec.ts`.
  The signed-in tests really book appointments for the test client (Maria) in
  the database they run against.
- The phone e2e test fails if the booking page is wider than the screen and
  names the elements that stick out. (It caught the visually-hidden day names
  escaping the timetable's scroll box; `.client-timetable` is now positioned.)

## Owner books for a client (added after review on PR #18)

- Same page and endpoints. `POST …/appointments`, `GET …/appointments`
  (schedule) and `GET …/bookable-starts` now accept the Owner role as well:
  for the owner the `{clientId}` in the URL says which client the booking is
  for (`BookingClient.ResolveAsync`); a client is still limited to their own id
  (403 otherwise). Artists are refused. Banned clients can't be booked for.
- `/book` is open to the owner: they first pick the client (search from SLK-45,
  `ClientPicker`), then the same steps. The client's appointments show as
  "Rendez-vous du client"; the confirmation is sent to the client and links to
  the owner's schedule.
- Prices on the booking page are whole numbers ("50"), cents only when there
  are some (review comment).

## Review changes (PR #18)

- `AppointmentBookingService` reaches other contexts through their services:
  `IClientService.FindClientToBookForAsync` (which client the booking is for),
  `ServiceService.GetServiceDetailsAsync` (active services only) and
  `IReservationService.GetResourceOccupancyAsync` (chairs/beds and when they are
  in use). Only its own aggregate uses a repository (`IAppointmentRepository`).
- The request checks are in one private `ValidateRequestAsync`.
- Two bookings for the same time at the same moment: `TryAddAsync` saves
  bookings one at a time (a PostgreSQL transaction lock) and checks for an
  overlap again just before saving; the second gets `TIME_UNAVAILABLE` (409).
  Integration test: `TwoBookingsForTheSameTimeAtOnce_OnlyOneWins`.
- Visitors who are not signed in see "Pour prendre rendez-vous en ligne, il
  vous faut un compte client" with **Créer un compte** (Auth0 sign-up screen)
  and **Se connecter**, instead of "Accès refusé" (`BookingRoute`). Artists
  are still refused, and the navbar no longer shows them the booking tab.
- The summary (review step and confirmation) is a left-aligned card with one
  row per service and the total set apart; the owner's client list keeps a
  dark text colour in dark mode.
