# Expense API Testing and Validation

Test date: 2026-11-17  
Backend: EventSphere Express API at `http://localhost:3001` for these checks. Port 3000 was already serving another backend process, so the test server used port 3001 and the same configured SQLite database, `backend/data/eventsphere.sqlite`.  
Method: direct HTTP requests plus read-only SQLite queries. Postman/Newman was not available in the environment; an Expense Management folder with request assertions was added to the existing Postman collection.

Before testing, the existing database contained zero events, attendees, and budgets, and no expenses table. The expense table was created through normal backend startup. Temporary uniquely named event and expense records were created through the APIs, used for these checks, then removed. The database returned to its baseline; no pre-existing event, attendee, or budget data was changed.

## Database structure

Startup adds this table and its indexes to the existing SQLite database:

```sql
CREATE TABLE expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  budget_id INTEGER,
  expense_title TEXT NOT NULL
    CHECK (length(trim(expense_title)) > 0 AND length(expense_title) <= 200),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 2000),
  category TEXT NOT NULL
    CHECK (category IN ('Venue', 'Catering', 'Staffing', 'Marketing', 'Logistics', 'Equipment')),
  amount REAL NOT NULL
    CHECK (typeof(amount) IN ('integer', 'real') AND amount > 0),
  expense_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (event_id) REFERENCES events(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (budget_id) REFERENCES budgets(id)
    ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE INDEX expenses_event_date_idx ON expenses(event_id, expense_date, id);
CREATE INDEX expenses_budget_id_idx ON expenses(budget_id);
```

`budget_id` is set automatically to the event's existing budget ID. It is `NULL` if no budget exists. Expense totals are grouped by event, so expenses still count if the budget row is later removed.

## Expense API tests

All 30 recorded API, calculation, persistence, and SQLite checks passed.

| Endpoint / method | Scenario | Expected | Actual | HTTP | Result |
|---|---|---|---|---:|---|
| `POST /api/events` | Create isolated budgeted-event fixture. | Event created for checks. | Temporary event ID 5 created. | 201 | PASS |
| `POST /api/budgets` | Assign test budget 1000.50 INR. | Budget created. | Temporary budget ID 2 created. | 201 | PASS |
| `POST /api/expenses` | Add one expense for each supported category: Venue 100, Catering 200, Staffing 50, Marketing 75, Logistics 125, Equipment 300. | Six rows created and associated with the event budget. | All six categories created; SQLite responses contained the linked budget ID. | 201 each | PASS |
| `GET /api/expenses` | List all expenses after category entries. | Expense array plus per-event summaries. | Returned all six fixture expenses and `budget_summaries`. | 200 | PASS |
| `GET /api/expenses/:id` | Retrieve the Catering expense. | Expense and current budget summary. | Returned the matching expense and summary. | 200 | PASS |
| `GET /api/expenses/event/:eventId` | Retrieve event expenses. | Six fixture rows and calculated totals. | Returned six rows; budget 1000.50, expenses 850.00, remaining 150.50, utilization 84.96%, not over budget. | 200 | PASS |
| `POST /api/expenses` | Category `Other`. | Reject category outside the supported list. | `VALIDATION_ERROR`. | 400 | PASS |
| `POST /api/expenses` | Amount 0. | Reject amount. | `VALIDATION_ERROR`. | 400 | PASS |
| `POST /api/expenses` | Amount -1. | Reject amount. | `VALIDATION_ERROR`. | 400 | PASS |
| `POST /api/expenses` | Event ID 0. | Reject invalid ID. | `VALIDATION_ERROR`. | 400 | PASS |
| `POST /api/expenses` | Positive but nonexistent event ID 99999999. | Event not found. | `EVENT_NOT_FOUND`. | 404 | PASS |
| `POST /api/expenses` | Invalid date `2026-02-30`. | Reject invalid calendar date. | `VALIDATION_ERROR`. | 400 | PASS |
| `PUT /api/expenses/:id` | Change Catering amount from 200 to 400. | Update expense and recalculate. | Expenses 1050.00; remaining -49.50; utilization 104.95%; `over_budget: true`. | 200 | PASS |
| `DELETE /api/expenses/:id` | Delete the Equipment expense (300). | Remove row and recalculate. | Expenses 750.00; remaining 250.50; utilization 74.96%; `over_budget: false`. | 200 | PASS |
| SQLite query | Verify updated and remaining expense rows. | Persist expense rows and budget links. | Five remaining rows linked to budget ID 2 summed to 750.00. | — | PASS |
| `POST /api/events` | Create a second temporary event without a budget. | Event created for missing-budget check. | Temporary event ID 6 created. | 201 | PASS |
| `POST /api/expenses` | Add a 25.00 Venue expense to event with no budget. | Accept expense and handle absent budget safely. | Expense created with null `budget_id`; summary had null budget, remaining and utilization; total expenses 25.00; `over_budget: false`. | 201 | PASS |
| Backend restart + `GET /api/expenses/event/5` | Restart backend against same SQLite file. | Expense rows and calculations persist. | Five rows; total 750.00, remaining 250.50, utilization 74.96%. | 200 | PASS |
| Backend restart + `GET /api/expenses/event/6` | Verify no-budget case after restart. | Expense persists; missing-budget values remain safe. | One row; total 25.00; budget, remaining, and utilization null; not marked over budget. | 200 | PASS |
| SQLite query after restart | Read both fixture events' rows. | Expense data remains stored. | Five budget-linked and one unbudgeted expense row remained after restart. | — | PASS |
| Cleanup | Delete only temporary expense, budget and event records. | Restore database to baseline. | All fixture deletes succeeded; fixture event, budget and expense counts returned to zero. | 200 each | PASS |

## Calculation behavior

Totals are queried from the current `budgets` and `expenses` rows on every request; calculated totals are not persisted. Amounts and percentages are rounded to two decimal places. When a budget is absent, `total_budget`, `remaining_budget`, and `budget_utilization_percentage` are `null`; `total_expenses` remains the actual sum and `over_budget` is false because no limit is defined. Expenses may exceed the budget; the API reports negative remaining budget and utilization above 100%.

## Postman collection

The existing `EventSphere_Event_Management.postman_collection.json` now includes **Expense Management APIs**. Import it into Postman and set the `expenseEventId` collection variable to an existing event ID before running the folder. The last request deletes only the expense created by the folder. The collection JSON parsed successfully, but Postman/Newman execution was not possible in this environment.

## Issues

No unresolved expense API or database issues were found in the executed checks. Postman application execution remains unverified; all API results above came from direct HTTP calls and SQLite queries.
