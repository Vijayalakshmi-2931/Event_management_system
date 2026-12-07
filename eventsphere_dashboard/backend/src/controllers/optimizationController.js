const { matchedData } = require("express-validator");

function dbOf(req) { return req.app.locals.database; }
function httpError(status, code, message) { const error = new Error(message); error.status = status; error.code = code; return error; }
function minutes(value) { const [hour, minute] = value.split(":").map(Number); return hour * 60 + minute; }
function validEventTime(date, start, end) { return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && validDate(date) && validTime(start) && validTime(end) && end > start; }
function validDate(value) { const parsed = new Date(`${value}T00:00:00.000Z`); return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value; }
function validTime(value) { return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value); }
function overlaps(row, date, start, end) { return row.event_date === date && row.start_time < end && row.end_time > start; }

function buildRecommendations(db, { event_id, date, start_time, end_time, expected_attendees, requirements = [] }) {
  if (!validEventTime(date, start_time, end_time)) throw httpError(400, "INVALID_SCHEDULE", "Enter a valid event date and a start/end time in HH:mm format.");
  const event = db.prepare("SELECT id,event_name,event_type,event_date,start_time,end_time,venue,expected_attendees,status FROM events WHERE id=?").get(event_id);
  if (!event) throw httpError(404, "EVENT_NOT_FOUND", `Event ${event_id} was not found in the backend.`);
  if (event.status === "Cancelled" || event.status === "Completed") throw httpError(409, "EVENT_NOT_ACTIVE", "Recommendations are available only for active or upcoming events.");

  const venues = db.prepare("SELECT id,venue_name,location,capacity,availability_status FROM venues ORDER BY venue_name").all();
  const eventRows = db.prepare("SELECT id AS event_id,event_name,event_date,start_time,end_time,venue,expected_attendees FROM events WHERE event_date=? AND status NOT IN ('Cancelled','Completed')").all(date);
  const venueRecommendations = venues.map((venue) => {
    const bookings = eventRows.filter((row) => row.event_id !== event_id && String(row.venue || "").toLowerCase() === venue.venue_name.toLowerCase() && validTime(row.start_time) && validTime(row.end_time) && row.start_time < row.end_time);
    const conflicts = bookings.filter((row) => overlaps(row, date, start_time, end_time)).map((row) => ({ eventId: row.event_id, eventName: row.event_name, date: row.event_date, startTime: row.start_time, endTime: row.end_time }));
    const capacityMatch = venue.capacity >= expected_attendees;
    const recommended = venue.availability_status === "Available" && capacityMatch && conflicts.length === 0;
    const reason = venue.availability_status !== "Available" ? "Venue is marked unavailable." : !capacityMatch ? `Capacity ${venue.capacity} is below the ${expected_attendees} expected attendees.` : conflicts.length ? `Conflicts with ${conflicts.map((item) => `${item.eventName} (${item.startTime}–${item.endTime})`).join(", ")}.` : `Fits ${expected_attendees} attendees and has no booking conflict for this time.`;
    return { ...venue, recommended, reason, conflicts, capacityMatch, capacitySurplus: venue.capacity - expected_attendees };
  }).sort((a, b) => Number(b.recommended) - Number(a.recommended) || a.capacitySurplus - b.capacitySurplus || a.venue_name.localeCompare(b.venue_name));

  const resources = db.prepare("SELECT id,resource_name,category,total_quantity,availability_status FROM resources ORDER BY resource_name").all();
  const resourcesById = new Map(resources.map((item) => [item.id, item]));
  const requirementsById = new Map();
  for (const requirement of requirements) {
    const resourceId = Number(requirement.resource_id), quantity = Number(requirement.quantity);
    if (!resourcesById.has(resourceId)) throw httpError(404, "RESOURCE_NOT_FOUND", `Resource ${resourceId} was not found.`);
    requirementsById.set(resourceId, quantity);
  }
  const assignments = db.prepare(`SELECT a.id AS assignment_id,a.event_id,a.resource_id,a.quantity,e.event_name,e.event_date,e.start_time,e.end_time FROM resource_assignments a JOIN events e ON e.id=a.event_id WHERE a.status='Assigned' AND e.status NOT IN ('Cancelled','Completed') AND e.event_date=?`).all(date);
  const allAssignmentCounts = new Map(db.prepare("SELECT a.resource_id,COUNT(*) AS n FROM resource_assignments a JOIN events e ON e.id=a.event_id WHERE a.status='Assigned' AND e.status NOT IN ('Cancelled','Completed') GROUP BY a.resource_id").all().map((row) => [row.resource_id, row.n]));
  const resourceRecommendations = resources.map((resource) => {
    const conflicting = assignments.filter((row) => row.resource_id === resource.id && row.event_id !== event_id && validTime(row.start_time) && validTime(row.end_time) && overlaps(row, date, start_time, end_time));
    const slotStart = minutes(start_time), slotEnd = minutes(end_time);
    const allocationPoints = [slotStart, ...conflicting.map((row) => minutes(row.start_time)).filter((point) => point > slotStart && point < slotEnd)];
    const usedQuantity = Math.max(0, ...allocationPoints.map((point) => conflicting.filter((row) => minutes(row.start_time) <= point && minutes(row.end_time) > point).reduce((sum, row) => sum + row.quantity, 0)));
    const availableQuantity = Math.max(0, resource.total_quantity - usedQuantity);
    const requestedQuantity = requirementsById.get(resource.id) || 0;
    const available = resource.availability_status === "Available" && availableQuantity > 0;
    const fullyUtilized = resource.availability_status === "Available" && availableQuantity === 0;
    const overbooked = usedQuantity > resource.total_quantity;
    const recommended = requestedQuantity > 0 && available && requestedQuantity <= availableQuantity;
    const reason = overbooked ? `${usedQuantity} units are assigned during this overlap, exceeding inventory of ${resource.total_quantity}.` : resource.availability_status !== "Available" ? "Resource is marked unavailable." : fullyUtilized ? "All units are assigned during this event time." : requestedQuantity === 0 ? "No quantity requirement entered; enter the amount needed before selecting." : requestedQuantity > availableQuantity ? `Only ${availableQuantity} of ${requestedQuantity} requested units are available.` : `Available for the full ${requestedQuantity}-unit requirement; no overlapping assignment conflict.`;
    return { ...resource, requestedQuantity, assignedQuantityForSlot: usedQuantity, availableQuantity, unused: !allAssignmentCounts.has(resource.id), fullyUtilized, overbooked, available, recommended, reason, conflictingAssignments: conflicting };
  }).sort((a, b) => Number(b.recommended) - Number(a.recommended) || Number(b.available) - Number(a.available) || a.resource_name.localeCompare(b.resource_name));

  return { data: { event, schedule: { date, start_time, end_time, expected_attendees }, requirementsProvided: requirements.length > 0, venueRecommendations, resourceRecommendations }, meta: { venueCount: venues.length, resourceCount: resources.length, message: requirements.length ? null : "No resource requirements are stored for this event. Enter needed quantities to receive resource recommendations." } };
}

