# EventSphere REST API Reference

This reference reflects the Express routes mounted in `backend/src/app.js` and their validators/controllers. Base URL examples use `http://127.0.0.1:3000`. In Docker/deployment, browser clients call the same-origin `/api` path through Nginx.

## General request and response rules

- **Authentication:** none is implemented. Every route listed here is unauthenticated. Do not expose this API to a public/shared network until authentication and authorization are added.
- Read requests need no special headers. JSON write requests require `Content-Type: application/json`; send `Accept: application/json` to request JSON responses.
- Typical success responses use `{ "data": ... }`. Some endpoints add `meta`, summary fields, or notification details; see the endpoint entries below.
- Validation errors return `400` with `{ "error": { "code": "VALIDATION_ERROR", "message": "Request validation failed.", "details": [{ "type": "field", "path": "...", "message": "..." }] } }`.
- Other errors use `{ "error": { "code": "...", "message": "..." } }`. Common statuses: `400` malformed JSON, invalid input or SQLite constraint; `404` missing record; `409` duplicate/state/booking conflict; `415` non-JSON write body; `500` unexpected server error; `503` database unavailable. `404` unknown route uses the not-found middleware.
- IDs are positive integer path/body values unless described otherwise. Dates are real calendar dates in `YYYY-MM-DD`; times use 24-hour `HH:mm`.
- Examples use invented organizer/event data and do not include personal data or secrets.

## Health check

| Method and route | Purpose and request | Sample request | Successful response | Possible errors |
| --- | --- | --- | --- | --- |
| `GET /api/health` | Checks API and SQLite connectivity. No parameters/body. | `curl -i http://127.0.0.1:3000/api/health` | `200 {"status":"ok","service":"eventsphere-api","database":"connected","timestamp":"2026-12-01T12:00:00.000Z"}` | `503 DATABASE_UNAVAILABLE` |

## Authentication

No login, token, session, role, or authorization endpoint/middleware is implemented. Do not send credentials expecting them to be validated.

## Event management

Event create/update require the full event object. `status` is optional on create/update and defaults/persists as `Planned`; accepted values: `Planned`, `Active`, `Completed`, `Cancelled`. A write requires JSON content type.

Request body example:

```json
{"event_name":"Example Technology Forum","event_type":"Conference","event_date":"2027-04-18","start_time":"09:00","end_time":"16:30","venue":"Main Hall","expected_attendees":240,"status":"Planned"}
```

| Method and route | Purpose / inputs / sample | Success response | Possible errors |
| --- | --- | --- | --- |
| `GET /api/events` | List events. `curl http://127.0.0.1:3000/api/events` | `200 {"data":[Event...]}` | `500` |
| `POST /api/events` | Create; body fields above. `curl -X POST .../api/events -H 'Content-Type: application/json' -d '{...}'` | `201 {"data":Event}` | `400 VALIDATION_ERROR`, `400 DATABASE_CONSTRAINT_VIOLATION`, `415` |
| `GET /api/events/{id}` | Get one event. Example `GET /api/events/12` | `200 {"data":Event}` | `400`, `404 EVENT_NOT_FOUND` |
| `PUT /api/events/{id}` | Replace validated event fields (same full body as create). Example `PUT /api/events/12` with event body above | `200 {"data":Event}` | `400`, `404 EVENT_NOT_FOUND`, `415` |
| `POST /api/events/{id}/cancel` | Mark event cancelled and cancel active resource assignments. No body. Example `POST /api/events/12/cancel` | `200 {"data":Event,"message":"Event cancelled; registration and financial history were retained."}` | `400`, `404 EVENT_NOT_FOUND` |
| `DELETE /api/events/{id}` | Delete event. Example `DELETE /api/events/12` | `200 {"data":{"id":12,"deleted":true}}` | `400`, `404 EVENT_NOT_FOUND`, `400 DATABASE_CONSTRAINT_VIOLATION` when restricted by history |

`Event` includes `id`, `event_name`, `event_type`, `event_date`, `start_time`, `end_time`, `venue`, `expected_attendees`, `status`, `created_at`, and `updated_at`.

## Attendee management

