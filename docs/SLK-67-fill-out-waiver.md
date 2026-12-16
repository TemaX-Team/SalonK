# SLK-67 – CLT: Fill out waiver

As a client, I want to complete waivers electronically so that I can avoid
filling out paperwork at the salon. Builds on OWN-SLK-74 (the owner writes
waivers and chooses which services require them) and SLK-27 (book appointment).

## Decisions

- **A signature is per client and per waiver version, not per appointment.** It is
  saved to the client's profile and reused for every later booking. It never
  expires: the client signs again only when the owner saves a new version of that
  waiver.
- **Signing is a typed full name plus an "I agree" box.** The name is required,
  trimmed, at most 150 characters, and is not compared to the profile name. The
  record also keeps the exact version read, the language it was read in (`fr`/`en`)
  and the server's time.
- **Only the client signs.** When the owner books for a client by phone, booking is
  not blocked: the client sees the waivers under "Waivers to sign" on their profile
  and signs them there.
- **Signatures cannot be changed or deleted**, like waiver versions.
- **Not in this ticket:** a view for the owner or artist of who signed what. That
  comes later.

## Backend

**Table `WaiverSignatures`** (migration `AddWaiverSignatures`): `ClientId`,
`WaiverVersionId`, `SignedName` (max 150), `Language` (`fr`/`en`, check constraint),
`SignedAt`.

- Unique index on (`ClientId`, `WaiverVersionId`): one signature per client and version.
- Trigger `TR_WaiverSignatures_Immutable` refuses every update and delete.
- Foreign keys to the client and the version use `Restrict`, so a signed version can
  never be deleted.

**Client endpoints (`ClientWaiversController`)**, Client only (Owner and Artist get 403),
for the signed-in client:

| Endpoint Name | Method | Endpoint |
|---|---|---|
| Required waivers | GET | /api/v1/clients/me/waivers/required?serviceIds=1&serviceIds=4 |
| Sign a waiver | POST | /api/v1/clients/me/waivers/signatures |
| My signed waivers | GET | /api/v1/clients/me/waivers/signatures |
| Waivers to sign | GET | /api/v1/clients/me/waivers/pending |

- **Required waivers:** the active waivers these services require, each once, with
  the current version in both languages, `signed` and `signedAt`.
  - 400 `SERVICES_REQUIRED` with no service.
  - 400 `SERVICE_NOT_FOUND` for an unknown or inactive service.
- **Sign:** body `{ waiverId, waiverVersionId, signedName, agreed: true, language: "fr" | "en" }`.
  - 201 with the signature and the text signed.
  - 200 with the first signature when this version is already signed. This includes
    a simultaneous request such as a double-click: the unique index refuses the second
    row, and the repository returns the first signature instead of an error.
  - 400 for missing or invalid fields (`agreed` must be true).
  - 404 `WAIVER_NOT_FOUND` for an unknown or retired waiver.
  - 409 `WAIVER_VERSION_OUTDATED` when the owner saved a new version since the page loaded.
- **My signed waivers:** newest first, each with its version and text.
- **Waivers to sign:** the waivers still to sign for upcoming appointments, soonest
  first, with `neededBy` (the start of the first appointment that needs it).
  - "Upcoming" means booked or paid, and not started yet.
  - A retired waiver is left out. A service deactivated since booking still counts,
    because its appointments stand.
- 404 `CLIENT_PROFILE_NOT_FOUND` on every endpoint when the signed-in user has no
  client profile.

**Booking (`AppointmentBookingService`):** a client booking for themselves is refused
with 400 `WAIVERS_NOT_SIGNED` while a required waiver's current version is unsigned.
The owner booking for a client is not checked.

The logic is in `Services/ClientManagement/Waiver/WaiverSignatureService`. Data access
is in `WaiverSignatureRepository`.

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
| Clients can view the waivers required for their selected services | `GET .../required`, booking step |
| Clients can sign the required documents electronically | `POST .../signatures`, `WaiverCard` |
| Submission is blocked if required information is missing | Field checks in the card and the API; booking refused with `WAIVERS_NOT_SIGNED` |
| Completed documents are saved to the client's profile | `WaiverSignatures` table, "My waivers" and "Waivers to sign" |
| Waivers are fully localized | FR/EN keys, tests in both languages, `waiverLocales.test` |
| Waivers follow accessibility standards | Labels, error descriptions, focus, live regions; axe checks in every component test |

## Tests

- **Backend unit:** `WaiverSignatureServiceTests`, `ClientWaiversControllerTests`,
  `SignWaiverDTOTests`, and the waiver cases in `AppointmentBookingServiceTests`.
- **Backend integration:**
  - `ClientWaiversApiTests`:
    - sign then book, and the next booking needs no new signature
    - a new version must be signed again
    - signing twice, or several times at once, keeps one signature
    - validation errors, and 401/403
    - an owner booking for a client, then the client signing from the profile
  - `WaiverSignatureRepositoryTests`:
    - the unique index and the trigger refuse changes and deletes
    - a duplicate insert returns null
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
