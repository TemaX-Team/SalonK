# SLK-67 – CLT: Fill out waiver

As a client, I want to complete waivers electronically so that I can avoid
filling out paperwork at the salon. Builds on OWN-SLK-74 (the owner writes
waivers and chooses which services require them) and SLK-27 (book appointment).

## Names

The code uses the DDD's names: a client's **SignedWaiver** (`signedWaiverId`,
`waiverId`, `templateVersion`, `signedDate`, and a `Signature` value object with
`signatureData`), recorded by `recordSignedWaiver`. Signing is part of the existing
waiver classes: `WaiverController`, `WaiverService` and `WaiverRepository`. There
are no separate signature classes.

**DDD fields left out (decided).** These SignedWaiver fields are not built:

- `expiryDate` and `status` (`Signed`/`Expired`): signed waivers never expire. The
  client signs again only when the owner saves a new version, and a saved signed
  waiver cannot be changed, so a stored status could never move to `Expired`.
- `allergies`: nothing in this ticket asks for it.

The code also keeps `language` (the language the waiver was read in), which the
DDD does not have. The DDD itself is left unchanged.

## Decisions

- **A signed waiver is per client and per template version, not per appointment.**
  It is saved to the client's profile and reused for every later booking. It never
  expires: the client signs again only when the owner saves a new version of that
  waiver.
- **The signature is a typed full name plus an "I agree" box.** The name is required,
  trimmed, at most 150 characters, and is not compared to the profile name. The
  record also keeps the exact version read (`waiverId` + `templateVersion`), the
  language it was read in (`fr`/`en`) and the server's time.
- **Only the client signs.** When the owner books for a client by phone, booking is
  not blocked: the client sees the waivers under "Waivers to sign" on their profile
  and signs them there.
- **Signed waivers cannot be changed or deleted**, like waiver versions.
- **Not in this ticket:** a view for the owner or artist of who signed what. That
  comes later.

## Backend

**Table `SignedWaivers`** (migration `AddSignedWaivers`): `ClientId`, `WaiverId`,
`TemplateVersion`, `Signature` (max 150), `Language` (`fr`/`en`, check constraint),
`SignedDate`.

- Unique index on (`ClientId`, `WaiverId`, `TemplateVersion`): one signed waiver per
  client and version.
- Trigger `TR_SignedWaivers_Immutable` refuses every update and delete.
- Foreign key (`WaiverId`, `TemplateVersion`) → `WaiverVersions` (`WaiverId`,
  `VersionNumber`) and foreign key to the client, both `Restrict`. A signed version
  can never be deleted, and a version that does not exist cannot be signed.

**Client endpoints, on `WaiverController` (`/api/v1/waivers`, `[controller]` route).**
They are Client only (Owner and Artist get 403) and act for the signed-in client:

| Endpoint Name | Method | Endpoint |
|---|---|---|
| Required waivers | GET | /api/v1/waivers/required?serviceIds=1&serviceIds=4 |
| Sign a waiver | POST | /api/v1/waivers/signed |
| My signed waivers | GET | /api/v1/waivers/signed |
| Waivers to sign | GET | /api/v1/waivers/pending |

- **Required waivers:** the active waivers these services require, each once, with
  the current version in both languages, `signed` and `signedDate`.
  - 400 `SERVICES_REQUIRED` with no service.
  - 400 `SERVICE_NOT_FOUND` for an unknown or inactive service.
- **Sign:** body `{ waiverId, templateVersion, signature, agreed: true, language: "fr" | "en" }`.
  - 201 with the signed waiver and the text signed.
  - 200 with the first signed waiver when this version is already signed. This
    includes a simultaneous request such as a double-click: the unique index refuses
    the second row, and the repository returns the first one instead of an error.
  - 400 for missing or invalid fields (`agreed` must be true).
  - 404 `WAIVER_NOT_FOUND` for an unknown or retired waiver.
  - 409 `WAIVER_VERSION_OUTDATED` when the version is not the current one (the owner
    saved a new version since the page loaded).
