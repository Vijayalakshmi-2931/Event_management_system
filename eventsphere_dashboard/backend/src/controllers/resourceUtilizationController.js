const { matchedData } = require("express-validator");

function database(req) { return req.app.locals.database; }
function httpError(status, code, message) { const error = new Error(message); error.status = status; error.code = code; return error; }
function timeMinutes(value) { const [hours, minutes] = value.split(":").map(Number); return hours * 60 + minutes; }
function overlaps(a, b) { return a.event_date === b.event_date && a.start_time < b.end_time && b.start_time < a.end_time; }
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function validTime(value) {
  if (typeof value !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return false;
  return true;
}
function validBooking(event) {
  return validDate(event.event_date) && validTime(event.start_time) && validTime(event.end_time) && event.end_time > event.start_time;
}
function rangePredicate(from, to, prefix = "") {
  const clauses = [];
  const params = {};
  if (from) { clauses.push(`${prefix}event_date >= @from`); params.from = from; }
  if (to) { clauses.push(`${prefix}event_date <= @to`); params.to = to; }
  return { sql: clauses.length ? ` AND ${clauses.join(" AND ")}` : "", params };
}

function listVenues(req, res) {
  const db = database(req);
  const { from, to } = matchedData(req, { locations: ["query"] });
  const range = rangePredicate(from, to, "e.");
  const venues = db.prepare(`SELECT id, venue_name, location, capacity, availability_status FROM venues ORDER BY venue_name`).all();
  const events = db.prepare(`SELECT e.id AS event_id,e.event_name,e.event_date,e.start_time,e.end_time,e.venue,e.expected_attendees,v.id AS venue_id,v.capacity AS venue_capacity FROM events e LEFT JOIN venues v ON v.venue_name=e.venue COLLATE NOCASE WHERE e.status<>'Cancelled'${range.sql} ORDER BY e.event_date,e.start_time,e.id`).all(range.params);
  const invalidBookingCount = events.filter((event) => event.venue_id && !validBooking(event)).length;
  const booked = events.filter((event) => event.venue_id && validBooking(event));
  const data = venues.map((venue) => {
    const bookings = booked.filter((event) => event.venue_id === venue.id);
    const conflicts = [];
    for (let left = 0; left < bookings.length; left += 1) for (let right = left + 1; right < bookings.length; right += 1) {
      if (overlaps(bookings[left], bookings[right])) conflicts.push({ firstEventId: bookings[left].event_id, secondEventId: bookings[right].event_id, date: bookings[left].event_date, overlapStart: bookings[left].start_time > bookings[right].start_time ? bookings[left].start_time : bookings[right].start_time, overlapEnd: bookings[left].end_time < bookings[right].end_time ? bookings[left].end_time : bookings[right].end_time });
    }
    const capacityBreaches = bookings.filter((event) => event.expected_attendees > venue.capacity).map((event) => ({ eventId: event.event_id, eventName: event.event_name, expectedAttendees: event.expected_attendees, capacity: venue.capacity, date: event.event_date }));
    const windowDays = from && to ? Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1 : null;
    // Merge same-day occupied intervals so overlapping bookings never inflate venue utilization.
    const intervalsByDay = new Map();
    bookings.forEach((event) => { if (!intervalsByDay.has(event.event_date)) intervalsByDay.set(event.event_date, []); intervalsByDay.get(event.event_date).push([timeMinutes(event.start_time), timeMinutes(event.end_time)]); });
    const bookedMinutes = [...intervalsByDay.values()].reduce((total, intervals) => {
      intervals.sort((a, b) => a[0] - b[0]); let start = null, end = null, sum = 0;
      intervals.forEach(([nextStart, nextEnd]) => { if (start === null) { start = nextStart; end = nextEnd; } else if (nextStart <= end) end = Math.max(end, nextEnd); else { sum += end - start; start = nextStart; end = nextEnd; } });
      return total + sum + (start === null ? 0 : end - start);
    }, 0);
    const utilizationDenominator = windowDays ? windowDays * 1440 : [...intervalsByDay.keys()].length * 1440;
    return { ...venue, bookingCount: bookings.length, bookings: bookings.map(({ venue_id, venue_capacity, ...event }) => event), utilizationPercent: utilizationDenominator ? Number((bookedMinutes / utilizationDenominator * 100).toFixed(2)) : 0, bookedMinutes, available: venue.availability_status === "Available" && conflicts.length === 0 && capacityBreaches.length === 0, conflicts, overbooked: conflicts.length > 0 || capacityBreaches.length > 0, capacityBreaches };
  });
  return res.status(200).json({ data, meta: { from: from || null, to: to || null, utilizationBasis: "Union of booked event minutes divided by 1,440 calendar minutes per day; overlapping venue bookings are counted once.", unregisteredEventVenueCount: events.filter((event) => typeof event.venue === "string" && event.venue.trim() && event.venue.toLowerCase() !== "unassigned" && !event.venue_id).length, invalidBookingCount } });
}

function listResources(req, res) {
  const db = database(req);
  const { from, to } = matchedData(req, { locations: ["query"] });
  const range = rangePredicate(from, to, "e.");
  const resources = db.prepare("SELECT id,resource_name,category,total_quantity,availability_status FROM resources ORDER BY resource_name").all();
  const allAssignments = db.prepare(`SELECT a.id AS assignment_id,a.event_id,a.resource_id,a.quantity,a.status,e.event_name,e.event_date,e.start_time,e.end_time FROM resource_assignments a JOIN events e ON e.id=a.event_id WHERE a.status='Assigned' AND e.status<>'Cancelled'${range.sql} ORDER BY e.event_date,e.start_time,a.id`).all(range.params);
  const invalidAssignmentCount = allAssignments.filter((assignment) => !validBooking(assignment)).length;
  const assignments = allAssignments.filter(validBooking);
  const data = resources.map((resource) => {
    const bookings = assignments.filter((row) => row.resource_id === resource.id);
    let peakAssignedQuantity = 0;
    const conflicts = [];
    const byDay = new Map();
    bookings.forEach((booking) => { if (!byDay.has(booking.event_date)) byDay.set(booking.event_date, []); byDay.get(booking.event_date).push(booking); });
    byDay.forEach((rows, date) => {
      const points = [...new Set(rows.flatMap((row) => [timeMinutes(row.start_time), timeMinutes(row.end_time)]))].sort((a, b) => a - b);
      points.slice(0, -1).forEach((point, pointIndex) => {
        const concurrent = rows.filter((row) => timeMinutes(row.start_time) <= point && timeMinutes(row.end_time) > point);
        const quantity = concurrent.reduce((sum, row) => sum + row.quantity, 0);
        peakAssignedQuantity = Math.max(peakAssignedQuantity, quantity);
        const end = points[pointIndex + 1];
        if (quantity > resource.total_quantity && end > point) conflicts.push({ date, startTime: `${String(Math.floor(point / 60)).padStart(2, "0")}:${String(point % 60).padStart(2, "0")}`, endTime: `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`, assignedQuantity: quantity, totalQuantity: resource.total_quantity, assignmentIds: concurrent.map((row) => row.assignment_id), eventIds: [...new Set(concurrent.map((row) => row.event_id))] });
      });
    });
    const assignedQuantity = bookings.reduce((sum, row) => sum + row.quantity, 0);
    return { ...resource, bookingCount: bookings.length, assignments: bookings, assignedQuantity, peakAssignedQuantity, unused: bookings.length === 0, availableQuantityAtPeak: Math.max(0, resource.total_quantity - peakAssignedQuantity), utilizationPercent: resource.total_quantity ? Number((peakAssignedQuantity / resource.total_quantity * 100).toFixed(2)) : 0, available: resource.availability_status === "Available" && peakAssignedQuantity < resource.total_quantity, overbooked: conflicts.length > 0, conflicts };
  });
  return res.status(200).json({ data, meta: { from: from || null, to: to || null, utilizationBasis: "Peak simultaneous assigned quantity divided by total inventory; overlapping assignments are summed only at the same time.", totalResources: data.length, assignedResources: data.filter((item) => !item.unused).length, unusedResources: data.filter((item) => item.unused).length, overbookedResources: data.filter((item) => item.overbooked).length, invalidAssignmentCount } });
}

function listAssignments(req, res) {
  const { from, to } = matchedData(req, { locations: ["query"] });
  const range = rangePredicate(from, to, "e.");
  const data = database(req).prepare(`SELECT a.id AS assignment_id,a.status,a.quantity,r.id AS resource_id,r.resource_name,r.category,e.id AS event_id,e.event_name,e.event_date,e.start_time,e.end_time,e.venue FROM resource_assignments a JOIN resources r ON r.id=a.resource_id JOIN events e ON e.id=a.event_id WHERE 1=1${range.sql} ORDER BY e.event_date,e.start_time,a.id`).all(range.params);
  return res.status(200).json({ data, meta: { from: from || null, to: to || null, total: data.length } });
}

function createVenue(req, res, next) {
  const body = matchedData(req, { locations: ["body"] });
  const db = database(req);
  try {
    const result = db.prepare("INSERT INTO venues (venue_name,location,capacity,availability_status) VALUES (@venue_name,@location,@capacity,@availability_status)").run({ location: "", availability_status: "Available", ...body });
    return res.status(201).json({ data: db.prepare("SELECT id,venue_name,location,capacity,availability_status FROM venues WHERE id=?").get(result.lastInsertRowid) });
  } catch (error) { if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return next(httpError(409, "VENUE_EXISTS", "A venue with this name already exists.")); return next(error); }
}

function createResource(req, res, next) {
  const body = matchedData(req, { locations: ["body"] });
  const db = database(req);
  try {
    const result = db.prepare("INSERT INTO resources (resource_name,category,total_quantity,availability_status) VALUES (@resource_name,@category,@total_quantity,@availability_status)").run({ availability_status: "Available", ...body });
    return res.status(201).json({ data: db.prepare("SELECT id,resource_name,category,total_quantity,availability_status FROM resources WHERE id=?").get(result.lastInsertRowid) });
  } catch (error) { if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return next(httpError(409, "RESOURCE_EXISTS", "A resource with this name already exists.")); return next(error); }
}

function updateVenue(req, res, next) {
  const id = Number(req.params.id), body = matchedData(req, { locations: ["body"] }), db = database(req);
  const existing = db.prepare("SELECT id,venue_name FROM venues WHERE id=?").get(id);
  if (!existing) return next(httpError(404, "VENUE_NOT_FOUND", `Venue ${id} was not found.`));
  const overCapacity = db.prepare("SELECT id,event_name,expected_attendees FROM events WHERE venue=? COLLATE NOCASE AND status NOT IN ('Cancelled','Completed') AND expected_attendees>? LIMIT 1").get(existing.venue_name, body.capacity);
  if (overCapacity) return next(httpError(409, "VENUE_CAPACITY_EXCEEDED", `${overCapacity.event_name} expects ${overCapacity.expected_attendees} attendees, above the new venue capacity.`));
  try {
    db.transaction(() => {
      db.prepare("UPDATE venues SET venue_name=@venue_name,location=@location,capacity=@capacity,availability_status=@availability_status,updated_at=CURRENT_TIMESTAMP WHERE id=@id").run({ ...body, id });
      if (existing.venue_name.toLowerCase() !== body.venue_name.toLowerCase()) db.prepare("UPDATE events SET venue=@venue_name,updated_at=CURRENT_TIMESTAMP WHERE venue=? COLLATE NOCASE").run(existing.venue_name);
    })();
    return res.status(200).json({ data: db.prepare("SELECT id,venue_name,location,capacity,availability_status FROM venues WHERE id=?").get(id) });
  } catch (error) { if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return next(httpError(409, "VENUE_EXISTS", "A venue with this name already exists.")); return next(error); }
}

function deleteVenue(req, res, next) {
  const id = Number(req.params.id), db = database(req);
  const venue = db.prepare("SELECT id,venue_name FROM venues WHERE id=?").get(id);
  if (!venue) return next(httpError(404, "VENUE_NOT_FOUND", `Venue ${id} was not found.`));
  const references = db.prepare("SELECT id,event_name FROM events WHERE venue=? COLLATE NOCASE LIMIT 1").get(venue.venue_name);
  if (references) return next(httpError(409, "VENUE_HAS_EVENTS", `${venue.venue_name} is referenced by event ${references.event_name}; keep the venue record for historical consistency.`));
  db.prepare("DELETE FROM venues WHERE id=?").run(id);
  return res.status(200).json({ data: { id, deleted: true } });
}

function updateResource(req, res, next) {
  const id = Number(req.params.id), body = matchedData(req, { locations: ["body"] }), db = database(req);
  const resource = db.prepare("SELECT id,resource_name FROM resources WHERE id=?").get(id);
  if (!resource) return next(httpError(404, "RESOURCE_NOT_FOUND", `Resource ${id} was not found.`));
  const overAllocated = db.prepare("SELECT SUM(a.quantity) AS assigned_quantity,e.event_name FROM resource_assignments a JOIN events e ON e.id=a.event_id WHERE a.resource_id=? AND a.status='Assigned' AND e.status NOT IN ('Cancelled','Completed') GROUP BY e.id HAVING SUM(a.quantity)>? LIMIT 1").get(id, body.total_quantity);
  if (overAllocated) return next(httpError(409, "RESOURCE_QUANTITY_TOO_LOW", `${overAllocated.event_name} has ${overAllocated.assigned_quantity} assigned units; increase inventory or revise its assignment first.`));
  try {
    db.prepare("UPDATE resources SET resource_name=@resource_name,category=@category,total_quantity=@total_quantity,availability_status=@availability_status,updated_at=CURRENT_TIMESTAMP WHERE id=@id").run({ ...body, id });
    return res.status(200).json({ data: db.prepare("SELECT id,resource_name,category,total_quantity,availability_status FROM resources WHERE id=?").get(id) });
  } catch (error) { if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return next(httpError(409, "RESOURCE_EXISTS", "A resource with this name already exists.")); return next(error); }
}

function deleteResource(req, res, next) {
  const id = Number(req.params.id), db = database(req);
  const resource = db.prepare("SELECT id,resource_name FROM resources WHERE id=?").get(id);
  if (!resource) return next(httpError(404, "RESOURCE_NOT_FOUND", `Resource ${id} was not found.`));
  if (db.prepare("SELECT id FROM resource_assignments WHERE resource_id=? LIMIT 1").get(id)) return next(httpError(409, "RESOURCE_HAS_ASSIGNMENT_HISTORY", `${resource.resource_name} has assignment history and cannot be deleted.`));
  db.prepare("DELETE FROM resources WHERE id=?").run(id);
  return res.status(200).json({ data: { id, deleted: true } });
}

function updateAvailability(db, table, id, status) {
  const allowed = { venues: ["venue_name", "capacity"], resources: ["resource_name", "total_quantity"] };
  if (!allowed[table]) throw httpError(500, "INVALID_AVAILABILITY_TARGET", "Availability target is invalid.");
  const current = db.prepare(`SELECT id,availability_status,${allowed[table].join(",")} FROM ${table} WHERE id=?`).get(id);
  if (!current) throw httpError(404, table === "venues" ? "VENUE_NOT_FOUND" : "RESOURCE_NOT_FOUND", `${table === "venues" ? "Venue" : "Resource"} ${id} was not found.`);
  db.prepare(`UPDATE ${table} SET availability_status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(status, id);
  return db.prepare(`SELECT id,${allowed[table].join(",")},availability_status FROM ${table} WHERE id=?`).get(id);
}

function setResourceAvailability(req, res, next) {
  const db = database(req); const id = Number(req.params.id); const { availability_status } = matchedData(req, { locations: ["body"] });
  try { return res.status(200).json({ data: updateAvailability(db, "resources", id, availability_status) }); } catch (error) { return next(error); }
}

function setVenueAvailability(req, res, next) {
  const db = database(req); const id = Number(req.params.id); const { availability_status } = matchedData(req, { locations: ["body"] });
  try { return res.status(200).json({ data: updateAvailability(db, "venues", id, availability_status) }); } catch (error) { return next(error); }
}

function createAssignment(req, res, next) {
  const { event_id, resource_id, quantity } = matchedData(req, { locations: ["body"] });
  const db = database(req);
  try {
    const created = db.transaction(() => {
      const event = db.prepare("SELECT id,event_name,event_date,start_time,end_time,venue,expected_attendees,status FROM events WHERE id=?").get(event_id);
      if (!event) throw httpError(404, "EVENT_NOT_FOUND", `Event ${event_id} was not found.`);
      if (event.status === "Cancelled" || event.status === "Completed") throw httpError(409, "EVENT_NOT_ACTIVE", "A cancelled or completed event cannot receive a resource assignment.");
      if (!validBooking(event)) throw httpError(409, "EVENT_SCHEDULE_INVALID", "The event has an invalid date or time and cannot receive a resource assignment.");
      const resource = db.prepare("SELECT id,resource_name,total_quantity,availability_status FROM resources WHERE id=?").get(resource_id);
      if (!resource) throw httpError(404, "RESOURCE_NOT_FOUND", `Resource ${resource_id} was not found.`);
      if (resource.availability_status !== "Available") throw httpError(409, "RESOURCE_UNAVAILABLE", "The selected resource is marked unavailable.");
      const overlapping = db.prepare(`SELECT a.id,a.quantity,e.id AS event_id,e.event_name,e.event_date,e.start_time,e.end_time FROM resource_assignments a JOIN events e ON e.id=a.event_id WHERE a.resource_id=? AND a.status='Assigned' AND e.status NOT IN ('Cancelled','Completed') AND e.event_date=? AND e.start_time < ? AND e.end_time > ?`).all(resource_id, event.event_date, event.end_time, event.start_time).filter((row) => validTime(row.start_time) && validTime(row.end_time) && row.end_time > row.start_time);
      const points = [timeMinutes(event.start_time), ...overlapping.map((row) => Math.max(timeMinutes(event.start_time), timeMinutes(row.start_time)))];
      const peak = Math.max(0, ...points.map((point) => overlapping.filter((row) => timeMinutes(row.start_time) <= point && timeMinutes(row.end_time) > point).reduce((sum, row) => sum + row.quantity, 0)));
      if (peak + quantity > resource.total_quantity) throw httpError(409, "RESOURCE_OVERBOOKED", `${resource.resource_name} has only ${Math.max(0, resource.total_quantity - peak)} units available during this event.`);
      const result = db.prepare("INSERT INTO resource_assignments (event_id,resource_id,quantity) VALUES (?,?,?)").run(event_id, resource_id, quantity);
      return { assignmentId: Number(result.lastInsertRowid), event, resource, quantity, status: "Assigned" };
    })();
    return res.status(201).json({ data: created });
  } catch (error) { return next(error); }
}

function updateAssignment(req, res, next) {
  const id = Number(req.params.id), { event_id, resource_id, quantity } = matchedData(req, { locations: ["body"] }), db = database(req);
  try {
    const result = db.transaction(() => {
      const previous = db.prepare("SELECT id FROM resource_assignments WHERE id=?").get(id);
      if (!previous) throw httpError(404, "ASSIGNMENT_NOT_FOUND", `Assignment ${id} was not found.`);
      const event = db.prepare("SELECT id,event_name,event_date,start_time,end_time,status FROM events WHERE id=?").get(event_id);
      if (!event) throw httpError(404, "EVENT_NOT_FOUND", `Event ${event_id} was not found.`);
      if (event.status === "Cancelled" || event.status === "Completed") throw httpError(409, "EVENT_NOT_ACTIVE", "A cancelled or completed event cannot receive a resource assignment.");
      if (!validBooking(event)) throw httpError(409, "EVENT_SCHEDULE_INVALID", "The event has an invalid date or time and cannot receive a resource assignment.");
      const resource = db.prepare("SELECT id,resource_name,total_quantity,availability_status FROM resources WHERE id=?").get(resource_id);
      if (!resource) throw httpError(404, "RESOURCE_NOT_FOUND", `Resource ${resource_id} was not found.`);
      if (resource.availability_status !== "Available") throw httpError(409, "RESOURCE_UNAVAILABLE", "The selected resource is marked unavailable.");
      const overlapping = db.prepare("SELECT a.id,a.quantity,e.start_time,e.end_time FROM resource_assignments a JOIN events e ON e.id=a.event_id WHERE a.resource_id=? AND a.id<>? AND a.status='Assigned' AND e.event_date=? AND e.start_time<? AND e.end_time>? AND e.status<>'Cancelled'").all(resource_id, id, event.event_date, event.end_time, event.start_time).filter((row) => validTime(row.start_time) && validTime(row.end_time) && row.end_time > row.start_time);
      const points = [timeMinutes(event.start_time), ...overlapping.map((row) => Math.max(timeMinutes(event.start_time), timeMinutes(row.start_time)))];
      const peak = Math.max(0, ...points.map((point) => overlapping.filter((row) => timeMinutes(row.start_time) <= point && timeMinutes(row.end_time) > point).reduce((sum, row) => sum + row.quantity, 0)));
      if (peak + quantity > resource.total_quantity) throw httpError(409, "RESOURCE_OVERBOOKED", `${resource.resource_name} has only ${Math.max(0, resource.total_quantity - peak)} units available during this event.`);
      db.prepare("UPDATE resource_assignments SET event_id=?,resource_id=?,quantity=?,status='Assigned' WHERE id=?").run(event_id, resource_id, quantity, id);
      return { assignmentId: id, eventId: event_id, resourceId: resource_id, quantity, status: "Assigned" };
    })();
    return res.status(200).json({ data: result });
  } catch (error) { return next(error); }
}

function cancelAssignment(req, res, next) {
  const db = database(req);
  const id = Number(req.params.id);
  try {
    const result = db.transaction(() => {
      const assignment = db.prepare("SELECT id FROM resource_assignments WHERE id=?").get(id);
      if (!assignment) throw httpError(404, "ASSIGNMENT_NOT_FOUND", `Assignment ${id} was not found.`);
      db.prepare("UPDATE resource_assignments SET status='Cancelled' WHERE id=?").run(id);
      return { assignmentId: id, status: "Cancelled" };
    })();
    return res.status(200).json({ data: result });
  } catch (error) { return next(error); }
}

module.exports = { listVenues, listResources, listAssignments, createVenue, createResource, updateVenue, deleteVenue, updateResource, deleteResource, createAssignment, updateAssignment, cancelAssignment, setResourceAvailability, setVenueAvailability };
