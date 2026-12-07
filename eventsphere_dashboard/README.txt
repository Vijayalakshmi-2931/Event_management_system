EVENTSPHERE DASHBOARD — MILESTONE 2

PROJECT OVERVIEW
EventSphere is a browser-based event planning and resource management prototype built with HTML, CSS, and vanilla JavaScript. This project includes the Milestone 1 dashboard modules plus Milestone 2 attendee registration, digital tickets, manual ticket verification, attendance tracking, registration cancellation, and vendor management.

HOW TO RUN
1. Open the eventsphere_dashboard folder in Visual Studio Code.
2. Install/enable the Live Server extension if needed.
3. Right-click index.html and choose “Open with Live Server”.
4. Keep using the same browser profile and local URL to see the same localStorage records.

No build step, package installation, or backend service is required. QR generation uses the existing qrcodejs CDN script in index.html, so an internet connection may be needed for QR images. Ticket verification and check-in accept a ticket ID typed or pasted by the organizer. Camera-based scanning is not implemented.

MODULES
- Dashboard and Events: event creation, viewing, editing, deletion, search, validation, venue assignment, and summary cards.
- Venues: venue records, availability, search/filter, and related event booking details.
- Resources and Scheduling: resource inventory, event allocation, capacity/availability checks, schedule management, and schedule views.
- Reports: event, venue, resource, schedule, and planned budget reports with filters and CSV download.
- Attendees: validated attendee registration, event/category selection, duplicate prevention by email and event, saved attendee list, search/filter, and registration cancellation.
- Digital Tickets: unique ticket IDs linked to registrations, ticket cards, and QR codes containing only the ticket ID.
- Ticket Verification: manual ticket ID verification against saved ticket and attendee records; cancelled registrations are rejected.
- Attendance: manual ticket-ID check-in, duplicate check-in prevention, attendance table, and registration/check-in/absence/cancellation statistics.
- Vendors: validated vendor registration, vendor table, event assignment, duplicate assignment prevention, and assignment details.

DATA STORAGE AND LIMITATIONS
Records are stored in the current browser profile using localStorage. This is browser-side persistence, not a real database, backend, or server-side storage. It is not shared across devices or browser profiles. Clearing site data can remove records. No accounts, server synchronization, backups, camera QR scanning, or multi-user workflows are included.

Separate storage keys used by the project include:
- eventsphere.events.v1 — events.
- eventsphere.venues.v1 — venues.
- eventsphere.resources.v1 — resources.
- eventsphere.allocations.v1 — resource allocations.
- eventsphere.schedules.v1 — event schedules.
- eventsphere.attendees.v1 — attendee registrations and statuses.
- eventsphere.tickets.v1 — digital tickets.
- eventsphere.attendance.v1 — check-in records.
- eventsphere.vendors.v1 — vendor records.
- eventsphere.vendorAssignments.v1 — vendor/event assignment links.

TESTING
This project does not include a package.json, automated test runner, or browser end-to-end suite. For this review, JavaScript syntax, static HTML ID references, duplicate IDs, CSS brace balance, navigation route presence, and storage-key separation were checked. The complete interactive workflow should still be tested manually in Live Server; see MILESTONE_2_TEST_REPORT.md and MILESTONE_2_DEMO_GUIDE.md.


MILESTONE 3 BACKEND
The Express API is maintained separately in the backend/ folder. It is currently a backend foundation only; the existing browser dashboard still uses localStorage and is not connected to this API.

Backend setup and start instructions: see backend/README.md.


VENUE DROPDOWN RECOVERY (updated)
If the saved venue list is empty, the frontend now restores the five built-in starter venues automatically. Existing non-empty venue lists are preserved. Refresh the frontend after starting Live Server.

RUN THE PROJECT
1. Open a terminal in eventsphere_dashboard/backend.
2. Run: npm install (only if dependencies are not installed).
3. Run: npm run dev and keep this terminal open.
4. Open eventsphere_dashboard/index.html with VS Code Live Server.
5. Confirm http://localhost:3000/api/health returns status ok and database connected.


MILESTONE 3 COMPLETION UPDATE
- Events created, edited or deleted on the Events page are now synced automatically to the REST API (milestone3.js), so Budget, Expense, Attendee, Sponsorship and Dashboard pages always see them. Each browser event stores an apiId; deleting an event that still has budgets/expenses in the backend shows a warning and keeps the backend record.
- New Sponsorships page: add/edit/delete sponsors, Pledged vs Paid revenue totals, per-event filter (uses /api/sponsorships).
- New Notifications page (also opened by the bell icon): history of registration confirmations, expense approval/rejection notices and event reminders (uses /api/notifications).
- backend/.env: ORGANIZER_EMAIL receives expense approval/rejection notices; REMINDERS_ENABLED=true turns on the node-cron reminder scheduler. NOTIFICATION_MODE=test keeps everything safe (no real emails are sent).
- Start order: 1) cd backend && npm run dev  2) open index.html with Live Server (port 5500).

BACKEND NOT STARTING? (updated)
Easiest: double-click START_BACKEND.bat (Windows). Or run: cd backend && npm install && npm run dev
The backend now falls back to Node's built-in SQLite (Node 22.13+) if the better-sqlite3 native module cannot load, and npm install no longer fails if better-sqlite3 cannot be built. If you copied node_modules from another computer, delete the node_modules folder and run npm install again.
