# EventSphere Milestone 2 Test Report

## Project and milestone overview

EventSphere is a static HTML/CSS/vanilla JavaScript event-management prototype. Milestone 2 extends the existing dashboard with attendee registration, digital tickets and QR codes, manual ticket verification, attendance check-in, registration cancellation, attendance statistics, vendor registration, and vendor-to-event assignment.

## Modules reviewed

- Attendee Registration: required-field, email, phone, event, and category validation; duplicate prevention by normalized email and event; unique registration IDs; attendee list and filters.
- Digital Tickets and QR Codes: ticket IDs are linked to registrations and QR content is the ticket ID.
- Ticket Verification: ticket/attendee linkage is checked and cancelled registrations are rejected.
- Attendance: manual ticket-ID check-in, duplicate check-in prevention, check-in records, and statistics.
- Registration Cancellation: retains attendee/ticket history and marks existing attendance as cancelled where applicable.
- Vendors: vendor form validation, saved vendor list, event assignment, duplicate assignment prevention, and assignment details.

## Checks executed

| Check | Expected result | Actual result | Status |
|---|---|---|---|
| `node --check script.js` | JavaScript parses without syntax errors | Node exited with code 0 and no syntax output | PASS |
| Static HTML ID/reference scan | No duplicate HTML IDs; every static `getElementById` target exists | No duplicate IDs and no missing static targets found | PASS |
| CSS brace balance | Opening and closing braces match | 310 opening and 310 closing braces | PASS |
| Navigation route presence | Attendee, ticket, attendance, vendor, and existing module routes are present | `attendees`, `tickets`, `ticket-verification`, `attendance`, and `vendors` routes were found along with Dashboard, Events, Venues, Resources, Scheduling, and Reports | PASS |
| Storage key separation | Event, attendee, ticket, attendance, vendor, and assignment records use separate keys | Separate keys are declared in `script.js`; the full list is in `README.txt` | PASS |

These are syntax and static structure checks; they do not demonstrate browser interaction behavior.

## Functional cases not executed

There is no project test runner or browser automation package in the project. No browser session/executable was available in this environment, so no interactive form submission, QR rendering, refresh persistence, or end-to-end workflow was run. The following remain **PENDING** browser verification:

| Case | Expected result | Actual result | Status |
|---|---|---|---|
| Submit attendee form with missing/invalid values | Inline errors appear; no registration or ticket is saved | Not executed | PENDING |
| Register a valid attendee | Unique registration ID and one unique ticket are saved; attendee and ticket display | Not executed | PENDING |
| Submit same normalized email for the same event twice | Second registration is rejected; same email may register for a different event | Not executed | PENDING |
| Refresh Digital Tickets | Existing ticket IDs remain unchanged and QR encodes each displayed ticket ID | Not executed | PENDING |
| Verify known, unknown, and cancelled ticket IDs | Valid ticket is accepted; unknown and cancelled tickets are rejected | Not executed | PENDING |
| Check in valid, unknown, cancelled, and already checked-in tickets | One attendance record is saved for a valid ticket; invalid/cancelled/duplicate attempts are rejected | Not executed | PENDING |
| Cancel an active registration | Confirmation is required; status persists; retained ticket is rejected; repeat cancellation reports already cancelled | Not executed | PENDING |
| Check attendance counts before and after registration, check-in, and cancellation | Total, active, checked-in, absent, cancelled, and percentage values update consistently | Not executed | PENDING |
| Register vendor and assign to event | Vendor and assignment persist; duplicate vendor/event pair is rejected; current contract status displays | Not executed | PENDING |
| Malformed localStorage scenarios | Affected operation reports an error without silently replacing malformed data | Not executed in browser | PENDING |
| Responsive UI/navigation | Sections, forms, and scrollable tables remain usable on desktop and mobile | Not executed | PENDING |

## Manual browser verification

Follow the ordered workflow in [MILESTONE_2_DEMO_GUIDE.md](MILESTONE_2_DEMO_GUIDE.md). Use fictional data only. Existing localStorage is not cleared by this review; account for current records when checking totals and use a fresh run suffix in demo email addresses.

## Known limitations and future improvements

- localStorage is browser-side storage, not a database or server-side persistence. Data is limited to the browser profile/origin and has no server backup or multi-user synchronization.
- QR generation uses the existing qrcodejs CDN script and may be unavailable offline.
- Ticket verification and check-in accept manually entered or pasted IDs. Camera-based QR scanning is not implemented.
- Browser behavior and the full end-to-end sequence still require manual verification in Live Server.
- A future backend could add shared persistence, server-side integrity constraints, authentication, backups, and automated browser tests.