- **My signed waivers:** newest first, each with its version and text.
- **Waivers to sign:** the waivers still to sign for upcoming appointments, soonest
  first, with `neededBy` (the start of the first appointment that needs it).
  - "Upcoming" means booked or paid, and not started yet.
  - A retired waiver is left out. A service deactivated since booking still counts,
    because its appointments stand.
- 404 `CLIENT_PROFILE_NOT_FOUND` on every client endpoint when the signed-in user has
  no client profile.

**Booking (`AppointmentBookingService`):** a client booking for themselves is refused
with 400 `WAIVERS_NOT_SIGNED` while a required waiver's current version is unsigned.
The owner booking for a client is not checked.

The rules are in `WaiverService` (`GetRequiredWaiversAsync`, `GetPendingWaiversAsync`,
`RecordSignedWaiverAsync`, `GetSignedWaiversAsync`). The data is in `WaiverRepository`.

## Frontend

- **Booking page (`/book`):** when a chosen service requires a waiver, a "Waivers to
  sign" step appears before the review (`WaiverSigningStep`).
  - Each waiver is a card: its text in a scrollable region reachable by keyboard,
    then the "I agree" box, "Your full name" and Sign.
  - A waiver already signed (current version) shows "Signed on …" and is not asked again.
  - Confirm is blocked until every waiver is signed. It shows "Sign every waiver above
    before confirming." and moves focus to the step.
  - When the owner books for a client, the step lists the waivers' titles and says the
    client will sign them from their profile.
- **Client profile:**
  - "Waivers to sign" (`WaiversToSign`) lists the pending waivers with "Needed for your
    appointment on …". The section is hidden when there is nothing to sign.
  - "My waivers" (`MyWaivers`) lists the signed waivers with version, date and name, and
    "Read the waiver" opens the exact text signed. It reloads after a waiver is signed
    on the page.
- **Shared card:** `WaiverCard` is used on both pages.
  - Missing information is flagged on the field, described for screen readers, and
    focus goes to the first problem.
  - An outdated version shows "This waiver was just updated…" and reloads the new one.
- **Translations:** FR/EN in `client.json` (`waivers.*`, `book.waivers.*`,
  `book.errors.WAIVERS_NOT_SIGNED`). Dates are written in the client's language,
  in salon time.

## Acceptance criteria

| Criterion | Where |
|---|---|
| Clients can view the waivers required for their selected services | `GET /waivers/required`, booking step |
| Clients can sign the required documents electronically | `POST /waivers/signed`, `WaiverCard` |
| Submission is blocked if required information is missing | Field checks in the card and the API; booking refused with `WAIVERS_NOT_SIGNED` |
| Completed documents are saved to the client's profile | `SignedWaivers` table, "My waivers" and "Waivers to sign" |
| Waivers are fully localized | FR/EN keys, tests in both languages, `waiverLocales.test` |
| Waivers follow accessibility standards | Labels, error descriptions, focus, live regions; axe checks in every component test |

## Tests

- **Backend unit:** `WaiverServiceSignedWaiverTests`, `WaiverControllerSignedWaiverTests`,
  `SignWaiverDTOTests`, and the waiver cases in `AppointmentBookingServiceTests`.
  `WaiverControllerTests` checks the `[controller]` route.
- **Backend integration:**
  - `SignedWaiverApiTests`:
    - sign then book, and the next booking needs no new signed waiver
    - a new version must be signed again
    - signing twice, or several times at once, keeps one signed waiver
    - validation errors, and 401/403
    - an owner booking for a client, then the client signing from the profile
  - `SignedWaiverRepositoryTests`:
    - the unique index and the trigger refuse changes and deletes
    - a duplicate insert returns null
    - a version that does not exist cannot be signed
- **Frontend:**
  - components: `WaiverSigningStep.test`, `WaiversToSign.test`, `MyWaivers.test`,
    `BookAppointmentWaivers.test`
  - form and API: `waiverSignatureForm.test`, `clientWaiversApi.test`
  - other: `waiverLocales.test`, and the profile cases in `ClientProfile.test`
- **E2E:** `tests/e2e/waivers/client-waivers.spec.ts`:
  - the client signs before confirming
  - a waiver already signed is not asked again
  - the signed waiver is on the profile in both languages
  - the API refuses anonymous calls