Create/update require `full_name`, `email`, `phone`, positive integer `event_id`, `category`, and `registration_date`; `notes` is optional. `status` cannot be supplied; cancel with `DELETE`. Categories: `General`, `VIP`, `Guest`, `Speaker`, `Sponsor`, `Volunteer`. Email must be valid; phone must contain 7–15 digits.

```json
{"full_name":"Sample Attendee","email":"attendee@example.test","phone":"+1 555 010 2200","event_id":12,"category":"General","registration_date":"2027-03-01","notes":"Accessibility request if needed"}
```

| Method and route | Purpose / inputs / sample | Success response | Possible errors |
| --- | --- | --- | --- |
| `GET /api/attendees` | List all attendees. Optional `limit` 1–500 and `offset` ≥0; when either is supplied, default limit=100, offset=0. `GET /api/attendees?limit=50&offset=0` | `200 {"data":[Attendee...],"meta":{"limit":50,"offset":0,"total":0}}`; without pagination, only `data` is returned | `400 VALIDATION_ERROR` |
| `POST /api/attendees` | Register attendee using body above. | `201 {"data":Attendee,"notification":{"delivery_status":"...","delivery_mode":"...","error_message":null}}`; registration ID is generated by API | `400`, `404` event missing, `409 DUPLICATE_REGISTRATION`, `415` |
| `GET /api/attendees/{id}` | Read attendee, e.g. `GET /api/attendees/7` | `200 {"data":Attendee}` | `400`, `404 ATTENDEE_NOT_FOUND` |
| `PUT /api/attendees/{id}` | Replace attendee details with registration body fields; cannot set status. | `200 {"data":Attendee}` | `400`, `404`, `409 DUPLICATE_REGISTRATION`, `415` |
| `DELETE /api/attendees/{id}` | Cancel a registration, e.g. `DELETE /api/attendees/7` | `200 {"data":Attendee}` with `status:"Cancelled"` | `400`, `404`, `409 ATTENDEE_ALREADY_CANCELLED` |

Attendee responses include `id`, generated `registration_id`, name/contact, notes, event/category/date/status, and timestamps. Create may trigger a notification; its delivery state is included in the response.

## Venue management and availability

Availability list endpoints accept optional `from` and `to` date filters (`YYYY-MM-DD`, with `from <= to`). The response calculates booking conflicts, capacity breaches, and utilization from event records. The two GET routes are aliases.

| Method and route | Purpose / inputs / sample | Success response | Possible errors |
| --- | --- | --- | --- |
| `GET /api/venues` | List venue availability/utilization; e.g. `GET /api/venues?from=2027-04-01&to=2027-04-30` | `200 {"data":[VenueWithBookings...],"meta":{"from":"...","to":"...","utilizationBasis":"...","unregisteredEventVenueCount":0,"invalidBookingCount":0}}` | `400 VALIDATION_ERROR` |
| `GET /api/venues/utilization` | Same calculation/response as `GET /api/venues`. | Same as above | `400` |
| `POST /api/venues` | Create `{ "venue_name":"Main Hall", "location":"North Campus", "capacity":500, "availability_status":"Available" }`; location/status optional, status defaults `Available`. | `201 {"data":{"id":1,"venue_name":"Main Hall","location":"North Campus","capacity":500,"availability_status":"Available"}}` | `400`, `409 VENUE_EXISTS`, `415` |
| `PUT /api/venues/{id}` | Replace name/location/capacity/status; all except location required. Example body: `{"venue_name":"Main Hall","location":"North Campus","capacity":500,"availability_status":"Available"}` | `200 {"data":Venue}` | `400`, `404 VENUE_NOT_FOUND`, `409 VENUE_EXISTS` or `VENUE_CAPACITY_EXCEEDED`, `415` |
| `PATCH /api/venues/{id}/availability` | Change only availability; body `{ "availability_status":"Unavailable" }`. | `200 {"data":VenueAvailability}` | `400`, `404`, `415` |
| `DELETE /api/venues/{id}` | Delete unreferenced venue. | `200 {"data":{"id":1,"deleted":true}}` | `400`, `404`, `409 VENUE_HAS_EVENTS` |

Venue utilization is the union of booked minutes divided by calendar minutes in the date range, so overlapping bookings are counted once. `available`, `overbooked`, `conflicts`, and `capacityBreaches` are part of each venue result.

