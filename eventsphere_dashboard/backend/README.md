# EventSphere Backend

This is the separate Node.js and Express REST API for EventSphere Milestone 3. The budget and expense APIs in this step are backend-only; the existing frontend and Milestone 1 and 2 modules were not changed.

## Requirements

- Node.js 20 or newer
- npm

## Install and run

From this directory (`eventsphere_dashboard/backend`):

```sh
npm install
npm run dev
```

For a normal start without the development file watcher:

```sh
npm start
```

Run the isolated API integration and performance suites with `npm test` and `npm run perf`. The performance runner backs up the configured project database to a temporary directory, seeds synthetic load records only into that copy, reports latency/throughput/error metrics, and removes the temporary database when complete. It uses Node's built-in fetch and does not require an external load-test package.

The server creates the SQLite database and initial schema before it begins listening. The default database is `data/eventsphere.sqlite` under this backend folder. Startup logs the connection result and exits with an error if initialization fails.

Verify the API and live database connection with:

```sh
curl http://localhost:3000/api/health
```

A successful response includes `"database":"connected"`.

## Configuration

Copy `.env.example` to `.env` if needed, then configure:

- `PORT`: local HTTP port (default `3000`)
- `CORS_ORIGINS`: comma-separated frontend origins permitted by CORS (defaults cover common Live Server addresses)
- `DB_PATH`: SQLite file location; relative paths resolve from the backend folder, and absolute paths are accepted

`.env` is ignored by Git. Do not put credentials or secrets in source files. SQLite requires no database server, URL, or credentials. The database directory is created automatically. No event records are seeded.

## Structure

```text
src/
  app.js                  Express app and middleware registration
  server.js               Database initialization and HTTP server startup
  config/env.js           Environment parsing and validation
  config/database.js      SQLite connection, schema initialization, connection check
  controllers/healthController.js
  controllers/eventController.js
  controllers/attendeeController.js
  controllers/budgetController.js
  controllers/expenseController.js
  middleware/
    errorHandler.js       Centralized error response handling
    notFound.js           JSON 404 responses for unknown API routes
    requireJson.js        JSON Content-Type enforcement for write requests
    validateRequest.js    Shared express-validator result handling
  models/attendeeModel.js Parameterized attendee queries and writes
  models/budgetModel.js   Parameterized budget queries and writes
  models/expenseModel.js  Parameterized expense queries and derived summaries
  routes/healthRoutes.js  Health endpoint with database status
  routes/eventRoutes.js  Event CRUD endpoints
  routes/attendeeRoutes.js Attendee registration and management endpoints
  routes/budgetRoutes.js Event budget endpoints
  routes/expenseRoutes.js Expense tracking endpoints
  utils/asyncHandler.js   Async controller error forwarding helper
```

The `events` table contains `id`, `event_name`, `event_type`, `event_date`, `start_time`, `end_time`, `venue`, `expected_attendees`, `created_at`, and `updated_at`. The `attendees` table contains registration details, a unique registration ID, event foreign key, category, registration date, optional notes, status, and timestamps. A unique case-insensitive email/event index prevents duplicate registrations. The `budgets` table contains `id`, `event_id`, `total_budget`, `currency`, `created_at`, and `updated_at`. `budgets.event_id` is a unique foreign key to `events.id`, so each event has at most one budget; budget rows restrict deletion of referenced events. Budget amounts must be positive, and currency uses a three-letter uppercase code with `INR` as its default. The `expenses` table contains expense details, an event foreign key, and an optional budget foreign key. Expense rows are retained if the related budget is deleted (`budget_id` becomes `NULL`), while event deletion is restricted until its expenses are removed. Expense categories are constrained to Venue, Catering, Staffing, Marketing, Logistics, or Equipment. Event/date and budget indexes support expense lookup. These APIs use the configured SQLite database and do not seed records. Request bodies use Express JSON parsing with a 1 MB limit. CORS is restricted to the configured origin list. Route input validation uses `express-validator` with the shared validation middleware.

## Event API

All successful responses use a `data` property. Errors use an `error` property with a code and message.

| Method | Endpoint | Result |
|---|---|---|
| `POST` | `/api/events` | Creates an event (`201`) |
| `GET` | `/api/events` | Lists all events (`200`) |
| `GET` | `/api/events/:id` | Returns one event (`200`, or `404` if absent) |
| `PUT` | `/api/events/:id` | Replaces event fields (`200`, or `404` if absent) |
| `DELETE` | `/api/events/:id` | Deletes an event (`200`, or `404` if absent) |

