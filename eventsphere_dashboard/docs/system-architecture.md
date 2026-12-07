# EventSphere System Architecture

## Scope and implementation status

This document describes the source currently present in `eventsphere_dashboard`. The frontend is a static HTML/CSS/JavaScript application. The backend is a Node.js and Express REST API backed by SQLite. Some user-facing modules remain browser-local and do not have corresponding backend tables or routes; those are called out below.

## Architecture diagram

Editable Mermaid source: [`diagrams/system-architecture.mmd`](diagrams/system-architecture.mmd).

```mermaid
flowchart LR
  subgraph Browser[Organizer browser]
    UI[Static UI: index.html + style.css]
    JS[script.js + milestone3.js\nDashboard, events, attendees, venues, resources, schedules, reports, analytics]
    LS[(localStorage\nVendors, tickets, check-in, some schedules and UI data)]
    QR[QRCode.js CDN\nQR rendering]
    UI --> JS
    JS <--> LS
    JS --> QR
  end

  subgraph Deploy[Docker Compose deployment]
    Caddy[Caddy\nOptional production profile; HTTPS termination]
    Nginx[Nginx static frontend\n/api reverse proxy]
    API[Node.js + Express\nREST routes, controllers, validation, services]
    Vol[(eventsphere_data\nPersistent Docker volume)]
    Caddy --> Nginx
    Nginx -->|/api/* private Compose network| API
    API -->|SQLite driver| Vol
  end

  Browser -->|Docker/deployment: same-origin /api| Nginx
  Browser -.->|Local Live Server: direct http://127.0.0.1:3000/api| API
  API --> SMTP[SMTP via Nodemailer\nOptional; disabled/test transport by default]
  API -. local development .-> DB[(backend/data/eventsphere.sqlite)]
```

The local frontend can be served with Live Server on port 5500 and calls `http://127.0.0.1:3000/api`. In Docker or a deployed static site, it uses same-origin `/api`; Nginx forwards those requests to the backend service. The backend has no host-published port in Compose. The optional Caddy `production` profile publishes HTTP/HTTPS and forwards traffic to Nginx.

## Component responsibilities

### Frontend

- `index.html` defines the single-page interface and navigation for dashboard, events, attendees and QR verification, venues/resources/scheduling, vendors, budget/expenses, sponsorship/approvals, notifications, analytics/reports, resource utilization, and forecasting.
- `style.css` provides the blue-and-white presentation and responsive styles.
- `script.js` contains most UI behavior, API calls, report filtering/export, analytics visualization, and browser-side module data handling. Dashboard charts are rendered with HTML/SVG; no chart package is loaded.
- `milestone3.js` contains event synchronization support.
- QR codes are rendered by QRCode.js loaded from cdnjs. PDF reports use the browser print flow; CSV is generated in frontend JavaScript.

Frontend screens do not all use the API. The backend currently owns event, attendee, venue, resource, assignment, budget, expense, sponsorship, notification, analytics, and forecast data. Vendor records/assignments, digital tickets, and attendance/check-in remain localStorage-backed; there are no corresponding backend vendor, ticket, or check-in routes/tables. Some venue/resource/schedule state is also retained in browser storage, while the optimization API has its own database-backed venue/resource assignments.

### Backend

- `backend/src/server.js` loads configuration, initializes SQLite, constructs notification/reminder services, and listens on the configured host and port.
- `backend/src/app.js` configures Express JSON parsing, CORS, route mounting, not-found handling, and error handling. Request validation is implemented with `express-validator` and middleware.
- `routes/` maps REST paths to controller functions; `controllers/` implements request handling; `models/` contains SQL/data access; `services/` implements notification delivery and reminders.
- `config/database.js` creates/updates the schema, checks required columns/relationships/indexes, and opens the SQLite file through `config/sqliteDriver.js`.
- `config/env.js` reads `HOST`, `PORT`, and exact allowed `CORS_ORIGINS`. `DB_PATH` selects the SQLite file. Error responses are JSON; unexpected server/database errors are logged to stdout/stderr.