## Resource management and scheduling assignments

Resource and assignment availability lists use the same optional `from`/`to` filters described above.

| Method and route | Purpose / inputs / sample | Success response | Possible errors |
| --- | --- | --- | --- |
| `GET /api/resources` | List resource inventory/utilization. Example `GET /api/resources?from=2027-04-01&to=2027-04-30` | `200 {"data":[ResourceWithAssignments...],"meta":{"from":"...","to":"...","totalResources":0,"assignedResources":0,"unusedResources":0,"overbookedResources":0,"invalidAssignmentCount":0,"utilizationBasis":"..."}}` | `400` |
| `GET /api/resources/utilization` | Same calculation/response as `GET /api/resources`. | Same as above | `400` |
| `POST /api/resources` | Create `{ "resource_name":"Wireless Microphone", "category":"Audio-Visual", "total_quantity":8, "availability_status":"Available" }`; status optional, defaults `Available`. | `201 {"data":Resource}` | `400`, `409 RESOURCE_EXISTS`, `415` |
| `PUT /api/resources/{id}` | Replace name/category/quantity/status. Example body same as create with status required. | `200 {"data":Resource}` | `400`, `404 RESOURCE_NOT_FOUND`, `409 RESOURCE_EXISTS` or `RESOURCE_QUANTITY_TOO_LOW`, `415` |
| `PATCH /api/resources/{id}/availability` | Set `{ "availability_status":"Unavailable" }`. | `200 {"data":ResourceAvailability}` | `400`, `404`, `415` |
| `DELETE /api/resources/{id}` | Delete only when no assignment history exists. | `200 {"data":{"id":1,"deleted":true}}` | `400`, `404`, `409 RESOURCE_HAS_ASSIGNMENT_HISTORY` |
| `GET /api/resources/assignments` | List assignments; optional `from`/`to`. `GET /api/resources/assignments?from=2027-04-01` | `200 {"data":[Assignment...],"meta":{"from":"2027-04-01","to":null,"total":0}}` | `400` |
| `POST /api/resources/assignments` | Assign `{ "event_id":12, "resource_id":3, "quantity":2 }`; rechecks event/resource status, schedule, availability and overlap. | `201 {"data":{"assignmentId":1,"event":EventSummary,"resource":ResourceSummary,"quantity":2,"status":"Assigned"}}` | `400`, `404 EVENT_NOT_FOUND`/`RESOURCE_NOT_FOUND`, `409 EVENT_NOT_ACTIVE`, `EVENT_SCHEDULE_INVALID`, `RESOURCE_UNAVAILABLE`, `RESOURCE_OVERBOOKED`, `415` |
| `PUT /api/resources/assignments/{id}` | Replace assignment with `{ "event_id":12, "resource_id":3, "quantity":2 }`; availability is rechecked. | `200 {"data":{"assignmentId":1,"eventId":12,"resourceId":3,"quantity":2,"status":"Assigned"}}` | `400`, `404 ASSIGNMENT_NOT_FOUND`/event/resource, `409` unavailable/inactive/overbooked, `415` |
| `PUT /api/resources/assignments/{id}/cancel` | Cancel/release assignment; JSON body required and may be `{}`. | `200 {"data":{"assignmentId":1,"status":"Cancelled"}}` | `400`, `404 ASSIGNMENT_NOT_FOUND`, `415` |

Resource utilization uses peak simultaneous assigned quantity divided by total inventory. Assignment lists include event name/date/times and venue. `conflicts` identifies intervals where concurrent assigned quantity exceeds inventory.

## Recommendation, schedule confirmation, and forecasting

These routes are mounted under `/api/optimization`. Forecasts and recommendations are advisory; assignments are only saved by the explicit confirmation route.

