# EventSphere Database Schema

## Source and migration note

The table inventory and relationships below were inspected from `backend/data/eventsphere.sqlite` and cross-checked against `backend/src/config/database.js`. The application schema is defined by `initializeDatabase()`, which creates missing tables/indexes and applies legacy migrations on backend startup.

One legacy difference was present in the SQLite file at inspection time: its raw `events` table did not yet contain `status`. Backend startup adds that column with default `Planned` and the allowed status check. The ERD therefore shows the **effective application schema after startup migration**. The documentation does not alter the database.

Editable Mermaid source: [`diagrams/database-erd.mmd`](diagrams/database-erd.mmd).

## Entity relationship diagram

```mermaid
erDiagram
  EVENTS ||--o{ ATTENDEES : registers
  EVENTS ||--o| BUDGETS : assigned_budget
  EVENTS ||--o{ EXPENSES : records
  BUDGETS o|--o{ EXPENSES : budget_for
  EVENTS ||--o{ SPONSORSHIPS : receives
  EVENTS o|--o{ NOTIFICATIONS : related_event
  EVENTS ||--o{ RESOURCE_ASSIGNMENTS : scheduled_for
  RESOURCES ||--o{ RESOURCE_ASSIGNMENTS : assigned_as
  VENUES {
    INTEGER id PK
    TEXT venue_name UK
    TEXT location
    INTEGER capacity
    TEXT availability_status
    TEXT created_at
    TEXT updated_at
  }
  EVENTS {
    INTEGER id PK
    TEXT event_name
    TEXT event_type
    TEXT event_date
    TEXT start_time
    TEXT end_time
    TEXT venue
    INTEGER expected_attendees
    TEXT status
    TEXT created_at
    TEXT updated_at
  }
  ATTENDEES {
    INTEGER id PK
    TEXT registration_id UK
    TEXT full_name
    TEXT email
    TEXT phone
    TEXT notes
    INTEGER event_id FK
    TEXT category
    TEXT registration_date
    TEXT status
    TEXT created_at
    TEXT updated_at
  }
  BUDGETS {
    INTEGER id PK
    INTEGER event_id FK
    REAL total_budget
    TEXT currency
    TEXT created_at
    TEXT updated_at
  }
  EXPENSES {
    INTEGER id PK
    INTEGER event_id FK
    INTEGER budget_id FK
    TEXT expense_title
    TEXT description
    TEXT category
    REAL amount
    TEXT expense_date
    TEXT approval_status
    TEXT approved_by
    TEXT approval_date
    TEXT approval_remarks
    TEXT created_at
    TEXT updated_at
  }
  SPONSORSHIPS {
    INTEGER id PK
    INTEGER event_id FK
    TEXT sponsor_name
    TEXT contact_person
    TEXT email
    TEXT phone
    TEXT sponsorship_category
    REAL sponsorship_amount
    TEXT payment_status
    TEXT description
    TEXT created_at
    TEXT updated_at
  }
  NOTIFICATIONS {
    INTEGER id PK
    TEXT recipient_email
    TEXT notification_type
    TEXT subject
    INTEGER related_event_id FK
    INTEGER related_record_id
    TEXT delivery_status
    TEXT delivery_mode
    TEXT scheduled_reminder_at
    TEXT error_message
    TEXT sent_at
    TEXT created_at
  }
  RESOURCES {
    INTEGER id PK
    TEXT resource_name UK
    TEXT category
    INTEGER total_quantity
    TEXT availability_status
    TEXT created_at
    TEXT updated_at
  }
  RESOURCE_ASSIGNMENTS {
    INTEGER id PK
    INTEGER event_id FK
    INTEGER resource_id FK
    INTEGER quantity
    TEXT status
    TEXT created_at
  }
```

## Tables and relationships

| Table | Purpose and relationships |
| --- | --- |
| `events` | Organizer event records, date/time, venue name text, expected attendance, and lifecycle status. Parent for attendee, budget, expense, sponsorship, notification, and resource-assignment rows. |
| `attendees` | Registration/contact record associated with one event. Event deletion is restricted while attendee rows exist. |
| `budgets` | One assigned budget per event, enforced by a unique index on `event_id`. Event deletion is restricted. |
| `expenses` | Event expense and approval state. References an event and may reference a budget. Deleting a budget sets `budget_id` to `NULL`; deleting an event is restricted. |
| `sponsorships` | Sponsor/contact and pledged/paid contribution associated with an event. Event deletion is restricted. |
| `notifications` | Notification delivery state and optional event/record references. `related_event_id` is nullable and set to `NULL` on event deletion. `related_record_id` is polymorphic and has no foreign key. Partial unique indexes prevent duplicate business notifications and reminder records. |
| `venues` | Venue inventory, location, capacity, and availability. Venue names are unique case-insensitively. It is not connected to events with a foreign key: `events.venue` stores the venue name as text. |
| `resources` | Equipment/resource inventory, category, quantity, and availability. Resource name is unique case-insensitively. |
| `resource_assignments` | Join/assignment rows connecting one event and one resource with a quantity and status. Event deletion cascades assignments; resource deletion is restricted while referenced. |

## Important constraints and indexes

- Primary identifiers are integer `id` columns. `attendees.registration_id` is also unique.
- Event names/types and most required labels are non-empty; event status is constrained to `Planned`, `Active`, `Completed`, or `Cancelled`; expected attendees is a non-negative integer.
- Attendee email is unique per event with case-insensitive comparison. Category and status are constrained to supported values. The event foreign key uses `ON DELETE RESTRICT`.
- A budget is unique per event; budget amount must be positive; currency uses a three-uppercase-letter check.
- Expenses require positive amounts, supported expense/approval categories, and have indexes for event/date, budget, and approval status.
- Sponsorship amounts must be positive; payment and sponsorship categories are constrained. Indexes cover event and payment-status lookups.
- Venue/resource names use case-insensitive unique constraints. Venue capacity and resource quantities must be positive; availability uses `Available`/`Unavailable`.
- Resource-assignment quantity must be positive and status is `Assigned` or `Cancelled`; indexes support lookups by event and resource/status.
- Notification indexes cover recipient/created time and delivery status/created time. Two partial unique indexes enforce idempotency for business notifications and scheduled reminders.

The full DDL, including exact `CHECK` expressions and index definitions, is maintained in `backend/src/config/database.js`. No database tables exist for vendors, vendor assignments, tickets, or QR attendance: these features currently use browser localStorage/QR rendering and are not part of this ERD. There is also no normalized venue foreign key from `events` to `venues`.
