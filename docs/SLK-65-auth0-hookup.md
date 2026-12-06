# SLK-65 – Set client privileges

How the Client role and permissions work, and the few setup steps that are
still done by hand.

## What is in place

**Backend**
- `Authorization/AccountTypeRoleTransformation.cs`: gives each signed-in user a
  role from the account type chosen at registration (Auth0 claim
  `https://salonk.app/account_type`, from STM-SLK-12): `artist` → **Artist**,
  anything else → **Client**. Users who already have a role claim (Owner) are
  left alone.
- `Client.AuthUserId` (added by STM-SLK-12 registration) links a Client to the
  logged-in user, and is how the "me" endpoints find the caller's own record.
- `IClientRepository` / `IClientService` hold both the registration methods
  (`ExistsAsync`, `CreateAsync`, `CreateClientAsync`) and the SLK-65 ones.
- The Client entity has every DDD attribute: `Status` (`ClientStatus`: Active,
  Inactive, Flagged, Banned), `CanBookRecurring` and `NotificationPreference`
  (Email, Phone), added by migration `AddClientStatusAndPreferences`. They are
  stored now and returned by `GET clients/me`; the use cases that act on them
  come later.
- Shared helpers live in `Utils/`: `ClientUtils` (id parsing, DTO mapping) and
  `SalonTime` (Montréal time zone).
- No `CancellationToken` parameters, per the team decision.
- `ClientsControllerBase` holds the actions; `Controllers/V1/ClientsController` and `Controllers/V2/ClientsController` only add the `/api/v1` and `/api/v2` routes:

  | Endpoint | Who |
  |---|---|
  | `GET clients/me` | Client: own profile |
  | `GET clients/me/appointments` | Client: own schedule |
  | `GET clients/{clientId}` | Owner (any client) or the client themself; everyone else 403 |

- 401/403 responses carry `{ "code": "NOT_AUTHENTICATED" | "ACCESS_DENIED" }`.
- Development seed: **Maria Garcia** (`maria@example.com`), a test client with one
  past and one upcoming appointment.
- The `CancellationToken` was removed from the get-appointment path
  (`ScheduleController` → `ScheduleService` → `ScheduleRepository`).

**Frontend**
- `src/auth/`: `AuthContext` (`useAuth()`), `RequireRole`, `Can`, `permissions.ts`.
- `/client/schedule` page, guarded by `RequireRole roles={[ROLES.Client]}`.
- FR/EN access-denied page and error messages (`auth.json`, `client.json`).

## Auth0 login

- `src/auth/Auth0AuthBridge.tsx` feeds `useAuth0()` into `AuthContext`, and
  `main.tsx` wraps the router in it. The role comes from the same
  `https://salonk.app/account_type` claim as on the backend.
- API calls use `getAccessTokenSilently()`, so the token's audience comes from
  `VITE_AUTH0_AUDIENCE` (frontend `.env`). It must match `Auth0:Audience` on the
  backend (`https://salonk/api/v2/`), or the API answers 401.
- The navbar profile menu shows **Mes rendez-vous / My appointments** to clients
  only (`<Can permission="viewOwnSchedule">`).
- Signed-in e2e tests in `tests/e2e/auth/client-privileges.spec.ts` reuse the
  `E2E_AUTH_EMAIL` / `E2E_AUTH_PASSWORD` account and are skipped without them.

## Still to do by hand

### Link Maria to the test login

1. Sign in with the test account and open `/auth-test`. Copy the **User ID**
   (for example `auth0|1234…`).
2. Give it to the backend, either in `appsettings.Development.json`:
   ```json
   "DevelopmentData": { "MariaAuthUserId": "auth0|1234…" }
   ```
   or as `DevelopmentData__MariaAuthUserId` in `docker-compose.yml`.
3. Start the backend with `SeedDevelopmentData=true`. If Maria already exists,
   the seeder only sets her `AuthUserId`.

Accounts created through sign-up (STM-SLK-12) get their Client record
automatically, so this is only needed to see Maria's seeded appointments. A
signed-in user with no Client record sees "We could not find your client
profile" on the client pages.

### Check the migrations

The `AddClientStatusAndPreferences` migration was written by hand (no .NET SDK was available). Run once:

```bash
cd backend/backend
dotnet ef migrations has-pending-model-changes
```

It should report no pending changes.

### Owner pages

`/owner/schedule` is still not guarded in the frontend, because no one can log
in as an Owner yet. The backend already returns 403 to clients. Once Owner
accounts exist, wrap those routes in `<RequireRole roles={[ROLES.Owner]}>`.
