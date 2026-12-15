# SLK-39 – CLT: View available schedule

A client can browse the salon schedule without booking anything.
Builds on SLK-65 (Client role, `AuthContext`, `RequireRole`).

## Backend

- `GET /api/v1/clients/{clientId}/appointments?date=YYYY-MM-DD&view=day|week`
  (Client only, and only for their own `clientId`; anyone else gets 403) returns:
  - `timeSlots`: 15-minute slots marked `AVAILABLE`, `UNAVAILABLE` (another
    client's booking or a blocked day), `CLOSED` (outside opening hours) or `MINE`
    (the client's own appointment, with its `appointmentId`). It uses the same
    `ScheduleAvailabilityCalculator` as the Owner's schedule. Other clients'
    names and details are never returned.
  - `myAppointments`: the client's own appointments in the period.
- Uses `Utils/SalonTime.GetDateRange` and `Mappers/ClientMapper.ToAppointmentDTO`.
- No new tables: the schedule is built from the existing appointments and
  blocked periods.

## Frontend

- Page files are in `pages/schedule/client/` (same structure as the owner
  schedule). Route `/client/available-schedule`, guarded by `RequireRole roles={[ROLES.Client]}`.
- Day/week view, previous/today/next and a date picker.
- Each day is a table of merged time ranges with their status as text (not only
  colour). The page has no booking buttons or links.
  (SLK-27 later replaced the tables with a timetable and added a link to `/book`;
  see `SLK-27-book-appointment.md`.)
- All text in `locale/{fr,en}/client.json` under `browse`. French is the default.

## Acceptance criteria

| Criterion | Where |
|---|---|
| Clients can browse the appointments schedule | `/client/available-schedule`, `GET clients/{clientId}/appointments` |
| All unavailable timeslots are marked as unavailable | `UNAVAILABLE` / `CLOSED` statuses |
| A client's existing appointment shows for them instead of unavailable | `MINE` status + service names |
| The client can see which resources were reserved by which artist | **Not in this PR.** Resources and reservations belong to the Artist & Resource Rental ticket; this view gets added once that ticket is merged |
| The client cannot book services with an artist | Read-only page: no booking actions |
| The schedule page is localized | `client.json` (fr/en) |
| The schedule page follows accessibility standards | Tables with captions and `scope`, status as text, `aria-pressed` toggles, labelled date input, `aria-live` loading/errors |

## Login

Hooked up to the Auth0 login: the navbar profile menu shows **Horaire du salon /
Salon schedule** to clients, and a signed-in e2e test (skipped without
`E2E_AUTH_EMAIL` / `E2E_AUTH_PASSWORD`) opens the page from there. A client's own
appointments only show once their login is linked to a Client record (see
"Link Maria to the test login" in `docs/SLK-65-auth0-hookup.md`).
