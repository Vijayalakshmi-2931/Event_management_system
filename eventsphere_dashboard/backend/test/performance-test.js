const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { performance } = require("node:perf_hooks");

const backendRoot = path.resolve(__dirname, "..");
const Database = require(path.join(backendRoot, "node_modules/better-sqlite3"));
const ATTENDEE_FIXTURE_COUNT = 10_000;
const READ_CONCURRENCY = 10;
const READ_REQUESTS_PER_WORKER = 3;
const WRITE_CONCURRENCY = 5;
const WRITE_REQUESTS_PER_WORKER = 2;

function percentile(values, fraction) {
  const ordered = [...values].sort((a, b) => a - b);
  return ordered[Math.max(0, Math.ceil(ordered.length * fraction) - 1)] || 0;
}

async function responseJson(response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`API returned invalid JSON (HTTP ${response.status}).`);
  }
}

async function main() {
  const sourcePath = path.join(backendRoot, "data/eventsphere.sqlite");
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "eventsphere-perf-"));
  const testDatabasePath = path.join(temporaryDirectory, "eventsphere-perf.sqlite");
  let database;
  let server;

  try {
    const source = new Database(sourcePath, { readonly: true, fileMustExist: true });
    try {
      await source.backup(testDatabasePath);
    } finally {
      source.close();
    }

    process.env.DB_PATH = testDatabasePath;
    process.env.PORT = "3001";
    process.env.NOTIFICATION_MODE = "test";
    process.env.SMTP_ALLOW_DELIVERY = "false";
    process.env.ORGANIZER_EMAIL = "perf@example.test";

    const { initializeDatabase } = require("../src/config/database");
    database = initializeDatabase().connection;
    const attendeeRowsBeforeFixtures = database.prepare("SELECT COUNT(*) AS total FROM attendees").get().total;
    const fixtures = seedPerformanceDatabase(database);
    assert.equal(database.prepare("SELECT COUNT(*) AS total FROM attendees").get().total, attendeeRowsBeforeFixtures + ATTENDEE_FIXTURE_COUNT);

    const app = require("../src/app");
    const { createNotificationService } = require("../src/services/notificationService");
    app.locals.database = database;
    app.locals.notificationService = createNotificationService({ database });
    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const api = `http://127.0.0.1:${server.address().port}/api`;

    async function perform(method, endpoint, payload) {
      const response = await fetch(`${api}${endpoint}`, {
        method,
        headers: payload === undefined ? {} : { "content-type": "application/json" },
        body: payload === undefined ? undefined : JSON.stringify(payload),
      });
      const body = await responseJson(response);
      if (!response.ok) throw new Error(`${method} ${endpoint} returned ${response.status}: ${body.error?.code || "unknown error"}`);
      return body;
    }

    async function benchmark(name, method, endpoint, payloadFactory, concurrency, requestsPerWorker) {
      const count = concurrency * requestsPerWorker;
      const samples = [];
      const errors = [];
      let nextRequest = 0;
      const startedAt = performance.now();

      async function worker(workerId) {
        while (true) {
          const requestIndex = nextRequest++;
          if (requestIndex >= count) return;
          const payload = payloadFactory ? payloadFactory(workerId, requestIndex) : undefined;
          const requestStartedAt = performance.now();
          try {
            await perform(method, endpoint, payload);
            samples.push(performance.now() - requestStartedAt);
          } catch (error) {
            errors.push({ message: error.message, endpoint });
            samples.push(performance.now() - requestStartedAt);
          }
        }
      }

      await Promise.all(Array.from({ length: concurrency }, (_, workerId) => worker(workerId)));
      const elapsedSeconds = (performance.now() - startedAt) / 1000;
      const successful = count - errors.length;
      return {
        endpoint: name,
        method,
        requests: count,
        concurrency,
        average_ms: Number((samples.reduce((sum, value) => sum + value, 0) / samples.length).toFixed(2)),
        p95_ms: Number(percentile(samples, 0.95).toFixed(2)),
        max_ms: Number(Math.max(...samples).toFixed(2)),
        requests_per_second: Number((successful / elapsedSeconds).toFixed(2)),
        error_rate_percent: Number((errors.length / count * 100).toFixed(2)),
        errors: errors.slice(0, 3),
      };
    }

    const readTests = [
      ["event list", "GET", "/events"],
      ["attendee list (10,000 rows)", "GET", "/attendees"],
      ["attendee page (100 rows)", "GET", "/attendees?limit=100&offset=0"],
      ["venue availability", "GET", "/venues/utilization?from=2027-01-01&to=2027-03-31"],
      ["resource utilization", "GET", "/resources/utilization?from=2027-01-01&to=2027-03-31"],
      ["budget list", "GET", "/budgets"],
      ["expense and budget summaries", "GET", "/expenses"],
      ["analytics dashboard", "GET", "/analytics/dashboard"],
      ["attendance forecast", "GET", `/analytics/attendance-forecast/${fixtures.forecastEventId}`],
      ["venue/resource recommendations", "POST", "/optimization/forecast", () => ({ event_id: fixtures.forecastEventId })],
    ];

    const results = [];
    // Warm each request path before measuring its concurrent samples.
    for (const [name, method, endpoint, payloadFactory] of readTests) {
      await perform(method, endpoint, payloadFactory ? payloadFactory(0, 0) : undefined);
      results.push(await benchmark(name, method, endpoint, payloadFactory, READ_CONCURRENCY, READ_REQUESTS_PER_WORKER));
    }

    results.push(await benchmark(
      "attendee registration + notification test transport",
      "POST",
      "/attendees",
      (workerId, requestIndex) => ({
        full_name: `Perf Attendee ${workerId}-${requestIndex}`,
        email: `perf-${workerId}-${requestIndex}@example.test`,
        phone: "+1 555 010 9876",
        event_id: fixtures.forecastEventId,
        category: "General",
        registration_date: "2026-12-01",
      }),
      WRITE_CONCURRENCY,
      WRITE_REQUESTS_PER_WORKER,
    ));
    results.push(await benchmark(
      "budget update",
      "PUT",
      `/budgets/${fixtures.budgetId}`,
      (_workerId, requestIndex) => ({ total_budget: 1_000_000 + requestIndex, currency: "INR" }),
      WRITE_CONCURRENCY,
      WRITE_REQUESTS_PER_WORKER,
    ));
    results.push(await benchmark(
      "expense creation",
      "POST",
      "/expenses",
      (workerId, requestIndex) => ({
        event_id: fixtures.forecastEventId,
        expense_title: `Perf expense ${workerId}-${requestIndex}`,
        category: "Equipment",
        amount: 125,
        expense_date: "2026-12-01",
      }),
      WRITE_CONCURRENCY,
      WRITE_REQUESTS_PER_WORKER,
    ));

    const failedRequests = results.reduce((sum, result) => sum + Math.round(result.requests * result.error_rate_percent / 100), 0);
    const health = await perform("GET", "/health");
    const integrity = database.pragma("integrity_check")[0]?.integrity_check;
    const attendeeTotal = database.prepare("SELECT COUNT(*) AS total FROM attendees").get().total;
    const plans = {
      attendee_list: database.prepare("EXPLAIN QUERY PLAN SELECT a.id,a.registration_id,a.full_name,a.email,a.phone,a.notes,a.event_id,a.category,a.registration_date,a.status,a.created_at,a.updated_at,e.event_name FROM attendees a JOIN events e ON e.id=a.event_id ORDER BY a.id ASC").all().map((row) => row.detail),
      attendee_page: database.prepare("EXPLAIN QUERY PLAN SELECT a.id,a.registration_id,a.full_name,a.email,a.phone,a.notes,a.event_id,a.category,a.registration_date,a.status,a.created_at,a.updated_at,e.event_name FROM attendees a JOIN events e ON e.id=a.event_id ORDER BY a.id ASC LIMIT 100 OFFSET 0").all().map((row) => row.detail),
      attendance_by_date: database.prepare("EXPLAIN QUERY PLAN SELECT registration_date,COUNT(*),SUM(CASE WHEN status='Active' THEN 1 ELSE 0 END),SUM(CASE WHEN status='Cancelled' THEN 1 ELSE 0 END) FROM attendees GROUP BY registration_date ORDER BY registration_date").all().map((row) => row.detail),
    };

    const report = {
      database: "temporary backup of project SQLite database; removed after run",
      synthetic_attendee_rows_seeded: ATTENDEE_FIXTURE_COUNT,
      existing_attendee_rows_in_source_snapshot: attendeeRowsBeforeFixtures,
      attendee_rows_after_registration_load: attendeeTotal,
      concurrent_users_per_read_endpoint: READ_CONCURRENCY,
      requests_per_read_endpoint: READ_CONCURRENCY * READ_REQUESTS_PER_WORKER,
      write_concurrency: WRITE_CONCURRENCY,
      requests_per_write_endpoint: WRITE_CONCURRENCY * WRITE_REQUESTS_PER_WORKER,
      environment: { node: process.version, database_driver: "better-sqlite3", notifications: "Nodemailer JSON test transport" },
      api_results: results,
      total_failed_requests: failedRequests,
      health_after_load: health.database,
      sqlite_integrity_check: integrity,
      query_plans: plans,
    };
    console.log(JSON.stringify(report, null, 2));

    assert.equal(failedRequests, 0, "all measured requests should succeed");
    assert.equal(health.database, "connected");
    assert.equal(integrity, "ok");
    assert.ok(attendeeTotal >= ATTENDEE_FIXTURE_COUNT);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (database?.open) database.close();
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  }
}