POST and PUT require all event fields. Example JSON:

```json
{
  "event_name": "Product Design Workshop",
  "event_type": "Workshop",
  "event_date": "2027-05-22",
  "start_time": "09:30",
  "end_time": "12:00",
  "venue": "Innovation Hall",
  "expected_attendees": 40
}
```

Dates must be real calendar dates in `YYYY-MM-DD` format. Times use 24-hour `HH:mm` and the end time must follow the start time. Attendee count must be a positive JSON integer. Invalid input and malformed JSON return `400`; invalid IDs return `400`; missing events return `404`.

## Attendee API

| Method | Endpoint | Result |
|---|---|---|
| `POST` | `/api/attendees` | Registers an attendee (`201`); duplicate email/event pairs return `409` |
| `GET` | `/api/attendees` | Lists attendees with event details and registration status (`200`) |
| `GET` | `/api/attendees/:id` | Returns one registration (`200`, or `404` if absent) |
| `PUT` | `/api/attendees/:id` | Updates registration details (`200`, `404` if absent, `409` for a duplicate) |
| `DELETE` | `/api/attendees/:id` | Sets status to `Cancelled` without deleting the row (`200`, `404` if absent, `409` if already cancelled) |

Attendee list retrieval remains backward-compatible without query parameters. For large datasets, `GET /api/attendees?limit=100&offset=0` returns one page plus `meta` (`limit`, `offset`, and total row count). `limit` must be from 1 to 500; when only `offset` is provided, the default page size is 100.

POST and PUT require `full_name`, `email`, `phone`, `event_id`, `category`, and `registration_date`; optional `notes` are also retained. `event_id` must refer to an existing event. Category must be `General`, `VIP`, `Guest`, `Speaker`, `Sponsor`, or `Volunteer`. Phone numbers follow the frontend's 7 to 15 digit rule. Registration IDs are generated in the existing `ATT-<UUID>` style. No tickets or QR codes are created by these APIs.

Example registration body (replace `event_id` with an existing database event ID):

```json
{
  "full_name": "Jordan Lee",
  "email": "jordan.lee@example.com",
  "phone": "+1 (555) 010-2040",
  "event_id": 1,
  "category": "General",
  "registration_date": "2026-11-17"
}
```

The registration response is `{ "data": { ...attendeeFields, "event_name": "...", "status": "Active" } }`. Cancellation returns the attendee with `status: "Cancelled"`; the record remains available in list and detail responses. Duplicate registrations return `409` with code `DUPLICATE_REGISTRATION`.

## Event Budget API

All successful responses use a `data` property. Errors use the centralized JSON error format.

| Method | Endpoint | Result |
|---|---|---|
| `POST` | `/api/budgets` | Assigns one budget to an existing event (`201`); missing events return `404`, duplicate assignments return `409` |
| `GET` | `/api/budgets` | Lists budgets with event details (`200`) |
| `GET` | `/api/budgets/:id` | Returns a budget (`200`, or `404` if absent) |
| `GET` | `/api/budgets/event/:eventId` | Returns the budget for an event (`200`, or `404` if no budget exists) |
| `PUT` | `/api/budgets/:id` | Updates the amount and optional currency (`200`, or `404` if absent) |
| `DELETE` | `/api/budgets/:id` | Deletes a budget record (`200`, or `404` if absent) |

POST requires a positive JSON number `total_budget` and a positive integer `event_id` that exists in the `events` table. `currency` is optional and defaults to `INR`; when supplied it must be a three-letter uppercase code. PUT requires a positive `total_budget`; `currency` is optional and retains its existing value if omitted. Invalid values return `400`, duplicate event assignments return `409`, and missing events or budget records return `404`.

Example assignment body (replace `event_id` with an existing event ID):

```json
{
  "event_id": 1,
  "total_budget": 250000.5,
  "currency": "INR"
}
```

The Postman collection includes an **Event Budget APIs** folder. Set its `budgetEventId` collection variable to an existing event before running it. See `BUDGET_API_TESTING.md` for the executed test results.

## Expense API

| Method | Endpoint | Result |
|---|---|---|
| `POST` | `/api/expenses` | Adds an expense (`201`, or `404` if the event is absent) |
| `GET` | `/api/expenses` | Lists expenses and per-event budget summaries (`200`) |
| `GET` | `/api/expenses/:id` | Returns one expense and its current event summary (`200`, or `404`) |
| `GET` | `/api/expenses/event/:eventId` | Lists an event's expenses and derived summary (`200`, or `404` if the event is absent) |
| `PUT` | `/api/expenses/:id` | Replaces expense details (`200`, or `404`) |
| `DELETE` | `/api/expenses/:id` | Deletes an expense and returns the recalculated summary (`200`, or `404`) |

