# Expense Approval Workflow Testing

Executed against the EventSphere API at `http://localhost:3000/api` and its configured SQLite database. Test records used event `12`, budget `6`, and expenses `12` and `13`; all were removed after persistence verification.

| Method/endpoint | Scenario | Actual result | HTTP | Result |
|---|---|---|---:|---|
| `POST /api/expenses` | Create two expenses | Both new records had `Pending` status | 201 | Pass |
| `POST /api/expenses` | Include `approval_status: "Approved"` in a new expense request | Client-supplied decision was ignored; expense remained `Pending` | 201 | Pass |
| `GET /api/expenses/pending-approval` | List pending requests | Both pending fixtures appeared in the returned data | 200 | Pass |
| `PUT /api/expenses/12/approve` | Approve with approver and remarks | Returned `Approved`, `Test Organizer`, decision timestamp, and remarks | 200 | Pass |
| `PUT /api/expenses/13/reject` | Reject with approver and remarks | Returned `Rejected`, `Test Organizer`, decision timestamp, and remarks | 200 | Pass |
| `PUT /api/expenses/12/approve` | Process the already approved expense | Returned `EXPENSE_ALREADY_PROCESSED` | 409 | Pass |
| `PUT /api/expenses/13/reject` | Process the already rejected expense | Returned `EXPENSE_ALREADY_PROCESSED` | 409 | Pass |
| `GET /api/expenses/approval-summary` | Check decision counts and amounts | Pending `0 / 0`, Approved `1 / 100`, Rejected `1 / 50`, total `2 / 150` (INR) | 200 | Pass |
| `GET /api/expenses` | Confirm rejected expense remains reviewable | Both processed records remained in the list with their decision statuses | 200 | Pass |
| `GET /api/expenses/event/12` | Check budget totals after decisions | Total expenses remained `150`, remaining budget `850` from a `1000` budget | 200 | Pass |
| `PUT /api/expenses/not-an-id/approve` | Invalid expense ID | Validation error | 400 | Pass |
| `PUT /api/expenses/9999999/approve` | Valid-shaped but missing expense ID | Expense not found | 404 | Pass |
| `PUT /api/expenses/12/approve` | Remarks exceed 1000 characters | Validation error | 400 | Pass |
| `PUT /api/expenses/:id` | Edit an approved fixture expense | Status returned to `Pending`; approver, decision date, and remarks were cleared; updated amount remained in budget totals | 200 | Pass |

Also opened an isolated temporary SQLite database with an expense table in the pre-approval schema, inserted an existing expense, and ran the startup migration. The row and amount were preserved and its new approval status defaulted to `Pending`.

Restarted the backend, then retrieved both records and confirmed `Approved`/`Rejected` status, approver, remarks, dates, and the same approval and budget summaries persisted. Deleted the test expenses, budget, and event afterward. The approval summary then returned zero fixture counts.

The workflow uses the existing SQLite database. No role-based authorization is implemented; `approved_by` is a client-supplied identifier, and the frontend labels its action as `Organizer`.

No browser surface was available for interactive visual testing. Frontend JavaScript syntax and markup ID consistency were checked separately.
