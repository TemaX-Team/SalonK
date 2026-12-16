# SLK-64 OWN-Authorize Artist

As an owner, I want to be able to manually approve an account registered as an artist.

## What already existed

- `Artist.IsAuthorized`, set to `false` when an artist registers.
- Only `GET /artists/me` and making a reservation checked it.

## Backend

**Approval gate (`Authorization/ArtistApprovalFilter.cs`)**, registered for every controller
in `Program.cs`. It runs after `[Authorize]`. A signed-in Artist whose account is missing or
not approved gets `403 { code: "ARTIST_NOT_AUTHORIZED" }`, on every endpoint, today's and
future ones. The exceptions are marked `[AllowUnapprovedArtist]`:

- `POST /api/registration`: a new artist registers before being approved.
- `GET /api/v1/artists/me`: tells a pending artist they are not approved yet.

Owners and clients are not affected. It checks the database on each request, so a change
takes effect right away.

**Owner endpoint (`ArtistController`)**, Owner only, `/api/v1` and `/api/v2`:

| Endpoint Name | Method | Endpoint |
|---|---|---|
| Set Artist Authorization | PUT | /api/v1/artists/{artistId}/authorization |

- Body: `{ "isAuthorized": true | false }`.
- 200 with the artist's profile, 400 without a value, 404 `ARTIST_PROFILE_NOT_FOUND`.
- Removing the approval keeps the artist's existing reservations.

`isAuthorized` was added to the owner's artist list (`GET /artists`) and profile.

## Frontend

- **Owner, Gestion des artistes:** "En attente" badge in the list, and an **Autorisation**
  section in the profile with **Autoriser l'artiste** / **Retirer l'autorisation**. Removing
  asks for confirmation and says reservations are kept.
- **Artist:** `ArtistApprovalGate` wraps the artist pages (`/artist/schedule`). A pending
  artist sees "Compte en attente d'approbation" instead.
- FR/EN in `artist.json` (`ownerArtists.authorization`, `ownerArtists.pendingBadge`, `approval`).

Shared component change: `OwnerProfileManagement` got an optional `pending` flag on list
entries (badge) and `renderExtra(profile, { refreshList })`. Clients are unchanged.

## Acceptance criteria

| Criterion | Where |
|---|---|
| The artist cannot view anything on the app until approved | API gate + `ArtistApprovalGate` |
| The artist cannot view the appointments schedule | Already owner-only; integration test added |
| The owner can see registered artists and authorize/deauthorize them | Badge + Autorisation section, `PUT .../authorization` |
| After approval, the artist can view reservations/resources and make reservations | Gate lets them through; tested |
| The approval process is localized | FR/EN, tests in both |

## Tests

- Backend unit: `ArtistApprovalFilterTests`, `ArtistAuthorizationServiceTests`.
- Backend integration: `ArtistApprovalApiTests` (pending artist refused everywhere but `/me`;
  owner approves → artist gets in, removes → blocked again; owner list shows the status;
  artist can't see the appointments schedule; 404/400/403/401).
- Frontend: `ArtistAuthorizationPanel.test`, `OwnerArtistsAuthorization.test`,
  `ownerArtistAuthorizationApi.test`, `ArtistApprovalGate.test`.
- E2E: `tests/e2e/artist-resource-rental/artist-authorization.spec.ts`. The owner side uses
  faked artists so the real test artist stays approved.