function recommend(req, res, next) {
  try {
    const input = matchedData(req, { locations: ["body"] });
    return res.status(200).json(buildRecommendations(dbOf(req), input));
  } catch (error) {
    return next(error);
  }
}

function confirmSchedule(req, res, next) {
  const eventId = Number(req.params.eventId);
  const { date, start_time, end_time, venue_id, expected_attendees, resources = [] } = matchedData(req, { locations: ["body"] });
  if (!validEventTime(date, start_time, end_time)) return next(httpError(400, "INVALID_SCHEDULE", "Enter a valid event date and a start/end time in HH:mm format."));
  const db = dbOf(req);
  try {
    const result = db.transaction(() => {
      const event = db.prepare("SELECT id,event_name,event_type,event_date,start_time,end_time,venue,expected_attendees,status FROM events WHERE id=?").get(eventId);
      if (!event) throw httpError(404, "EVENT_NOT_FOUND", `Event ${eventId} was not found.`);
      if (event.status === "Cancelled" || event.status === "Completed") throw httpError(409, "EVENT_NOT_ACTIVE", "A cancelled or completed event cannot receive a schedule update.");
      const venue = db.prepare("SELECT id,venue_name,location,capacity,availability_status FROM venues WHERE id=?").get(venue_id);
      if (!venue) throw httpError(404, "VENUE_NOT_FOUND", `Venue ${venue_id} was not found.`);
      if (venue.availability_status !== "Available") throw httpError(409, "VENUE_UNAVAILABLE", `${venue.venue_name} is marked unavailable.`);
      if (expected_attendees > venue.capacity) throw httpError(409, "VENUE_CAPACITY_EXCEEDED", `${venue.venue_name} capacity is ${venue.capacity}; ${expected_attendees} attendees are expected.`);
      const venueConflict = db.prepare("SELECT id,event_name,start_time,end_time FROM events WHERE id<>? AND event_date=? AND venue=? COLLATE NOCASE AND status NOT IN ('Cancelled','Completed') AND start_time < ? AND end_time > ?").all(eventId, date, venue.venue_name, end_time, start_time).find((row) => validTime(row.start_time) && validTime(row.end_time) && row.end_time > row.start_time);
      if (venueConflict) throw httpError(409, "VENUE_BOOKING_CONFLICT", `${venue.venue_name} conflicts with ${venueConflict.event_name} (${venueConflict.start_time}–${venueConflict.end_time}).`);
      const seen = new Set();
      const preparedResources = resources.map((selection) => {
        if (seen.has(selection.resource_id)) throw httpError(400, "DUPLICATE_RESOURCE", "Each resource may be selected only once.");
        seen.add(selection.resource_id);
        const resource = db.prepare("SELECT id,resource_name,total_quantity,availability_status FROM resources WHERE id=?").get(selection.resource_id);
        if (!resource) throw httpError(404, "RESOURCE_NOT_FOUND", `Resource ${selection.resource_id} was not found.`);
        if (resource.availability_status !== "Available") throw httpError(409, "RESOURCE_UNAVAILABLE", `${resource.resource_name} is marked unavailable.`);
        const overlapping = db.prepare(`SELECT a.id,a.quantity,e.start_time,e.end_time FROM resource_assignments a JOIN events e ON e.id=a.event_id WHERE a.resource_id=? AND a.status='Assigned' AND a.event_id<>? AND e.status NOT IN ('Cancelled','Completed') AND e.event_date=? AND e.start_time < ? AND e.end_time > ?`).all(resource.id, eventId, date, end_time, start_time).filter((row) => validTime(row.start_time) && validTime(row.end_time) && row.end_time > row.start_time);
        const points = [minutes(start_time), ...overlapping.map((row) => Math.max(minutes(start_time), minutes(row.start_time)))];
        const peak = Math.max(0, ...points.map((point) => overlapping.filter((row) => minutes(row.start_time) <= point && minutes(row.end_time) > point).reduce((sum, row) => sum + row.quantity, 0)));
        if (peak + selection.quantity > resource.total_quantity) throw httpError(409, "RESOURCE_OVERBOOKED", `${resource.resource_name} has only ${Math.max(0, resource.total_quantity - peak)} units available for this time.`);
        return { resource, quantity: selection.quantity };
      });
      db.prepare("UPDATE events SET event_date=?,start_time=?,end_time=?,venue=?,expected_attendees=?,updated_at=? WHERE id=?").run(date, start_time, end_time, venue.venue_name, expected_attendees, new Date().toISOString(), eventId);
      db.prepare("UPDATE resource_assignments SET status='Cancelled' WHERE event_id=? AND status='Assigned'").run(eventId);
      const insert = db.prepare("INSERT INTO resource_assignments (event_id,resource_id,quantity) VALUES (?,?,?)");
      const createdAssignments = preparedResources.map(({ resource, quantity }) => ({ assignmentId: Number(insert.run(eventId, resource.id, quantity).lastInsertRowid), resourceId: resource.id, resourceName: resource.resource_name, quantity }));
      const updatedEvent = db.prepare("SELECT id,event_name,event_type,event_date,start_time,end_time,venue,expected_attendees FROM events WHERE id=?").get(eventId);
      return { event: updatedEvent, venue, assignments: createdAssignments };
    })();
    return res.status(200).json({ data: result });
  } catch (error) { return next(error); }
}