| Method and route | Purpose / inputs / sample | Success response | Possible errors |
| --- | --- | --- | --- |
| `POST /api/optimization/recommendations` | Recommend venues/resources for existing event. Body: `{"event_id":12,"date":"2027-04-18","start_time":"09:00","end_time":"16:30","expected_attendees":240,"requirements":[{"resource_id":3,"quantity":2}]}`. Requirements optional, max 100 unique resource IDs. | `200 {"data":{"event":EventSummary,"schedule":{...},"requirementsProvided":true,"venueRecommendations":[...],"resourceRecommendations":[...]},"meta":{"venueCount":1,"resourceCount":2,"message":null}}` | `400` invalid schedule/requirements, `404 EVENT_NOT_FOUND`/`RESOURCE_NOT_FOUND`, `409 EVENT_NOT_ACTIVE`, `415` |
| `POST /api/optimization/forecast` | Forecast attendee demand and venue/equipment requirements for an upcoming event. Required `event_id`; optional proposed `date`, paired `start_time`+`end_time`, `attendee_forecast_override` (0–1,000,000), `requirements` array (unique resource IDs, positive quantities). Example: `{"event_id":12,"attendee_forecast_override":260,"date":"2027-04-18","start_time":"09:00","end_time":"16:30","requirements":[{"resource_id":3,"quantity":2}]}` | `200 {"data":{"event":...,"schedule":...,"attendance_forecast":...,"venue_capacity_requirement":...,"resource_requirement_forecast":...,"assignment_requires_organizer_confirmation":true},"meta":{"generated_at":"...","as_of_date":"..."}}` | `400`, `404 EVENT_NOT_FOUND`/resource, `409 EVENT_NOT_UPCOMING`/schedule not upcoming, `422 ATTENDANCE_ESTIMATE_UNAVAILABLE`, `415` |
| `PUT /api/optimization/{eventId}/confirm` | Save event venue/time/expected attendance and replace active resource assignments. Required body fields: `date`, `start_time`, `end_time`, `expected_attendees` (0–1,000,000), `venue_id`; optional `resources:[{"resource_id":3,"quantity":2}]`. Example: `{"date":"2027-04-18","start_time":"09:00","end_time":"16:30","expected_attendees":240,"venue_id":1,"resources":[{"resource_id":3,"quantity":2}]}` | `200 {"data":{"event":EventSummary,"venue":Venue,"assignments":[...]}}` | `400` invalid/duplicate resource, `404` event/venue/resource missing, `409` inactive event, venue unavailable/capacity/conflict, resource unavailable/overbooked, `415` |
| `POST /api/optimization/{eventId}/cancel` | Unassign resources and set venue to `Unassigned`; no request body. | `200 {"data":{"event":EventSummary,"releasedAssignments":1}}` | `400`, `404 EVENT_NOT_FOUND`, `409 EVENT_NOT_ACTIVE` |

Attendance-only forecasting is also available at `GET /api/analytics/attendance-forecast/{eventId}`. It returns `data.event` and `data.forecast`; requires an upcoming/planned/active event. The estimate uses historical active registrations for similar event categories when at least three qualifying historical events exist, otherwise a positive expected-attendee baseline. The response lists method, confidence, historical counts, and limitations. It cannot use actual check-in attendance because no backend check-in history is implemented.

## Budget and expense management

Budget create body: `{"event_id":12,"total_budget":25000,"currency":"INR"}` (`currency` optional, default `INR`). Update body requires `total_budget`, optional currency. Amount must be finite and positive; currency is three uppercase letters.

| Method and route | Purpose / inputs / sample | Success response | Possible errors |
| --- | --- | --- | --- |
| `GET /api/budgets` | List budgets. | `200 {"data":[Budget...]}` | `500` |
| `POST /api/budgets` | Create one budget per event. | `201 {"data":Budget}` | `400`, `409 BUDGET_ALREADY_ASSIGNED`, `415` |
| `GET /api/budgets/{id}` | Read budget by budget ID. | `200 {"data":Budget}` | `400`, `404 BUDGET_NOT_FOUND` |
| `GET /api/budgets/event/{eventId}` | Read budget by event ID. | `200 {"data":Budget}` | `400`, `404 BUDGET_NOT_FOUND` |
| `PUT /api/budgets/{id}` | Replace amount/currency. | `200 {"data":Budget}` | `400`, `404`, `415` |
| `DELETE /api/budgets/{id}` | Delete budget. | `200 {"data":{"id":1,"deleted":true}}` | `400`, `404`, `400 DATABASE_CONSTRAINT_VIOLATION` |

