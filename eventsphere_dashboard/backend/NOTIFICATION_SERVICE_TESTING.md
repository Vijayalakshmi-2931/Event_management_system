# Notification Service and Business Workflow Checks

Executed on 2026-11-18 against a temporary SQLite database and a local backend on port 3300. The project's configured SQLite database and user records were not used. Temporary test data is removed after verification.

| Scenario | Actual result | Status |
|---|---|---|
| Attendee registration confirmation | `POST /api/attendees` returned `201`; attendee and event details were saved, and history recorded `Sent` with `delivery_mode: test` for the attendee's submitted email. | Pass |
| Confirmation template contents | Rendered text contained event date, start/end time, venue, and registration reference. | Pass |
| Invalid attendee registration | Invalid/missing attendee fields returned `400`; notification history did not change. | Pass |
| Duplicate attendee registration | Duplicate email/event registration returned `409`; no second notification was created. | Pass |
| Expense approval | Approval returned `200` and persisted `Approved`. No organizer/contact email exists in the event or expense schema, so no email was attempted; a `Failed` history row with `recipient_email: null` and a missing-recipient reason was recorded. | Pass (safe skip recorded) |
| Expense rejection | Rejection returned `200` and persisted `Rejected`; the same missing-recipient behavior was recorded without sending a message. | Pass (safe skip recorded) |
| Repeated approval/rejection | Repeated decisions returned `409`; notification history did not gain another decision notice. | Pass |
| Notification history API | `GET /api/notifications` returned attendee and decision notification status, including null recipient and reason for approval/rejection. | Pass |
| Persistence after backend restart | Restarted the backend against the same temporary database; attendee, approved/rejected expenses, and notification history remained available. | Pass |
| Injected delivery failure | An isolated service transport threw `ECONNECTION`; history recorded `Failed`, error text was sanitized, and the saved attendee remained in SQLite. | Pass |
| Existing notification schema migration | A temporary legacy table with an existing history row migrated to nullable `recipient_email`; the row and its values were preserved. | Pass |
| External SMTP delivery | Not attempted. The local integration ran in Nodemailer's JSON test mode; no email was verified as delivered to a mailbox. | Not run |

`Sent` in test mode means Nodemailer's JSON transport accepted the message; it is not proof of external delivery. Expense decision notices remain unavailable until an organizer/contact email is stored with the event/expense. The implementation does not use a default or fabricated recipient.