function cancelSchedule(req, res, next) {
  const eventId = Number(req.params.eventId);
  const db = dbOf(req);
  try {
    const result = db.transaction(() => {
      const event = db.prepare("SELECT id,event_name,status FROM events WHERE id=?").get(eventId);
      if (!event) throw httpError(404, "EVENT_NOT_FOUND", `Event ${eventId} was not found.`);
      if (event.status === "Cancelled" || event.status === "Completed") {
        throw httpError(409, "EVENT_NOT_ACTIVE", "A cancelled or completed event cannot have its schedule changed.");
      }
      db.prepare("UPDATE events SET venue='Unassigned',updated_at=? WHERE id=?").run(new Date().toISOString(), eventId);
      const released = db.prepare("UPDATE resource_assignments SET status='Cancelled' WHERE event_id=? AND status='Assigned'").run(eventId);
      const updated = db.prepare("SELECT id,event_name,event_type,event_date,start_time,end_time,venue,expected_attendees,status FROM events WHERE id=?").get(eventId);
      return { event: updated, releasedAssignments: Number(released.changes) };
    })();
    return res.status(200).json({ data: result });
  } catch (error) { return next(error); }
}

module.exports = { recommend, confirmSchedule, cancelSchedule, buildRecommendations, httpError, validEventTime };