The backend route groups currently mounted are:

| Prefix | Implemented routes / purpose |
| --- | --- |
| `/api/health` | Health/database connectivity check |
| `/api/events` | List, create, read, update, cancel, delete events |
| `/api/attendees` | List (limit/offset), create, read, update, cancel registrations |
| `/api/budgets` | List/create/read/update/delete budgets and retrieve by event |
| `/api/expenses` | Expense CRUD, event lookup, approvals/rejections and approval summaries |
| `/api/sponsorships` | Sponsorship CRUD, event lookup |
| `/api/notifications` | List/read notification delivery records |
| `/api/analytics` | Dashboard analytics and attendance forecast by event ID |
| `/api/venues` | Venue CRUD, availability and utilization listing |
| `/api/resources` | Resource CRUD, availability/utilization, assignment CRUD/cancellation |
| `/api/optimization` | Resource/venue recommendations, forecasting, schedule confirmation/cancellation |

Resource requirement forecasting is implemented under `/api/optimization/forecast`; exact request/response validation is in `backend/src/routes/optimizationRoutes.js`. This route can return requirement recommendations based on supplied event details and forecast context. Forecasts are estimates, not observed attendance.

### Database and data flow

The backend models execute parameterized SQLite statements and return records/calculations to controllers. The browser calls REST endpoints with JSON, renders returned values, and sends validated changes to write endpoints. Foreign keys connect attendees, budgets, expenses, sponsorships, notifications, and resource assignments to events. Venues and resources are independent inventory records; resource assignments connect a resource and event.

In Docker, the SQLite file is `/app/data/eventsphere.sqlite`, backed by the named volume `eventsphere_data`. For local development the configured default is `backend/data/eventsphere.sqlite`. This is a single-instance persistence design; it is not a shared database for multiple backend replicas.

### External integrations

- **Nodemailer/SMTP:** an optional integration for email notifications. Test mode uses Nodemailer JSON transport; actual SMTP delivery requires explicit environment configuration and an allowed-recipient list. Reminders are configurable and disabled by default in the supplied deployment example.
- **QRCode.js CDN:** browser-side QR image rendering; tickets and attendance records themselves are browser-local.
- **Docker images:** Node backend and Nginx frontend. Compose adds a private backend network, persistent SQLite volume, and health checks.
- **Caddy:** optional production-profile TLS reverse proxy. A real domain and externally reachable ports 80/443 are required. Deployment documentation records that public deployment must wait for authentication/authorization work.
- **GitHub Actions:** repository-level CI workflow runs backend tests/static syntax checks and validates frontend/backend Docker image builds. It does not deploy.

No cloud database, cloud object storage, payment processor, or production hosting service is configured in the inspected source.

## Important limitations

- The REST API has no authentication or authorization. It must not be exposed to public users until an organizer access model is implemented and tested.
- Vendor management, digital tickets, and QR attendance verification are frontend/localStorage flows, not shared backend records.
- The current SQLite deployment is intended for one backend instance. Use PostgreSQL or another server database before horizontal scaling or high-availability deployment.
- Browser-local initial/demo records may not be shared across devices or browser profiles; review and gate demo initialization before real production use.

## Source map

```text
eventsphere_dashboard/
  index.html, style.css, script.js, milestone3.js  Static frontend
  backend/
    src/app.js, src/server.js                     Express app and startup
    src/routes/                                    REST route definitions
    src/controllers/                               HTTP handlers
    src/models/                                     SQL-backed models
    src/services/                                   Notifications/reminders
    src/config/database.js, sqliteDriver.js         SQLite schema and driver
  Dockerfile.frontend, backend/Dockerfile
  docker-compose.yml, nginx.frontend.conf, Caddyfile
  DEPLOYMENT.md, DOCKER.md
```
