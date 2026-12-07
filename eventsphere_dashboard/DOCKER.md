# Run EventSphere with Docker Compose

The Compose setup runs the existing static frontend in Nginx and the Express API in Node. The frontend uses the same-origin `/api` path in Docker; Nginx proxies API requests to the private backend service. Local Live Server on port 5500 continues to use `http://127.0.0.1:3000/api`.

## First run

From the `eventsphere_dashboard` directory, create a local environment file from the safe example. Keep `.env.docker` untracked and put any real SMTP credentials there only if SMTP delivery has been explicitly configured and tested.

PowerShell:

```powershell
Copy-Item .env.docker.example .env.docker
docker compose --env-file .env.docker up --build -d
```

macOS/Linux:

```sh
cp .env.docker.example .env.docker
docker compose --env-file .env.docker up --build -d
```

Open <http://localhost:8080>. Check the API through the frontend proxy at <http://localhost:8080/api/health> and expect `"database":"connected"`.

The first container start initializes a **separate database** inside the named `eventsphere_data` volume. It does not copy, replace, or modify `backend/data/eventsphere.sqlite`. To migrate existing data, first make a verified backup and stop the local backend; then copy the database into the container volume only if that volume does not already contain `eventsphere.sqlite`.

## Common commands

Run these from `eventsphere_dashboard` and include `--env-file .env.docker`:

```sh
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker logs -f
docker compose --env-file .env.docker restart
docker compose --env-file .env.docker down
```

`down` stops and removes the containers but retains the named database volume. **Do not use `docker compose down -v`** unless intentionally deleting the Docker database. Start it again with `docker compose --env-file .env.docker up -d`.

The local frontend defaults to host loopback port 8080. The backend has no host-published port; only containers on the Compose network can reach it. If `FRONTEND_PORT` changes, update `CORS_ORIGINS` to match the frontend origins if using any direct cross-origin requests.

## Data, secrets, and local development

- The named `eventsphere_data` Docker volume persists database data across container restarts and `docker compose down`.
- Docker uses `NOTIFICATION_MODE=test`, disables SMTP delivery, and disables reminders by default. SMTP settings are passed through environment variables and are not baked into either image.
- The backend binds to `127.0.0.1` by default for local development. Compose sets `HOST=0.0.0.0` inside its private container network and does not publish the backend port on the host. The frontend is available on host loopback port 8080; the optional production Caddy profile publishes public HTTP/HTTPS.
- Existing local workflow remains available: run `backend/npm run dev` and use Live Server on port 5500. The backend `.env.example` retains the local host and CORS defaults.
- Backend authentication is not implemented. Keep this setup local; do not expose the API to a shared or public network without adding authentication and reviewing deployment security.

## Public HTTPS profile

The optional `production` profile starts Caddy on ports 80/443. Caddy terminates HTTPS and forwards to the frontend; Nginx proxies `/api` privately to the backend. Set `APP_DOMAIN` in `.env.production` to a real DNS name before starting this profile. See [DEPLOYMENT.md](DEPLOYMENT.md) for the security gate and deployment steps. Do not enable the public profile before authentication is added.

## Build and health checks

Compose builds the backend and frontend images. The backend is considered healthy after its SQLite health endpoint responds; the frontend waits for that health check before starting. The frontend container uses an Nginx HTTP health check. Docker Engine and the Compose plugin must be installed before running these commands.
