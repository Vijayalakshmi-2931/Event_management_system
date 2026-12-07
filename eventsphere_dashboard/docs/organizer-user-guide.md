# EventSphere Organizer User Guide

This guide follows the current EventSphere screens and workflows. The application has no login system. Its top bar displays “Admin,” but that label is not an account or access control. Do not expose the API on a public network.

## 1. Getting started

### Start EventSphere locally

1. Install Node.js 20 or later.
2. Open a terminal in the `eventsphere_dashboard/backend` folder and run:

   ```sh
   npm install
   npm run dev
   ```

3. Serve `eventsphere_dashboard/index.html` with VS Code Live Server. The default local frontend address is usually `http://127.0.0.1:5500`.
4. Check that `http://127.0.0.1:3000/api/health` returns `status: "ok"` and `database: "connected"`.

Docker setup is documented in [DOCKER.md](../DOCKER.md). The local Docker frontend opens at `http://localhost:8080`; use the deployment guide only after its security requirements are addressed.

There is no sign-in form, password, role selection, or user account management. Anyone who can reach the backend can use its API.

### Dashboard overview

Choose **Dashboard** in the left navigation. It shows event and attendee totals, budget/expense summaries, sponsorship and approval summaries, plus charts for event status, registrations, budgets, and event categories. Select **Refresh** to reload current backend data. If the backend cannot be reached, the page shows a connection message instead of live totals.

## 2. Event management

1. Select **Events** in the sidebar.
2. Click **Add Event**.
3. Complete the required fields: Event Name, Event Type, Event Date, Start Time, End Time, Venue, Expected Attendees, Budget, Status, and Description.
4. Click **Save Event**. The event is saved through the backend and can then appear in attendee, budget, expense, sponsorship, analytics, and scheduling pickers.
5. To change an event, use its row action to open **Edit Event**, change the fields, and select **Update Event**.
6. To cancel while preserving registration and financial history, edit the event and set **Status** to **Cancelled**. The backend also releases its active resource assignments. Deleting is permanent and may be blocked when related records exist.

Use the event search box and table controls to find and browse events. Event details can be opened from the table’s view action.

## 3. Attendee registration, tickets, and attendance

### Register or update an attendee

1. Select **Attendees**.
2. Complete Full Name, Email Address, Phone Number, Event Selection, Attendee Category, and Registration Date. Additional Notes are optional.
3. Select **Register Attendee**. The API creates the registration ID and the screen attempts to create a digital ticket.
4. Search by attendee name/email or filter the list by event. Use the row actions to view, edit, or cancel a registration. A cancelled registration remains in the history.

The backend rejects a duplicate email for the same event. If a registration fails, correct the field-level message or check the backend connection.

### Digital tickets and QR verification

- **Digital Tickets** displays tickets stored in the current browser profile. QR images contain the ticket ID and are rendered with the QRCode.js library loaded from cdnjs.
- **Ticket Verification** checks a typed or pasted ticket ID against local ticket/registration records. Camera-based QR scanning is not implemented.
- **Attendance** records check-in when you enter the ticket ID and select **Check In**. The check-in and ticket records are browser-local; they are not stored in the SQLite API database.

Keep the same browser profile for these local records. Clearing browser site data or switching profiles can make them unavailable.

## 4. Venues, resources, and scheduling

### Manage venues

1. Select **Venues**.
2. Use **Add Venue** and enter the venue name, location, and capacity. Save the form to register it with the backend.
3. Use the venue list’s edit/availability actions to update a venue. The backend protects venues referenced by events from deletion and checks existing expected attendance when a venue’s capacity is reduced.

### Manage equipment/resources

1. Select **Resources**.
2. Click **Add Resource**, then enter its name, type/category, total quantity, and availability. Save it to the backend inventory.
3. Use the inventory filters to view a type or availability state. Edit availability or inventory using the row actions. A resource with assignment history cannot be deleted.
4. Use the allocation controls to assign inventory to an event. Active allocations are checked against the event schedule and inventory quantity.

