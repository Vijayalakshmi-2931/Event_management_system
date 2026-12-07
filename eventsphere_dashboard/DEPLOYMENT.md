# EventSphere deployment preparation

## Recommended hosting shape

Use a **single Linux VM with Docker Compose and an attached persistent block volume**, for example Amazon EC2 with a separate EBS data volume. The current application is one Node process using one SQLite file; a single host and persistent disk fit that model. EBS volumes persist independently from an EC2 instance and support snapshots, but the operator must configure the volume and its deletion policy correctly ([AWS EBS documentation](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volumes.html)).

Place Docker's data root on the persistent volume before starting Compose so the `eventsphere_data` named volume remains on durable storage. Keep one backend instance. SQLite is not the right shared database for multiple application replicas or high availability; migrate to PostgreSQL before scaling horizontally. Do not use an ephemeral filesystem for `/app/data`.

Render is a possible alternative, but its persistent disks require a paid service, are available to one service instance, and disable zero-downtime deploys for that service ([Render disk limits](https://render.com/docs/disks)). No provider account, region, domain, or budget has been selected, and no resources have been provisioned.

## Production configuration

The production Compose profile uses:

- Caddy on public ports 80/443 for TLS and HTTPS forwarding.
- Nginx for static assets and a same-origin `/api` reverse proxy.
- An Express backend available only on the Compose network.
- The persistent `eventsphere_data` Docker volume mounted at `/app/data`.
- Health checks for the backend and frontend; logs go to container stdout/stderr.
- Exact `CORS_ORIGINS` values, test-mode notifications, and disabled reminders by default.

The local backend still defaults to `127.0.0.1`; Compose sets its container listener to `0.0.0.0` while keeping it unpublished on the host. The static frontend retains its Live Server API address on port 5500 and uses `/api` for Docker and production sites.

Copy `.env.production.example` to the ignored `.env.production` file. Set `APP_DOMAIN` and the matching `CORS_ORIGINS` to the real HTTPS origin. Do not commit `.env.production`. SMTP remains disabled in the example; if email delivery is required, supply `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, a valid `SMTP_FROM`, `SMTP_ALLOW_DELIVERY=true`, and a narrow `SMTP_ALLOWED_RECIPIENTS` list through the host's secret manager or protected environment configuration. Set `NOTIFICATION_MODE=smtp` only after validating those settings. Configure `ORGANIZER_EMAIL` and reminder variables only when needed.

Compose sets `HOST=0.0.0.0`, `PORT=3000`, `DB_PATH=/app/data/eventsphere.sqlite`, and `NODE_ENV=production` for the backend. CORS must list exact origins; do not use `*`. Same-origin `/api` calls through Nginx do not require browser CORS permission, but the explicit origin setting is retained for controlled direct API use.

## Security gate before public launch

**Do not enable the public Caddy profile yet.** The REST API currently has no authentication or authorization. It can create, change, and delete event, attendee, budget, expense, sponsor, venue, and resource records. Loopback binding is suitable for local operation but does not secure a public service. Add and test organizer authentication/authorization, review personal-data access and rate limiting, and then recheck CORS and proxy headers before public exposure.

Several modules also remain browser-profile-local (`localStorage`), including vendors, tickets, and attendance/check-in. New browser profiles do not share those records. The frontend initializes example events in a new profile, and event synchronization may send them to the backend. Remove or explicitly gate demo initialization and decide how local records should be migrated before production users enter real data.

## Data protection and migration

The Docker volume is separate from `backend/data/eventsphere.sqlite`. Starting the production profile does not import, overwrite, or delete that local file. Back up the source database with a SQLite-consistent backup procedure, verify the backup, and stop the local backend before any planned migration. Import into an empty production volume only after confirming its database file is absent. Never copy a live WAL database as an uncoordinated single file.

Schedule and verify SQLite backups to storage independent of the VM/EBS volume. Take a backup before each application deployment because startup applies database compatibility migrations. Preserve the last known-good application image and database backup. If rolling back across a schema migration, stop the app and restore the matching verified database backup into the persistent volume; do not remove the volume with `docker compose down -v`.

## Deployment commands

These commands prepare/run the deployment only after the security gate is cleared, the VM is configured, and a real domain points to it. No production deployment was run as part of this work.

From `eventsphere_dashboard`:

```sh
cp .env.production.example .env.production
# Edit APP_DOMAIN, CORS_ORIGINS, and any approved notification settings.
docker compose --env-file .env.production config
docker compose --env-file .env.production --profile production up --build -d
docker compose --env-file .env.production --profile production ps
docker compose --env-file .env.production --profile production logs -f backend frontend caddy
curl https://YOUR_DOMAIN/api/health
```

Restart services:

```sh
docker compose --env-file .env.production --profile production restart
```

Rollback the code to the previous reviewed release/commit, then rebuild and restart with the same Compose command. Keep the persistent volume; restore a database backup only when the previous code cannot read the migrated schema. Do not use `down -v` for a routine rollback.

## Current verification limits

The project has health checks, safe JSON error responses, backend console logging, and the Docker named volume. The error handler returns generic 500 messages and logs server/database errors. This environment does not have Docker, provider credentials, a production domain, or an EBS volume, so Docker builds, Caddy TLS, container-to-container proxying, persistent-volume restart behavior, backup/restore, and public health checks remain unverified. No application deployment or hosting resource was created.