POST and PUT require `event_id`, `expense_title`, `category`, positive numeric `amount`, and a real `expense_date` in `YYYY-MM-DD` format. `description` is optional. Categories are limited to `Venue`, `Catering`, `Staffing`, `Marketing`, `Logistics`, and `Equipment`. When an event has a budget, the expense is associated with that budget automatically; expenses without an assigned budget are still allowed.

Expense totals are calculated from SQLite rows on each request; calculated totals are not stored. Responses include `total_budget`, `total_expenses`, `remaining_budget`, `budget_utilization_percentage`, and `over_budget`. Amount totals and percentages are rounded to two decimals. For an event without an assigned budget, `total_budget`, `remaining_budget`, and utilization are `null`, `total_expenses` remains available, and `over_budget` is `false` because no limit is defined. Expenses are allowed to exceed the assigned budget, and negative remaining amounts and utilization above 100% are returned accurately.

Example expense body (replace `event_id` with an existing event ID):

```json
{
  "event_id": 1,
  "expense_title": "Catering service",
  "description": "Lunch for event attendees",
  "category": "Catering",
  "amount": 12500.5,
  "expense_date": "2026-11-17"
}
```

The Postman collection includes an **Expense Management APIs** folder. Set `expenseEventId` to an existing event before running it. See `EXPENSE_API_TESTING.md` for the executed test results.

## Sponsorship API

The backend initializes the `sponsorships` table in the same SQLite database as events, attendees, budgets, and expenses. It stores sponsor contact details, an event relationship, category, positive sponsorship amount, payment status, description, and timestamps. The `event_id` foreign key uses `ON DELETE RESTRICT`; existing event data is not rewritten.

| Method | Endpoint | Result |
|---|---|---|
| `POST` | `/api/sponsorships` | Registers a sponsorship (`201`, or `404` if the event is absent) |
| `GET` | `/api/sponsorships` | Lists sponsorships, overall revenue totals, and event-wise totals (`200`) |
| `GET` | `/api/sponsorships/:id` | Returns one sponsorship and its event totals (`200`, or `404`) |
| `GET` | `/api/sponsorships/event/:eventId` | Lists an event's sponsorships and totals (`200`, or `404` if the event is absent) |
| `PUT` | `/api/sponsorships/:id` | Updates sponsorship details (`200`, `400`, or `404`) |
| `DELETE` | `/api/sponsorships/:id` | Deletes a sponsorship and returns recalculated event totals (`200`, or `404`) |

POST and PUT require `event_id`, `sponsor_name`, `contact_person`, `email`, `phone`, `sponsorship_category`, and a positive numeric `sponsorship_amount`. `description` is optional. `payment_status` is optional on create and defaults to `Pledged`; accepted values are `Pledged` and `Paid`. If omitted on update, the current status is retained. Phone numbers must contain 7 to 15 digits and may include a leading plus sign, spaces, parentheses, periods, or hyphens.

Accepted sponsorship categories are `Title`, `Platinum`, `Gold`, `Silver`, `Bronze`, and `Supporting`. Categories and payment status are constrained in both API validation and SQLite.

Revenue is calculated from persisted sponsorship rows on each request. `total_sponsorship_amount` sums all sponsorship amounts, `total_pledged_amount` sums `Pledged` rows, and `total_sponsorship_revenue_received` sums only `Paid` rows. The list endpoint includes global `revenue_summary` and `event_summaries`; event, detail, and mutation responses include an `event_summary`. No calculated totals are stored.

Example request (replace `event_id` with an existing event ID):

```json
{
  "event_id": 1,
  "sponsor_name": "Northstar Technologies",
  "contact_person": "Avery Morgan",
  "email": "avery.morgan@example.com",
  "phone": "+1 (555) 010-2040",
  "sponsorship_category": "Gold",
  "sponsorship_amount": 50000,
  "payment_status": "Pledged",
  "description": "Event partner sponsorship"
}
```

## Expense Approval Workflow

The existing `expenses` table is extended in place with `approval_status` (`Pending`, `Approved`, or `Rejected`), `approved_by`, `approval_date`, and `approval_remarks`. On startup, an idempotent SQLite transaction adds any missing columns and an approval index. Existing expense rows receive `Pending` through the column default. New expenses also default to `Pending`.