The page also has a **Resource Utilization** dashboard. Choose **Date from**, **Date to**, and **Event** filters, then click **Refresh**. Cards, charts, and conflict/unused-resource rows are based on backend data. Venue utilization merges overlapping booking intervals before calculating use; resource utilization uses peak simultaneous assigned quantity.

### Review recommendations and confirm a schedule

1. Select **Scheduling** and choose an event.
2. Set its event date, start/end time, venue, and expected attendee count.
3. Click **Refresh recommendations** or **Check Availability**. Venue recommendations explain capacity and booking conflicts. Resource recommendations show available quantities and whether a requirement estimate is available.
4. If no resource quantity is supported by history, enter the quantity you know is needed. The system does not assume an equipment requirement.
5. Select a suitable venue and resources, then click **Confirm Schedule**. The backend checks venue capacity, venue conflicts, resource status, and overlapping assignments again before saving.

Only backend events, venues, resources, and assignments are included in utilization and backend conflict results. The legacy schedule and allocation views can also contain local browser records; those records are not shared across browsers.

## 5. Vendor management

Select **Vendors** to add a vendor using company name, contact person, email, phone, service category, contract status, dates, and notes. Use **Register Vendor**, then use the assignment form to link a vendor to an event. The vendor table and assignments can be managed from the same page.

**Important:** Vendors and vendor/event assignments are saved in browser `localStorage`, not SQLite. They are available only in the same browser profile and device. The Vendor Performance report reads this browser-local data. The interface shows contract status; vendor approval decisions/ratings are not implemented (the “Approved vendors” metric is marked **Not tracked**).

## 6. Budget and expense management

### Assign a budget

1. Select **Budget Management**.
2. Choose a backend event, enter a positive **Total Budget**, and enter a three-letter uppercase currency code such as `INR`.
3. Select **Assign Budget**. Each event can have one assigned budget. Use the event filter and **Refresh** to review budgets; row actions let you edit or remove a budget.

### Record and review an expense

1. Select **Expense Management**.
2. Enter the expense title, event, category, amount, date, and optional description. Select **Add Expense**.
3. The new expense starts as **Pending**. The selected event’s summary shows total budget, expenses, remaining amount, and utilization. Expenses can exceed budget; the screen reports the variance.
4. In **Pending Approvals**, review the expense and select **Approve** or **Reject**. You may enter approver details and remarks if prompted. A completed decision cannot be repeated. Editing an expense resets its status to Pending.
5. Use the event/category/approval filters and **Refresh** to reload the expense list.

## 7. Sponsorships and notifications

### Sponsorships

Select **Sponsorships** and add an event, sponsor/contact details, category, amount, payment status, and optional description. **Paid** amounts count as received revenue; **Pledged** amounts remain separate. Use the event filter and row actions to review, edit, or delete sponsorships.

### Notification history

Select **Notifications** or use the bell button. The history shows notification type, related event, recipient, subject, delivery state, and mode. Filter by type and select **Refresh**.

Notifications are created by attendee registration, expense decisions, and the reminder scheduler. There is no manual send/retry control. The supplied configuration uses a test transport and disables reminders by default; a recorded notification does not necessarily mean a real email was delivered.

## 8. Analytics and reports

### Read the dashboard

The dashboard’s event statistics group events as upcoming, completed, or cancelled. Registration charts group by registration date and show active/cancelled counts. Budget charts compare recorded expenses with event budgets; category charts group by event type. Totals come from the backend API. Empty or unavailable data is shown with a message.

### Use Reports

Select **Reports**. The page contains:

- **Event Performance Report:** filter by event and event date range.
- **Attendee Registration Report:** filter by event, registration date range, and status.
- **Event-wise Budget Report:** filter by event and event date range; over-budget events are highlighted.
- **Vendor Performance:** filter by vendor name, service category, event, and contract status. Data comes from the current browser profile.
- The lower report tables also show event, venue, resource, scheduling, and planned budget information. Their shared filters include event date/type/status and venue/resource/schedule choices.

Use each report’s **Refresh** button to reload its source data. **Clear filters** restores the unfiltered view. If a report has no matching rows, the page shows an empty message and does not create a misleading export.

### Export PDF or CSV

