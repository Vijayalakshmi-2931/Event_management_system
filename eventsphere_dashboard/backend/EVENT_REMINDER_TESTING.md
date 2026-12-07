# Automated Event Reminder Checks

Executed on 2026-11-18 using an isolated temporary SQLite database. The application's configured database and attendee/event records were not modified.

| Scenario | Actual result | Status |
|---|---|---|
| Event date/time conversion | `2026-11-19 05:30` in `Asia/Kolkata` resolved to `2026-11-19T00:00:00.000Z`. | Pass |
| Time-zone day boundary | `2026-11-18T20:00:00Z` resolved to local date `2026-11-19` in `Asia/Kolkata`. | Pass |
| Nonexistent DST local time | `2026-03-08 02:30` in `America/New_York` was rejected as an invalid local event time. | Pass |
| Due event with active attendee | Scheduler `runOnce` created one notification; Nodemailer's JSON test transport recorded `Sent` in `test` mode. | Pass (test transport only) |
| Cancelled attendee | Cancelled registration was not selected for a reminder. | Pass |
| Past event | Past event start was excluded. | Pass |
| Invalid event time | Invalid `99:00` event start was skipped. | Pass |
| Future event outside lead interval | No reminder was sent before the configured 24 hour interval. | Pass |
| Event with no attendees | Produced no notification and did not fail the scheduler check. | Pass |
| Duplicate tick | Second scheduler check returned a duplicate for the existing reminder and created no new row. | Pass |
| Multiple reminder intervals | Two distinct scheduled instants for the same attendee/event each created one reminder; replaying the second instant created no additional row. | Pass |
| Scheduler restart | A new scheduler/service instance using the same database returned the existing reminder and did not resend. | Pass |
| Disabled scheduler | `runOnce` returned disabled and did not add a notification. | Pass |
| Singleton scheduler guard | Two scheduler instances for the same SQLite connection created one cron task; the second start reported a duplicate. | Pass |
| Backend scheduler startup | Started the backend with reminders enabled and a temporary database; it logged the configured cron/timezone and the health endpoint returned `200`. | Pass |
| Failed delivery | Injected `ECONNECTION` was recorded as `Failed`; sensitive error text was not stored. | Pass |
| Schema upgrade | A legacy notification row survived the migration; reminder timestamp field and reminder unique index were created. | Pass |
| Real email delivery | Not attempted. Test mode uses Nodemailer's JSON transport; no mailbox delivery was verified. | Not run |

The check exercised `runOnce` directly rather than waiting for a wall-clock cron interval. The scheduler's cron expression and timezone are validated at configuration load; the live periodic task remains disabled by default.
