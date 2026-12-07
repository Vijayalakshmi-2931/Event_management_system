const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");

const backendRoot = path.resolve(__dirname, "..");
const Database = require(path.join(backendRoot, "node_modules/better-sqlite3"));

test("EventSphere module integration workflows use an isolated SQLite copy", async (t) => {
  const sourcePath = path.join(backendRoot, "data/eventsphere.sqlite");
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "eventsphere-e2e-"));
  const testDatabasePath = path.join(temporaryDirectory, "eventsphere-test.sqlite");

  const source = new Database(sourcePath, { readonly: true, fileMustExist: true });
  try {
    await source.backup(testDatabasePath);
  } finally {
    source.close();
  }

  // Set safe test configuration before loading modules that read environment values.
  process.env.DB_PATH = testDatabasePath;
  process.env.PORT = "3001";
  process.env.NOTIFICATION_MODE = "test";
  process.env.SMTP_ALLOW_DELIVERY = "false";
  process.env.ORGANIZER_EMAIL = "organizer@example.test";

  const { initializeDatabase } = require("../src/config/database");
  const { connection: database } = initializeDatabase();
  const app = require("../src/app");
  const { createNotificationService } = require("../src/services/notificationService");
  app.locals.database = database;
  app.locals.notificationService = createNotificationService({ database });

  const server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const api = `http://127.0.0.1:${server.address().port}/api`;

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    database.close();
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  });

  async function request(method, endpoint, payload, expectedStatus = 200) {
    const response = await fetch(`${api}${endpoint}`, {
      method,
      headers: payload === undefined ? {} : { "content-type": "application/json" },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    });
    let body = {};
    try {
      body = await response.json();
    } catch {
      // A non-JSON response is treated as a test failure below.
    }
    assert.equal(response.status, expectedStatus, `${method} ${endpoint}: ${JSON.stringify(body)}`);
    return { response, body, data: body.data };
  }

  function eventPayload(overrides = {}) {
    return {
      event_name: "E2E Integration Workshop",
      event_type: "E2E Workshop",
      event_date: "2027-01-20",
      start_time: "10:00",
      end_time: "12:00",
      venue: "Unassigned",
      expected_attendees: 40,
      ...overrides,
    };
  }

  let event;
  let blocker;
  let attendee;
  let venue;
  let resource;
  let budget;
  let expense;

  await t.test("health and event create/read/update/delete persist to SQLite", async () => {
    const health = await request("GET", "/health");
    assert.equal(health.body.database, "connected");

    event = (await request("POST", "/events", eventPayload(), 201)).data;
    assert.ok(event.id > 0);
    assert.equal(database.prepare("SELECT event_name FROM events WHERE id=?").get(event.id).event_name, event.event_name);
    assert.equal((await request("GET", `/events/${event.id}`)).data.event_type, "E2E Workshop");

    event = (await request("PUT", `/events/${event.id}`, eventPayload({ event_name: "E2E Updated Workshop", expected_attendees: 45 }))).data;
    assert.equal(event.event_name, "E2E Updated Workshop");
    assert.equal(database.prepare("SELECT expected_attendees FROM events WHERE id=?").get(event.id).expected_attendees, 45);

    const disposable = (await request("POST", "/events", eventPayload({ event_name: "E2E Delete Candidate", event_type: "Delete Candidate" }), 201)).data;
    await request("DELETE", `/events/${disposable.id}`);
    await request("GET", `/events/${disposable.id}`, undefined, 404);

    const sqlPayload = eventPayload({ event_name: "SQL probe '); DROP TABLE events; --" });
    const sqlProbe = (await request("POST", "/events", sqlPayload, 201)).data;
    assert.equal(sqlProbe.event_name, sqlPayload.event_name);
    assert.ok(database.prepare("SELECT id FROM events WHERE id=?").get(sqlProbe.id));
    await request("DELETE", `/events/${sqlProbe.id}`);
  });

  await t.test("attendee registration, update, duplicate protection, and cancellation", async () => {
    attendee = (await request("POST", "/attendees", {
      full_name: "E2E Attendee",
      email: "e2e-attendee@example.test",
      phone: "+1 555 010 1234",
      event_id: event.id,
      category: "General",
      registration_date: "2026-12-01",
    }, 201)).data;
    assert.equal(attendee.status, "Active");
    assert.match(attendee.registration_id, /^ATT-/);
    assert.equal(database.prepare("SELECT COUNT(*) AS n FROM attendees WHERE event_id=?").get(event.id).n, 1);

    const notification = (await request("GET", "/notifications")).data.find((row) => row.related_record_id === attendee.id);
    assert.ok(notification, "registration confirmation notification was recorded");
    assert.equal(notification.delivery_mode, "test");
    assert.equal(notification.delivery_status, "Sent");

    const duplicate = await request("POST", "/attendees", {
      full_name: "Duplicate",
      email: "E2E-ATTENDEE@example.test",
      phone: "+1 555 010 1235",
      event_id: event.id,
      category: "General",
      registration_date: "2026-12-01",
    }, 409);
    assert.equal(duplicate.body.error.code, "DUPLICATE_REGISTRATION");

    const updated = (await request("PUT", `/attendees/${attendee.id}`, {
      full_name: "E2E Attendee Updated",
      email: attendee.email,
      phone: attendee.phone,
      event_id: event.id,
      category: "VIP",
      registration_date: "2026-12-01",
    })).data;
    assert.equal(updated.category, "VIP");
    const cancelled = (await request("DELETE", `/attendees/${attendee.id}`)).data;
    assert.equal(cancelled.status, "Cancelled");
    assert.equal(database.prepare("SELECT COUNT(*) AS n FROM attendees WHERE id=?").get(attendee.id).n, 1);
  });

  await t.test("venue, resource, booking conflict, and schedule confirmation", async () => {
    venue = (await request("POST", "/venues", { venue_name: "E2E Hall", location: "Test site", capacity: 80 }, 201)).data;
    venue = (await request("PUT", `/venues/${venue.id}`, { venue_name: "E2E Hall", location: "Updated test site", capacity: 90, availability_status: "Available" })).data;
    assert.equal(venue.capacity, 90);

    resource = (await request("POST", "/resources", { resource_name: "E2E Projector", category: "Equipment", total_quantity: 1 }, 201)).data;
    resource = (await request("PUT", `/resources/${resource.id}`, { resource_name: "E2E Projector", category: "Equipment", total_quantity: 1, availability_status: "Available" })).data;

    blocker = (await request("POST", "/events", eventPayload({
      event_name: "E2E Booking Blocker",
      event_type: "E2E Blocker",
      venue: venue.venue_name,
    }), 201)).data;
    await request("POST", "/resources/assignments", { event_id: blocker.id, resource_id: resource.id, quantity: 1 }, 201);
    const conflict = await request("POST", "/resources/assignments", { event_id: event.id, resource_id: resource.id, quantity: 1 }, 409);
    assert.equal(conflict.body.error.code, "RESOURCE_OVERBOOKED");

    const recommendations = (await request("POST", "/optimization/recommendations", {
      event_id: event.id,
      date: "2027-01-20",
      start_time: "10:00",
      end_time: "12:00",
      expected_attendees: 45,
      requirements: [{ resource_id: resource.id, quantity: 1 }],
    })).data;
    assert.equal(recommendations.venueRecommendations.find((row) => row.id === venue.id).recommended, false);
    assert.equal(recommendations.resourceRecommendations.find((row) => row.id === resource.id).recommended, false);

    const confirmed = (await request("PUT", `/optimization/${event.id}/confirm`, {
      date: "2027-01-21",
      start_time: "13:00",
      end_time: "15:00",
      venue_id: venue.id,
      expected_attendees: 45,
      resources: [{ resource_id: resource.id, quantity: 1 }],
    })).data;
    assert.equal(confirmed.event.venue, venue.venue_name);
    assert.equal(confirmed.assignments.length, 1);
    assert.equal(database.prepare("SELECT COUNT(*) AS n FROM resource_assignments WHERE event_id=? AND status='Assigned'").get(event.id).n, 1);

    const beforeFailedUpdate = (await request("GET", `/events/${event.id}`)).data;
    const failedTransaction = await request("PUT", `/optimization/${event.id}/confirm`, {
      date: "2027-01-22",
      start_time: "13:00",
      end_time: "15:00",
      venue_id: venue.id,
      expected_attendees: 45,
      resources: [{ resource_id: 999999, quantity: 1 }],
    }, 404);
    assert.equal(failedTransaction.body.error.code, "RESOURCE_NOT_FOUND");
    assert.equal((await request("GET", `/events/${event.id}`)).data.event_date, beforeFailedUpdate.event_date);

    const scheduleCancel = (await request("POST", `/optimization/${event.id}/cancel`, {})).data;
    assert.equal(scheduleCancel.event.venue, "Unassigned");
    assert.equal(scheduleCancel.releasedAssignments, 1);
    assert.equal(database.prepare("SELECT COUNT(*) AS n FROM resource_assignments WHERE event_id=? AND status='Assigned'").get(event.id).n, 0);
  });

  await t.test("budget and expense CRUD, calculations, and approvals", async () => {
    budget = (await request("POST", "/budgets", { event_id: event.id, total_budget: 1000, currency: "INR" }, 201)).data;
    const duplicateBudget = await request("POST", "/budgets", { event_id: event.id, total_budget: 500, currency: "INR" }, 409);
    assert.equal(duplicateBudget.body.error.code, "BUDGET_ALREADY_ASSIGNED");
    budget = (await request("PUT", `/budgets/${budget.id}`, { total_budget: 1200, currency: "INR" })).data;

    expense = (await request("POST", "/expenses", {
      event_id: event.id, expense_title: "E2E equipment", category: "Equipment", amount: 150, expense_date: "2026-12-01",
    }, 201)).data;
    const revised = await request("PUT", `/expenses/${expense.id}`, {
      event_id: event.id, expense_title: "E2E equipment revised", category: "Equipment", amount: 200, expense_date: "2026-12-01",
    });
    assert.equal(revised.body.budget_summary.total_expenses, 200);
    let summary = (await request("GET", "/analytics/dashboard")).data.budget_utilization.find((row) => row.event_id === event.id);
    assert.equal(Number(summary.remaining_budget), 1000);
    assert.equal(Number(summary.budget_utilization_percentage), 16.67);

    const approved = (await request("PUT", `/expenses/${expense.id}/approve`, { approved_by: "E2E Tester", approval_remarks: "Test approval" })).data;
    assert.equal(approved.approval_status, "Approved");
    const rejectedExpense = (await request("POST", "/expenses", {
      event_id: event.id, expense_title: "E2E rejection", category: "Catering", amount: 50, expense_date: "2026-12-01",
    }, 201)).data;
    const rejected = await request("PUT", `/expenses/${rejectedExpense.id}/reject`, { approved_by: "E2E Tester", approval_remarks: "Test rejection" });
    assert.equal(rejected.data.approval_status, "Rejected");
    assert.equal(rejected.body.notification.delivery_mode, "test");
    assert.ok((await request("GET", "/notifications")).data.some((row) => row.related_record_id === expense.id && row.notification_type === "expense_approval"));
    assert.ok((await request("GET", "/notifications")).data.some((row) => row.related_record_id === rejectedExpense.id && row.notification_type === "expense_rejection"));

    await request("DELETE", `/expenses/${rejectedExpense.id}`);
    assert.equal(database.prepare("SELECT COUNT(*) AS n FROM expenses WHERE id=?").get(rejectedExpense.id).n, 0);
    await request("DELETE", `/expenses/${expense.id}`);
    summary = (await request("GET", "/analytics/dashboard")).data.budget_utilization.find((row) => row.event_id === event.id);
    assert.equal(Number(summary.total_expenses), 0);
  });

  await t.test("sponsorship CRUD and revenue summary", async () => {
    const sponsor = (await request("POST", "/sponsorships", {
      event_id: event.id, sponsor_name: "E2E Sponsor", contact_person: "Casey QA", email: "casey@example.test", phone: "+1 555 010 2345",
      sponsorship_category: "Gold", sponsorship_amount: 2500, payment_status: "Pledged", description: "Temporary test record",
    }, 201)).data;
    const updated = await request("PUT", `/sponsorships/${sponsor.id}`, {
      event_id: event.id, sponsor_name: "E2E Sponsor Updated", contact_person: "Casey QA", email: "casey@example.test", phone: "+1 555 010 2345",
      sponsorship_category: "Gold", sponsorship_amount: 3000, payment_status: "Paid", description: "Updated temporary test record",
    });
    assert.equal(updated.data.sponsorship_amount, 3000, JSON.stringify(updated.body));
    assert.equal(updated.body.event_summary.total_sponsorship_revenue_received, 3000);
    await request("DELETE", `/sponsorships/${sponsor.id}`);
    assert.equal(database.prepare("SELECT COUNT(*) AS n FROM sponsorships WHERE id=?").get(sponsor.id).n, 0);
  });

  await t.test("analytics, attendee reports data, forecasts, and input validation", async () => {
    const dashboard = (await request("GET", "/analytics/dashboard")).data;
    const sqlEventCount = database.prepare("SELECT COUNT(*) AS n FROM events").get().n;
    const sqlAttendeeCount = database.prepare("SELECT COUNT(*) AS n FROM attendees").get().n;
    assert.equal(dashboard.summary.total_events, sqlEventCount);
    assert.equal(dashboard.summary.total_registered_attendees, sqlAttendeeCount);
    const attendeeRows = (await request("GET", "/attendees")).data.filter((row) => row.event_id === event.id);
    assert.equal(attendeeRows.length, 1);
    assert.equal(attendeeRows[0].status, "Cancelled");
    const firstPage = await request("GET", "/attendees?limit=1&offset=0");
    assert.equal(firstPage.data.length, 1);
    assert.equal(firstPage.body.meta.total, database.prepare("SELECT COUNT(*) AS n FROM attendees").get().n);
    await request("GET", "/attendees?limit=501", undefined, 400);
    await request("GET", "/attendees?limit=1%20OR%201=1", undefined, 400);

    const forecast = (await request("GET", `/analytics/attendance-forecast/${event.id}`)).data;
    assert.equal(forecast.forecast.estimated_attendees, 45);
    assert.equal(forecast.forecast.confidence, "insufficient_historical_data");
    assert.equal(forecast.forecast.historical_data.actual_attendance_available, false);

    const requirementForecast = (await request("POST", "/optimization/forecast", {
      event_id: event.id,
      date: "2027-01-23",
      attendee_forecast_override: 45,
      requirements: [{ resource_id: resource.id, quantity: 1 }],
    })).data;
    assert.equal(requirementForecast.venue_capacity_requirement.minimum_capacity, 45);
    assert.equal(requirementForecast.assignment_requires_organizer_confirmation, true);

    const invalidDate = await request("POST", "/events", eventPayload({ event_date: "not-a-date" }), 400);
    assert.equal(invalidDate.body.error.code, "VALIDATION_ERROR");
    await request("GET", "/venues/utilization?from=2027-02-02&to=2027-01-01", undefined, 400);
    await request("GET", "/analytics/attendance-forecast/999999", undefined, 404);
  });

  await t.test("vendor API is absent", async () => {
    const response = await request("GET", "/vendors", undefined, 404);
    assert.equal(response.body.error.code, "NOT_FOUND");
  });
  await t.test("vendor CRUD and event assignment", { skip: "Vendor management is browser/localStorage-backed and has no backend route." }, async () => {});
  await t.test("ticket QR generation and verification", { skip: "Tickets and check-in are browser/localStorage flows; no ticket API route exists." }, async () => {});
  await t.test("filtered PDF and CSV downloads", { skip: "Exports require browser execution and were not exercised by the API suite." }, async () => {});
});
