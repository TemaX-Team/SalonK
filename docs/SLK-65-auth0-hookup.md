# SLK-65 – Set client privileges: hooking up the login

Everything for SLK-65 is in place except the parts that need the Auth0 login
from STM-SLK-62 (Xavier). This page lists exactly what is left.

## What is already done

**Backend**
- `Authorization/DefaultClientRoleTransformation.cs`: any signed-in user with no
  role becomes a **Client** (team rule: current login = client login). Users with
  an Owner/Artist role claim are left alone.
- `Authorization/Roles.cs` is byte-for-byte the same file as on the STM-SLK-62
  branch, so the merge will not conflict on it.
- `Client.AuthUserId` links a Client to the logged-in user (`sub` claim), with a
  unique index (migration `AddClientAuthUserId`).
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
  (`ScheduleController` → `ScheduleService` → `ScheduleRepository`). The new
  Client queries take a `CancellationToken` instead.

**Frontend**
- `src/auth/`: `AuthContext` (`useAuth()`), `RequireRole`, `Can`, `permissions.ts`.
- `/client/schedule` page, guarded by `RequireRole roles={[ROLES.Client]}`.
- FR/EN access-denied page and error messages (`auth.json`, `client.json`).
- Until the login is plugged in, everyone is treated as signed out, so
  `/client/schedule` shows "Accès refusé".

## Hooked up to the Auth0 login (after STM-SLK-62 was merged)

- `src/auth/Auth0AuthBridge.tsx` feeds `useAuth0()` into `AuthContext`, and
  `main.tsx` wraps the router in it. A signed-in user with no role claim is a
  Client. When Owner/Artist accounts exist, put their role in the
  `https://salonk/roles` claim and they are picked up automatically.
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

Until this is done, a signed-in user sees "We could not find your client
profile" on the client pages. That is expected: the role checks pass, but no
Client record is linked yet.

### Check the migrations

The migrations were written by hand (no .NET SDK was available). Run once:

```bash
cd backend/backend
dotnet ef migrations has-pending-model-changes
```

It should report no pending changes.

### Owner pages

`/owner/schedule` is still not guarded in the frontend, because no one can log
in as an Owner yet. The backend already returns 403 to clients. Once Owner
accounts exist, wrap those routes in `<RequireRole roles={[ROLES.Owner]}>`.
