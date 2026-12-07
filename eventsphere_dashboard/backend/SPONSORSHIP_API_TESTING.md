# Sponsorship API Testing

Executed against the EventSphere SQLite database using the running backend at `http://localhost:3000/api`. Test event and sponsorship records were created for these checks and deleted afterward; no fixture records remain.

## Endpoint checks

| Method and endpoint | Scenario | Actual result | Status | Result |
|---|---|---|---:|---|
| `GET /health` | Confirm server and database startup | Returned health response | 200 | Pass |
| `POST /events` | Create isolated test event | Event created for sponsorship checks | 201 | Pass |
| `POST /sponsorships` | Register a `Pledged` Gold sponsorship for an existing event | Returned saved record and event summary | 201 | Pass |
| `POST /sponsorships` | Register a `Paid` Silver sponsorship for the same event | Returned saved record and updated summary | 201 | Pass |
| `GET /sponsorships` | Retrieve all sponsorships and totals | Returned records, global revenue summary, and event-wise summaries | 200 | Pass |
| `GET /sponsorships/:id` | Retrieve a specific sponsorship | Returned the saved sponsor record and event summary | 200 | Pass |
| `GET /sponsorships/event/:eventId` | Retrieve event sponsorships and totals | Returned both fixture records and event summary | 200 | Pass |
| `PUT /sponsorships/:id` | Change amount/category and status from `Pledged` to `Paid` | Returned updated record; received revenue recalculated | 200 | Pass |
| `PUT /sponsorships/:id` | Omit payment status from a subsequent update | Existing `Paid` status was retained | 200 | Pass |
| `DELETE /sponsorships/:id` | Delete one fixture sponsorship | Returned deleted result and recalculated totals | 200 | Pass |

## Validation checks

| Scenario | Actual result | Status | Result |
|---|---|---:|---|
| Non-existent event ID | Event not found error | 404 | Pass |
| Zero sponsorship amount | Validation error | 400 | Pass |
| Missing required fields | Validation error | 400 | Pass |
| Invalid email format | Validation error | 400 | Pass |
| Phone with fewer than 7 digits | Validation error | 400 | Pass |
| Unsupported category (`Diamond`) | Validation error | 400 | Pass |
| Unsupported payment status (`Pending`) | Validation error | 400 | Pass |
| Non-numeric sponsorship ID | Validation error | 400 | Pass |

## Revenue and persistence checks

- With fixture amounts of 1,000 Pledged and 500 Paid, the event summary returned total sponsorship amount `1500`, pledged amount `1000`, and received revenue `500`.
- After changing the first fixture to amount `1250` and status `Paid`, the summary returned total amount `1750`, pledged amount `0`, and received revenue `1750`.
- After deleting the second fixture, the event summary returned total amount and received revenue `1250`.
- Restarted the backend and confirmed the remaining fixture still returned with `Paid` status and the same `1250` event totals.
- Deleted the remaining test sponsor and event after the restart check.

All test rows above were executed against the SQLite-backed API. No UI or Postman client test was part of this backend API check.
