# Attendee API Testing and Validation

Test date: 2026-11-17  
Backend: EventSphere Express API, started on `http://localhost:3001` for this run because the configured `localhost:3000` listener was already running and its owning process could not be inspected in this environment. The test server used the same configured SQLite file: `backend/data/eventsphere.sqlite`.  
Test method: direct HTTP requests to the running API (matching the included Postman collection requests), with SQLite queries to verify persisted data. The Postman collection was updated but was not run by the Postman application.

## Positive API cases

| Endpoint / method | Scenario and request details | Expected result | Actual result | HTTP | Status |
|---|---|---|---|---:|---|
| `POST /api/events` | Created a uniquely named temporary event fixture with valid required fields. | Event is created for attendee tests. | Created fixture event (ID 3). | 201 | PASS |
| `POST /api/attendees` | Valid name, unique email, phone, existing event ID, General category, registration date. | Attendee is created with generated registration ID and Active status. | Created attendee ID 1; generated ID `ATT-6b4cae8c-2798-4d04-93db-1509da567be0`, status Active. SQLite row confirmed. | 201 | PASS |
| `GET /api/attendees` | Listed attendees after registration. | Array includes the saved attendee and event information. | Response included the attendee and fixture event. | 200 | PASS |
| `GET /api/attendees/:id` | Requested the newly created attendee ID. | Returns the matching attendee. | Returned registration ID and attendee details matching SQLite. | 200 | PASS |
| `PUT /api/attendees/:id` | Changed full name, email, phone and category to VIP. | Updated details are returned and persisted. | Returned updated name, phone, email and VIP category; values remained in SQLite after restart. | 200 | PASS |
| `DELETE /api/attendees/:id` | Cancelled the updated registration. | Soft cancellation returns Cancelled and retains row. | API returned status Cancelled; SQLite row remained with status Cancelled. | 200 | PASS |
| `DELETE /api/attendees/:id` | Repeated cancellation. | Clear conflict response; record remains unchanged. | Returned `ATTENDEE_ALREADY_CANCELLED`. | 409 | PASS |
| Backend restart + `GET /api/attendees/:id` | Stopped and restarted the test backend on port 3001 against the same SQLite path. | Updated attendee and Cancelled status survive restart. | API returned the updated attendee as Cancelled; direct SQLite query confirmed the same row/status. | 200 | PASS |

## Negative API cases

| Endpoint / method | Scenario and request details | Expected result | Actual result | HTTP | Status |
|---|---|---|---|---:|---|
| `POST /api/attendees` | Omitted required fields. | Validation error identifies missing/invalid fields. | `VALIDATION_ERROR`, “Request validation failed,” with field details. | 400 | PASS |
| `POST /api/attendees` | Invalid email format. | Validation error. | `VALIDATION_ERROR`. | 400 | PASS |
| `POST /api/attendees` | Invalid phone characters / too few digits. | Validation error. | `VALIDATION_ERROR`. | 400 | PASS |
| `POST /api/attendees` | Event ID 0. | Invalid ID format rejected. | `VALIDATION_ERROR`. | 400 | PASS |
| `POST /api/attendees` | Positive but nonexistent event ID 99999999. | Event-not-found response. | `EVENT_NOT_FOUND`, “Event 99999999 was not found.” | 404 | PASS |
| `POST /api/attendees` | Reused attendee email for same event. | Duplicate registration rejected. | `DUPLICATE_REGISTRATION`, “This email is already registered for the selected event.” | 409 | PASS |
| `POST /api/attendees` | Invalid category `Unauthorized`. | Validation error. | `VALIDATION_ERROR`. | 400 | PASS |
| `POST /api/attendees` | Supplied invalid `status: Bogus`. | Client-controlled status rejected. | Initially, code inspection found status was ignored; validator was fixed. Re-run returned `VALIDATION_ERROR`. | 400 | PASS after fix |
| `POST /api/attendees` | Malformed JSON text. | Malformed JSON response. | `MALFORMED_JSON`, “Request body contains invalid JSON.” | 400 | PASS |
| `POST /api/attendees` | JSON array instead of an object. | Invalid payload response. | `VALIDATION_ERROR` with “Request body must be a JSON object.” | 400 | PASS |
| `GET /api/attendees/abc` | Invalid attendee ID format. | Validation error. | `VALIDATION_ERROR`, “Attendee ID must be a positive integer.” | 400 | PASS |
| `GET /api/attendees/99999999` | Valid integer format, nonexistent attendee. | Attendee-not-found response. | `ATTENDEE_NOT_FOUND`, “Attendee 99999999 was not found.” | 404 | PASS |

## Frontend integration checks

The source was inspected and contains API-backed event options, attendee listing, registration, detail retrieval, update and cancellation requests; API/network errors are surfaced in the existing form/table messages. New attendee records are submitted to the API rather than stored as attendee records in localStorage.

| Workflow | Expected result | Actual result | Status |
|---|---|---|---|
| Attendee table rendering, registration, search/filter, edit/update, cancellation and status display in browser | Existing Attendees UI displays backend records and refreshes after mutations. | Not run: no browser was available through the browser-control environment, so these UI workflows could not be exercised interactively. | NOT VERIFIED |
| API/network failure message and no localStorage fallback in browser | Clear error is shown; attendee list does not fall back to browser storage. | Source inspected, but not runtime verified in a browser for the same availability reason. | NOT VERIFIED |

## Issues and resolution

- **Client-supplied attendee status was silently ignored.** Added validation in `backend/src/routes/attendeeRoutes.js` to reject a `status` property with a 400 validation response. The invalid-status request was rerun and passed. Cancellation remains through the soft-cancel endpoint.
- **Interactive frontend verification remains outstanding.** The CUA environment returned no browser and no browser tab could be opened; the local app was not driven through form/table UI. Backend API and database behavior were executed independently.

## Test data cleanup

Before testing, the configured database contained zero events and zero attendees. After verifying restart persistence, only the temporary attendee row created by this run was removed directly by its generated registration ID, then only its associated temporary event was deleted through the Event API. The database returned to zero events and zero attendees. Browser localStorage was not accessed or cleared.

## Postman collection

Import `EventSphere_Event_Management.postman_collection.json` into Postman. The collection retains the Event Management requests and adds an **Attendee Management APIs** folder with registration, list, detail, update, soft-cancel, and cancelled-record verification requests. Set collection variable `attendeeEventId` to an existing EventSphere event ID before running that folder. The default `baseUrl` is `http://localhost:3000`, matching `backend/.env`.