function seedPerformanceDatabase(database) {
  const venueInsert = database.prepare("INSERT INTO venues(venue_name,location,capacity,availability_status) VALUES(?,?,?,'Available')");
  const resourceInsert = database.prepare("INSERT INTO resources(resource_name,category,total_quantity,availability_status) VALUES(?,?,?,'Available')");
  const eventInsert = database.prepare("INSERT INTO events(event_name,event_type,event_date,start_time,end_time,venue,expected_attendees,status) VALUES(?,?,?,?,?,?,?,'Planned')");
  const attendeeInsert = database.prepare("INSERT INTO attendees(registration_id,full_name,email,phone,event_id,category,registration_date,status) VALUES(?,?,?,?,?,'General','2026-12-01','Active')");
  const budgetInsert = database.prepare("INSERT INTO budgets(event_id,total_budget,currency) VALUES(?,?,'INR')");
  const expenseInsert = database.prepare("INSERT INTO expenses(event_id,budget_id,expense_title,category,amount,expense_date,approval_status) VALUES(?,?,?,'Equipment',?,'2026-12-01','Pending')");
  const assignmentInsert = database.prepare("INSERT INTO resource_assignments(event_id,resource_id,quantity,status) VALUES(?,?,1,'Assigned')");
  const fixtures = { venueIds: [], resourceIds: [], eventIds: [], forecastEventId: null, budgetId: null };
  const runTag = require("node:crypto").randomUUID().slice(0, 8);
  fixtures.venueNames = Array.from({ length: 4 }, (_, index) => `Perf ${runTag} Venue ${index + 1}`);

  database.transaction(() => {
    for (let index = 0; index < 4; index += 1) {
      fixtures.venueIds.push(Number(venueInsert.run(fixtures.venueNames[index], "Temporary load-test data", 150 + index * 50).lastInsertRowid));
    }
    for (let index = 0; index < 6; index += 1) {
      fixtures.resourceIds.push(Number(resourceInsert.run(`Perf Resource ${index + 1}`, index % 2 ? "Audio" : "Equipment", 100).lastInsertRowid));
    }

    for (let index = 0; index < 30; index += 1) {
      const day = String(index + 1).padStart(2, "0");
      const venueName = fixtures.venueNames[index % fixtures.venueIds.length];
      const inserted = eventInsert.run(`Perf ${runTag} Event ${index + 1}`, index % 2 ? "Workshop" : "Conference", `2027-01-${day}`, "09:00", "12:00", venueName, 50 + index);
      const eventId = Number(inserted.lastInsertRowid);
      fixtures.eventIds.push(eventId);
      if (index === 0) fixtures.forecastEventId = eventId;
      assignmentInsert.run(eventId, fixtures.resourceIds[index % fixtures.resourceIds.length]);
      if (index % 4 === 0) assignmentInsert.run(eventId, fixtures.resourceIds[(index + 1) % fixtures.resourceIds.length]);
      const budget = budgetInsert.run(eventId, 5000 + index * 100);
      if (index === 0) fixtures.budgetId = Number(budget.lastInsertRowid);
      expenseInsert.run(eventId, Number(budget.lastInsertRowid), `Perf expense ${index + 1}`, 250 + index);
    }

    const existingEvent = database.prepare("SELECT id FROM events WHERE id=?").get(fixtures.forecastEventId);
    assert.ok(existingEvent);
    for (let index = 1; index <= ATTENDEE_FIXTURE_COUNT; index += 1) {
      const id = String(index).padStart(6, "0");
      attendeeInsert.run(`PERF-${id}`, `Load Attendee ${id}`, `load-${id}@example.test`, "+1 555 000 0000", fixtures.forecastEventId);
    }
  })();

  return fixtures;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
