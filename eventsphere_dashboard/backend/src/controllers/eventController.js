const { matchedData } = require("express-validator");

const eventFields = `
  id,
  event_name,
  event_type,
  event_date,
  start_time,
  end_time,
  venue,
  expected_attendees,
  status,
  created_at,
  updated_at
`;

function getDatabase(req) {
  return req.app.locals.database;
}

function getEventOr404(database, id, next) {
  const event = database.prepare(`SELECT ${eventFields} FROM events WHERE id = ?`).get(id);
  if (!event) {
    const error = new Error(`Event ${id} was not found.`);
    error.status = 404;
    error.code = "EVENT_NOT_FOUND";
    next(error);
    return null;
  }
  return event;
}

function listEvents(req, res) {
  const events = getDatabase(req).prepare(`SELECT ${eventFields} FROM events ORDER BY id ASC`).all();
  return res.status(200).json({ data: events });
}

function getEvent(req, res, next) {
  const id = Number(req.params.id);
  const event = getEventOr404(getDatabase(req), id, next);
  if (!event) return undefined;
  return res.status(200).json({ data: event });
}

function createEvent(req, res) {
  const event = matchedData(req, { locations: ["body"] });
  const database = getDatabase(req);
  const result = database.prepare(`
    INSERT INTO events (
      event_name, event_type, event_date, start_time, end_time, venue, expected_attendees, status
    ) VALUES (
      @event_name, @event_type, @event_date, @start_time, @end_time, @venue, @expected_attendees, @status
    )
  `).run({ ...event, status: event.status || "Planned" });
  const created = database.prepare(`SELECT ${eventFields} FROM events WHERE id = ?`).get(result.lastInsertRowid);
  return res.status(201).json({ data: created });
}

function updateEvent(req, res, next) {
  const id = Number(req.params.id);
  const database = getDatabase(req);
  const existing = getEventOr404(database, id, next);
  if (!existing) return undefined;

  const event = matchedData(req, { locations: ["body"] });
  database.transaction(() => {
    const status = event.status || existing.status;
    database.prepare(`
      UPDATE events
      SET event_name = @event_name,
          event_type = @event_type,
          event_date = @event_date,
          start_time = @start_time,
          end_time = @end_time,
          venue = @venue,
          expected_attendees = @expected_attendees,
          status = @status,
          updated_at = @updated_at
      WHERE id = @id
    `).run({ ...event, status, id, updated_at: new Date().toISOString() });
    if (status === "Cancelled") {
      database.prepare("UPDATE resource_assignments SET status='Cancelled' WHERE event_id=? AND status='Assigned'").run(id);
    }
  })();

  const updated = database.prepare(`SELECT ${eventFields} FROM events WHERE id = ?`).get(id);
  return res.status(200).json({ data: updated });
}

function cancelEvent(req, res, next) {
  const id = Number(req.params.id);
  const database = getDatabase(req);
  const event = database.prepare(`SELECT ${eventFields} FROM events WHERE id=?`).get(id);
  if (!event) return next(Object.assign(new Error(`Event ${id} was not found.`), { status: 404, code: "EVENT_NOT_FOUND" }));
  try {
    const cancelled = database.transaction(() => {
      database.prepare("UPDATE events SET status='Cancelled',updated_at=? WHERE id=?").run(new Date().toISOString(), id);
      database.prepare("UPDATE resource_assignments SET status='Cancelled' WHERE event_id=? AND status='Assigned'").run(id);
      return database.prepare(`SELECT ${eventFields} FROM events WHERE id=?`).get(id);
    })();
    return res.status(200).json({ data: cancelled, message: "Event cancelled; registration and financial history were retained." });
  } catch (error) { return next(error); }
}

function deleteEvent(req, res, next) {
  const id = Number(req.params.id);
  const database = getDatabase(req);
  if (!getEventOr404(database, id, next)) return undefined;

  database.prepare("DELETE FROM events WHERE id = ?").run(id);
  return res.status(200).json({ data: { id, deleted: true } });
}

module.exports = { listEvents, getEvent, createEvent, updateEvent, cancelEvent, deleteEvent };
