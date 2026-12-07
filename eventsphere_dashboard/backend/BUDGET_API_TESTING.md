# Budget API Testing and Validation

Test date: 2026-11-17  
Backend: EventSphere Express API at `http://localhost:3001` for this run. Port 3000 was already serving an existing backend process; the test process used port 3001 and the same configured SQLite file, `backend/data/eventsphere.sqlite`.  
Method: executed HTTP requests against the running API and queried SQLite to verify persisted values. Postman/Newman was not installed in this environment, so the updated collection was not run by the Postman application.

The configured database contained zero events and zero attendees before testing. A unique temporary event fixture was created through the Event API to exercise budget creation. The budget fixture and that event were removed after all checks. No existing event or attendee records were changed.

## Schema verified

The database startup now creates the following table without dropping or replacing existing data:

```sql
CREATE TABLE budgets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  total_budget REAL NOT NULL
    CHECK (typeof(total_budget) IN ('integer', 'real') AND total_budget > 0),
  currency TEXT NOT NULL DEFAULT 'INR'
    CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (event_id) REFERENCES events(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE UNIQUE INDEX budgets_event_id_unique ON budgets(event_id);
```

The unique index ensures no more than one budget is assigned to an event. Foreign-key enforcement is enabled by the shared SQLite connection.

## API test results

| Method and endpoint | Scenario/request | Expected result | Actual result | HTTP | Status |
|---|---|---|---|---:|---|
| `POST /api/events` | Created unique temporary event fixture. | 201 event with database ID. | Created fixture event ID 4. | 201 | PASS |
| `POST /api/budgets` | `{"event_id":4,"total_budget":125000.75}`; currency omitted. | Create budget; default currency INR. | Created budget ID 1 with amount 125000.75 and currency INR. | 201 | PASS |
| `POST /api/budgets` | Repeated assignment for event 4. | Reject duplicate assignment. | `BUDGET_ALREADY_ASSIGNED`. | 409 | PASS |
| `GET /api/budgets` | List all budgets. | 200 with array including event data. | Returned fixture budget and event name. | 200 | PASS |
| `GET /api/budgets/:id` | Get budget ID 1. | Return matching budget. | Returned budget ID 1. | 200 | PASS |
| `GET /api/budgets/event/:eventId` | Get budget for event ID 4. | Return matching budget. | Returned budget for event 4. | 200 | PASS |
| `PUT /api/budgets/:id` | Set amount to 175000.5 and currency USD. | Update record and timestamp. | Returned amount 175000.5 and USD; SQLite query confirmed both values. | 200 | PASS |
| `POST /api/budgets` | Amount 0. | Reject non-positive amount. | `VALIDATION_ERROR`, positive finite number required. | 400 | PASS |
| `POST /api/budgets` | Amount -25. | Reject non-positive amount. | `VALIDATION_ERROR`. | 400 | PASS |
| `POST /api/budgets` | Omit total_budget. | Reject missing amount. | `VALIDATION_ERROR`. | 400 | PASS |
| `POST /api/budgets` | Currency `rupees`. | Reject malformed currency code. | `VALIDATION_ERROR`, three uppercase letters required. | 400 | PASS |
| `POST /api/budgets` | Event ID 0. | Reject invalid event ID. | `VALIDATION_ERROR`. | 400 | PASS |
| `POST /api/budgets` | Positive but nonexistent event ID 99999999. | Event not found. | `EVENT_NOT_FOUND`. | 404 | PASS |
| `GET /api/budgets/not-an-id` | Invalid budget ID. | Reject invalid ID format. | `VALIDATION_ERROR`. | 400 | PASS |
| `GET /api/budgets/99999999` | Valid format but missing budget. | Budget not found. | `BUDGET_NOT_FOUND`. | 404 | PASS |
| `GET /api/budgets/event/99999999` | No budget exists for event ID. | Budget not found. | `BUDGET_NOT_FOUND`. | 404 | PASS |
| SQLite query | Read updated budget after PUT. | Persist updated amount and currency. | Row contained 175000.5 and USD. | — | PASS |
| `DELETE /api/budgets/:id` | Delete budget ID 1. | Delete only budget record. | Returned `{ "id": 1, "deleted": true }`. | 200 | PASS |
| `GET /api/budgets/:id` | Retrieve the deleted budget. | Return not found. | `BUDGET_NOT_FOUND`. | 404 | PASS |

All 19 recorded checks passed. The API calls were executed directly because no Postman/Newman executable was available. Postman requests and response assertions have been added to the existing collection for manual import and use.

## Postman collection

Import `EventSphere_Event_Management.postman_collection.json` into Postman. Set the `budgetEventId` collection variable to an existing event ID, then run the **Event Budget APIs** folder in order. Its final request deletes only the budget it created; it does not delete the event. The collection default base URL is `http://localhost:3000` (the configured backend URL).

## Issues

No unresolved backend API or database issues were found in the executed checks. The Postman application itself was unavailable, so collection execution in Postman remains unverified.