| Method | Endpoint | Result |
|---|---|---|
| `GET` | `/api/expenses/pending-approval` | Lists pending expense requests and approval summary (`200`) |
| `PUT` | `/api/expenses/:id/approve` | Approves a pending expense (`200`, `404`, or `409` if already processed) |
| `PUT` | `/api/expenses/:id/reject` | Rejects a pending expense (`200`, `404`, or `409` if already processed) |
| `GET` | `/api/expenses/approval-summary` | Returns counts and amounts by approval state (`200`) |

Decision requests accept optional `approved_by` (up to 120 characters) and `approval_remarks` (up to 1000 characters). The UI sends `Organizer` when no authenticated identity exists; this is a client-supplied label and is not authenticated or role-based authorization. Decision date and `updated_at` are recorded for approval and rejection. Rejected records remain in the expense list. Only `Pending` expenses may be processed; attempts to decide an already processed expense return `409 EXPENSE_ALREADY_PROCESSED`.

Approval status is separate from payment status. Approval summary buckets include counts, amount totals, and `amount_by_currency` using each event's budget currency (or INR when no event budget exists). Budget and expense financial calculations continue to include every expense regardless of approval state. Editing an expense resets its decision metadata and status to `Pending`, so changed details require a new review.

See `EXPENSE_APPROVAL_TESTING.md` for executed API and persistence checks.

## Email Notifications

The reusable Nodemailer service provides attendee registration confirmation, upcoming event reminder, and expense approval/rejection templates. Attendee registration and expense decisions attempt notifications only after their SQLite transaction commits. Notification delivery errors are recorded and do not undo the business operation.

`NOTIFICATION_MODE` defaults to `test`, which uses Nodemailer's JSON transport and never opens an SMTP connection. Test-mode history rows have `delivery_mode: "test"`; their `Sent` state means the message was accepted by the local test transport, not delivered to a mailbox. `disabled` records an attempted notification as failed. Real SMTP requires `NOTIFICATION_MODE=smtp`, complete SMTP settings, `SMTP_ALLOW_DELIVERY=true`, and a comma-separated `SMTP_ALLOWED_RECIPIENTS` allowlist containing a verified test mailbox. No SMTP credentials are stored in SQLite or returned by the API. The example `.env.example` keeps credential values blank; configure local credentials only in `.env`.

SMTP environment variables: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_ALLOW_DELIVERY`, and `SMTP_ALLOWED_RECIPIENTS`. Attendee confirmations use the registered attendee's validated email and include the event time and registration reference. Expense decision notices use an organizer/contact email only when it is present on the expense/event record; the current event schema has no organizer email field, so those decisions are recorded as failed notifications with a missing-recipient reason and no message is sent. No fallback or sample recipient is used. Missing recipients are stored as `NULL` in notification history. API decision responses include a notification delivery status, separate from the saved registration or approval result.

| Method | Endpoint | Result |
|---|---|---|
| `GET` | `/api/notifications` | Lists notification history without transport credentials (`200`) |
| `GET` | `/api/notifications/:id` | Returns one history record (`200`, `400` for invalid ID, `404` when absent) |

Notification history uses idempotency indexes for business decisions and scheduled reminders. Related event deletion sets the historical foreign key to `NULL`; history records remain. SMTP failure details are sanitized before logging and storage. See `NOTIFICATION_SERVICE_TESTING.md` for executed safe-mode results.

### Automated Event Reminders

The `node-cron` scheduler starts with the backend only when `REMINDERS_ENABLED=true`; it is disabled by default. Configure `REMINDER_CHECK_CRON` (default `*/15 * * * *`), `REMINDER_LEAD_HOURS` (default `24`, comma-separated values such as `24,1` are supported), and `EVENT_TIME_ZONE` (default `Asia/Kolkata`). Event date/time values are interpreted as local wall time in this configured IANA zone. The scheduler only considers future, valid event start times and active attendees with valid email addresses. Cancelled registrations are excluded.

Reminder history records `scheduled_reminder_at` with the event and attendee IDs. Its unique key includes notification type, event, attendee, and scheduled instant, so separate lead intervals can each send once and successful reminders are not resent after a restart. Failed and pending attempts also retain the key to avoid automatic duplicate sends when delivery outcome is uncertain. Test mode uses Nodemailer's JSON transport; it does not email real attendees. SMTP remains subject to the explicit enable flag and recipient allowlist. History responses include the related event name and scheduled reminder time.

`npm run dev` uses Node.js built-in watch mode and does not require a separate watcher dependency.