Expense create/update body:

```json
{"event_id":12,"expense_title":"Venue deposit","description":"Deposit for the event space","category":"Venue","amount":5000,"expense_date":"2027-03-12"}
```

Allowed expense categories: `Venue`, `Catering`, `Staffing`, `Marketing`, `Logistics`, `Equipment`. Approval state is managed through approve/reject actions.

| Method and route | Purpose / inputs / sample | Success response | Possible errors |
| --- | --- | --- | --- |
| `GET /api/expenses` | List expenses plus budget and approval summaries. | `200 {"data":[Expense...],"budget_summaries":[...],"approval_summary":...}` | `500` |
| `GET /api/expenses/pending-approval` | List pending expenses and approval summary. | `200 {"data":[Expense...],"approval_summary":...}` | `500` |
| `GET /api/expenses/approval-summary` | Aggregate approval counts/amounts by currency. | `200 {"data":{"pending":...,"approved":...,"rejected":...,"total":...}}` | `500` |
| `POST /api/expenses` | Create expense with body above. | `201 {"data":Expense,"budget_summary":...}` | `400`, `404 EVENT_NOT_FOUND`, `415` |
| `GET /api/expenses/{id}` | Read expense and its event budget summary. | `200 {"data":Expense,"budget_summary":...}` | `400`, `404 EXPENSE_NOT_FOUND` |
| `GET /api/expenses/event/{eventId}` | List event expenses and budget summary. | `200 {"data":[Expense...],"budget_summary":...}` | `400`, `404 EVENT_NOT_FOUND` |
| `PUT /api/expenses/{id}` | Replace expense using create body fields. Resets approval to `Pending`. | `200 {"data":Expense,"budget_summary":...}` | `400`, `404 EXPENSE_NOT_FOUND`/event, `415` |
| `DELETE /api/expenses/{id}` | Delete expense. | `200 {"data":{"id":1,"deleted":true},"budget_summary":...}` | `400`, `404 EXPENSE_NOT_FOUND` |
| `PUT /api/expenses/{id}/approve` | Approve pending expense. Optional body `{ "approved_by":"Organizer", "approval_remarks":"Reviewed" }`. | `200 {"data":Expense,"notification":...,"approval_summary":...,"budget_summary":...}` | `400`, `404`, `409 EXPENSE_ALREADY_PROCESSED`, `415` |
| `PUT /api/expenses/{id}/reject` | Reject pending expense; same optional body as approve. | Same shape as approve | `400`, `404`, `409`, `415` |

## Sponsorship management

Create/update fields: `event_id`, `sponsor_name`, `contact_person`, `email`, `phone`, `sponsorship_category`, `sponsorship_amount`; optional `payment_status` (`Pledged` or `Paid`) and `description`. Categories: `Title`, `Platinum`, `Gold`, `Silver`, `Bronze`, `Supporting`. Example body:

```json
{"event_id":12,"sponsor_name":"Example Sponsor Ltd","contact_person":"Sample Contact","email":"sponsor@example.test","phone":"+1 555 010 2201","sponsorship_category":"Gold","sponsorship_amount":12000,"payment_status":"Pledged","description":"Example sponsorship"}
```

| Method and route | Purpose / inputs / sample | Success response | Possible errors |
| --- | --- | --- | --- |
| `GET /api/sponsorships` | List sponsorships with revenue and per-event summaries. | `200 {"data":[Sponsorship...],"revenue_summary":...,"event_summaries":[...]}` | `500` |
| `POST /api/sponsorships` | Create sponsorship with example body. | `201 {"data":Sponsorship,"event_summary":...}` | `400`, `404 EVENT_NOT_FOUND`, `415` |
| `GET /api/sponsorships/{id}` | Read sponsorship and event summary. | `200 {"data":Sponsorship,"event_summary":...}` | `400`, `404 SPONSORSHIP_NOT_FOUND` |
| `GET /api/sponsorships/event/{eventId}` | List sponsorships for an event and summary. | `200 {"data":[...],"event_summary":...}` | `400`, `404 EVENT_NOT_FOUND` |
| `PUT /api/sponsorships/{id}` | Replace sponsor and event fields with example body. | `200 {"data":Sponsorship,"event_summary":...}` | `400`, `404` sponsorship/event, `415` |
| `DELETE /api/sponsorships/{id}` | Delete sponsorship. | `200 {"data":{"id":1,"deleted":true},"event_summary":...}` | `400`, `404 SPONSORSHIP_NOT_FOUND` |