- In the four report sections above, choose **Export PDF** or **Export CSV**. The currently selected filters are applied.
- **Export PDF** opens a print window with the report title, generated time, filters, headings, and rows. In the browser print dialog choose **Save as PDF**. Allow pop-ups for the page if the window does not open.
- **Export CSV** downloads a CSV file with headings and escaped cell values.
- The lower Event, Venue, Resource, Scheduling, and Budget Summary tables have **Export CSV** buttons; they do not have PDF buttons.

Report PDF/CSV generation runs in the browser; there is no report-export REST endpoint. If export appears blocked, allow pop-ups/downloads for the site and try again. If no file is generated, check the report’s message and filters first.

## 9. Resource optimization and forecasting

- On **Resources**, use **Resource Utilization** date/event filters and **Refresh** to inspect total/available venues and inventory, utilization charts, unused items, and conflicts.
- On **Scheduling**, use **Refresh recommendations** to check a proposed event date/time and attendee count. Recommendations explain capacity and availability. Select and review them yourself; nothing is assigned automatically.
- On **Reports**, event/attendee statistics and budget information come from current SQLite records.
- The backend attendance forecast uses expected attendees and registrations for comparable past event categories. It requires three similar historical events with active registration data to use the historical average. Otherwise it uses the event’s expected-attendee count when available and marks the estimate as limited. It does not use actual attendance because check-in records are localStorage-only.
- Equipment requirement estimates use historical resource assignments for at least three prior same-category events. If history is insufficient, the page shows that limitation and asks you to provide known quantities.

## 10. Troubleshooting

| Problem | What to check |
| --- | --- |
| Dashboard says it cannot reach the backend | Confirm the backend terminal is running. Open `http://127.0.0.1:3000/api/health`. Restart with `cd backend` then `npm run dev`. |
| Browser reports a network/CORS error | Use the expected local Live Server port 5500, or check the configured exact `CORS_ORIGINS`. For Docker, open the frontend URL and use its same-origin `/api` proxy. |
| Form shows validation errors | Correct the marked fields. Check required dates/times, email/phone formats, allowed categories/statuses, positive amounts, and event selection. |
| Venue/resource cannot be assigned | Refresh recommendations. Check venue capacity/status, event time overlap, resource availability, and remaining quantity. The backend rechecks before confirmation. |
| Budget or expense does not appear | Confirm the selected event exists in the backend, refresh the page/list, and check that the API returned success. Each event can have one budget. |
| PDF window does not open | Allow pop-ups, click **Export PDF** again, then choose **Save as PDF** in the print dialog. Empty filtered reports cannot be exported. |
| CSV download seems missing | Check browser download permissions and the download folder. Confirm that the selected report has matching rows. |
| QR image is missing | QRCode.js loads from cdnjs; check internet access and browser console. Ticket verification can still use a manually entered ticket ID. |
| Vendor/ticket/check-in data is missing | Check the same browser profile and device. These records are localStorage-backed and are not synchronized through the API. Clearing site data can remove them. |

For local runs, check the terminal where `npm run dev` is running; backend errors are logged there. For Docker, run from the project folder:

```sh
docker compose --env-file .env.docker logs -f backend frontend
```

The application has no login or role protection, so use it only on a trusted local network until authentication and authorization are implemented. Do not expose the backend to the internet.

## Features not available or limited

- Login, accounts, and user roles are not implemented.
- Camera-based QR scanning is not implemented; ticket verification is manual.
- Vendor records, vendor assignments, ticket records, and check-ins are browser-local, not shared database records.
- Vendor approvals/ratings are not tracked; the app shows contract status instead.
- PDF/CSV reports are generated in the browser; there is no report download API. Only the four named analytics report sections offer PDF and CSV; legacy report tables offer CSV.
- Real email delivery requires SMTP configuration; default Docker/production examples use test mode. Reminder scheduling is disabled by default.
- Attendance forecasts do not use actual event attendance because backend check-in history is unavailable. Forecast quality depends on sufficient similar-event history.

Screenshots are not included because the guide was prepared from source inspection rather than a verified running browser session.
