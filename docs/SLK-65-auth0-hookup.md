# SLK-65 – Set client privileges

How the Client role and permissions work, and the few setup steps that are
still done by hand.

## What is in place

**Backend**
- `Authorization/AccountTypeRoleTransformation.cs`: gives each signed-in user a
  role from the account type chosen at registration (Auth0 claim
  `https://salonk.app/account_type`, from STM-SLK-12): `owner` → **Owner**,
  `artist` → **Artist**, anything else → **Client**. Users who already have a
  role claim are left alone. The Owner's Auth0 account only needs
  `account_type: owner`; no Owner entity is needed for these checks.
- `Client.AuthUserId` (added by STM-SLK-12 registration) links a Client to the
  logged-in user, and is how the "me" endpoints find the caller's own record.
- `IClientRepository` / `IClientService` hold both the registration methods
  (`ExistsAsync`, `CreateAsync`, `CreateClientAsync`) and the SLK-65 ones.
- The Client entity has every DDD attribute: `Status` (`ClientStatus`: Active,
  Inactive, Flagged, Banned), `CanBookRecurring` and `NotificationPreference`
  (Email, Phone), added by migration `AddClientStatusAndPreferences`. They are
  stored now and returned by `GET clients/me`; the use cases that act on them
  come later.
- `Mappers/ClientMapper` parses the client id from the URL and maps entities to
  DTOs (named like the Mappers in the DLCDs). `Utils/SalonTime` holds the
  Montréal time zone.
- `Controllers/ClientsController` answers on `/api/v1/clients` and
  `/api/v2/clients`, like `ScheduleController`:

  | Endpoint | Who |
  |---|---|
  | `GET clients/me` | Client: own profile |
  | `GET clients/me/appointments` | Client: own schedule |
  | `GET clients/{clientId}` | Owner (any client) or the client themself; everyone else 403 |

- 401/403 responses carry `{ "code": "NOT_AUTHENTICATED" | "ACCESS_DENIED" }`.
- Development seed: **Maria Garcia** (`maria@example.com`), a test client with one
  past and one upcoming appointment.

**Frontend**
- `src/auth/`: `AuthContext` (`useAuth()`), `RequireRole`, `Can`, `permissions.ts`.
- `/client/schedule` page, guarded by `RequireRole roles={[ROLES.Client]}`.
- FR/EN access-denied page and error messages (`auth.json`, `client.json`).

## Auth0 login

- `src/auth/Auth0AuthBridge.tsx` feeds `useAuth0()` into `AuthContext`, and
  `main.tsx` wraps the router in it. The role comes from the same
  `https://salonk.app/account_type` claim as on the backend.
- API calls use `getAccessTokenSilently()`. The token's audience is
  `VITE_AUTH0_AUDIENCE` if set, otherwise `https://salonk/api/v2/` (set in
  `main.tsx`, so the Docker build works too). It must match `Auth0:Audience` on
  the backend, or the API answers 401.
- In Auth0, the frontend app needs user access to the SalonK API (Applications →
  APIs → SalonK API → Application Access). Otherwise sign-in fails with "client
  not authorized to access resource server".
- The navbar profile menu shows **Mes rendez-vous / My appointments** to clients
  only (`<Can permission="viewOwnSchedule">`).
- Signed-in e2e tests in `tests/e2e/auth/client-privileges.spec.ts` reuse the
  `E2E_AUTH_EMAIL` / `E2E_AUTH_PASSWORD` account and are skipped without them.

## Owner pages

- `/owner/schedule` and `/owner/schedule/appointments/:id` are wrapped in
  `<RequireRole roles={[ROLES.Owner]}>`. Clients and artists get the FR/EN
  access-denied page; the backend already answers 403.
- The owner schedule API (`scheduleApi.ts`) now sends the Auth0 token, through
  `src/auth/accessToken.ts` (the bridge registers it), so a signed-in Owner sees
  the schedule. The function signatures did not change.
- The owner e2e tests sign in with the owner test login and keep their mocked
  API. They open pages with `openInApp` (no full reload) so the login stays.

## Test logins (Auth0, development only)

| Login | `account_type` | Used for |
|---|---|---|
| Owner test user | `owner` | Owner pages, owner e2e tests (`E2E_OWNER_EMAIL` / `E2E_OWNER_PASSWORD`) |
| Maria test user | none (Client by default) | Seeded client data (`DevelopmentData__MariaAuthUserId`) |
| Client test user | `client` | Client e2e tests (`E2E_AUTH_EMAIL` / `E2E_AUTH_PASSWORD`) |

Passwords are shared in the team chat, not in the repo. To run the signed-in
tests in CI, add the four `E2E_*` values as GitHub repository secrets
(Settings → Secrets and variables → Actions). Without them those tests skip.

## Development data

`docker-compose.yml` sets `SeedDevelopmentData=true`, so on start the backend
applies the migrations (no manual `dotnet ef database update` needed in Docker
or codespaces) and seeds the test data: services, clients and appointments,
**Maria Garcia** with two appointments, and two artists with chairs A/B, bed C
and their reservations. Maria is linked to the Maria test login through
`DevelopmentData__MariaAuthUserId`; sign in with it to see her data.

A signed-in user with no Client record sees "We could not find your client
profile" on the client pages. Accounts created through sign-up get their record
automatically (refresh once after the first sign-in).