## Approval workflow

Approval operations are the two expense endpoints `PUT /api/expenses/{id}/approve` and `PUT /api/expenses/{id}/reject` documented above. They accept optional `approved_by` (max 120 chars) and `approval_remarks` (max 1000 chars). There is no separate approval entity/API, login, or role check. Only pending expenses can be decided; a repeat decision returns `409 EXPENSE_ALREADY_PROCESSED`.

## Notifications

Notifications are generated by attendee registration, expense decisions, and the reminder scheduler. The REST API is read-only; it has no send, retry, or delivery-update endpoint.

| Method and route | Purpose / inputs / sample | Success response | Possible errors |
| --- | --- | --- | --- |
| `GET /api/notifications` | List delivery records. `GET /api/notifications` | `200 {"data":[Notification...]}` | `500` |
| `GET /api/notifications/{id}` | Read one notification. | `200 {"data":Notification}` | `400`, `404 NOTIFICATION_NOT_FOUND` |

## Analytics and reporting

| Method and route | Purpose / inputs / sample | Success response | Possible errors |
| --- | --- | --- | --- |
| `GET /api/analytics/dashboard` | Dashboard cards/charts source; no query/body. | `200 {"data":{"summary":...,"event_statistics":...,"attendee_registration_statistics":[...],"budget_utilization":[...],"event_category_distribution":[...],"generated_at":"..."}}` | `503 DATABASE_UNAVAILABLE`, `500` |
| `GET /api/analytics/attendance-forecast/{eventId}` | Forecast an upcoming event from expected attendee baseline and comparable-category registration history. Example `GET /api/analytics/attendance-forecast/12` | `200 {"data":{"event":...,"forecast":{"estimated_attendees":240,"method":"expected_attendees_baseline_with_current_registration_floor","confidence":"insufficient_historical_data","factors":[...],"historical_data":...,"limitations":[...],"generated_at":"...","as_of_date":"..."}}}` | `400`, `404 EVENT_NOT_FOUND`, `409 EVENT_NOT_UPCOMING`, `503 DATABASE_UNAVAILABLE` |

There is no backend report-download endpoint. Report filtering and PDF/CSV generation happen in the browser. `/api/analytics/dashboard` and the resource utilization/recommendation endpoints provide backend data used by those screens.

## Vendor management

No vendor/vendor-assignment routes or database tables are implemented. Vendor data and assignment details are browser `localStorage` data. Vendor report exports are client-side; no vendor REST endpoint exists.

## Endpoint count and coverage

The mounted Express routers expose **58 method/path operations**: health (1), events (6), attendees (5), venues (6), resources/assignments (10), optimization/scheduling/requirement forecasting (4), budgets (6), expenses/approvals (10), sponsorships (6), notifications (2), and analytics/attendance forecasting (2). Authentication, vendor, ticket, check-in, and report-export APIs are unavailable.

## Testing with Postman or curl

1. Start the backend from `eventsphere_dashboard/backend` with `npm start` (Node.js 20+). It listens at `http://127.0.0.1:3000` by default.
2. Import [`openapi.yaml`](openapi.yaml) into Postman/Insomnia, or create a collection with base URL `http://127.0.0.1:3000`.
3. Send `GET {{baseUrl}}/api/health` first. Expect HTTP 200 and `database:"connected"`.
4. For writes, set `Content-Type: application/json` and use the sample bodies above. Create an event before creating dependent attendees/budgets/expenses/sponsorships/assignments.
5. Use a separate test database (`DB_PATH`) for mutating API checks. The backend has no authentication and mutating calls write to the configured SQLite file.
6. Exercise invalid IDs, dates, enums, JSON content types, duplicate registrations/budgets, and conflicting resource/venue bookings; compare status and error JSON against the common response rules.

The optional OpenAPI description documents all implemented routes and shared request/response components. It does not add Swagger UI or an API runtime dependency.
