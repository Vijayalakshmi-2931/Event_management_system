const attendeeSelect = `
  SELECT
    a.id,
    a.registration_id,
    a.full_name,
    a.email,
    a.phone,
    a.notes,
    a.event_id,
    a.category,
    a.registration_date,
    a.status,
    a.created_at,
    a.updated_at,
    e.event_name,
    e.event_type,
    e.event_date,
    e.start_time,
    e.end_time,
    e.venue
  FROM attendees AS a
  JOIN events AS e ON e.id = a.event_id
`;

function createHttpError(status, code, message) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function listAttendees(database, pagination) {
  if (!pagination) return database.prepare(`${attendeeSelect} ORDER BY a.id ASC`).all();
  return database.prepare(`${attendeeSelect} ORDER BY a.id ASC LIMIT ? OFFSET ?`)
    .all(pagination.limit, pagination.offset);
}

function countAttendees(database) {
  return Number(database.prepare("SELECT COUNT(*) AS total FROM attendees").get().total);
}

function findAttendeeById(database, id) {
  return database.prepare(`${attendeeSelect} WHERE a.id = ?`).get(id);
}

function findDuplicate(database, email, eventId, excludeId) {
  const statement = excludeId === undefined
    ? database.prepare("SELECT id FROM attendees WHERE email COLLATE NOCASE = ? COLLATE NOCASE AND event_id = ?")
    : database.prepare("SELECT id FROM attendees WHERE email COLLATE NOCASE = ? COLLATE NOCASE AND event_id = ? AND id <> ?");
  return excludeId === undefined
    ? statement.get(email, eventId)
    : statement.get(email, eventId, excludeId);
}

function getEvent(database, eventId) {
  return database.prepare("SELECT id FROM events WHERE id = ?").get(eventId);
}

function createAttendee(database, attendee) {
  return database.transaction(() => {
    if (!getEvent(database, attendee.event_id)) {
      throw createHttpError(404, "EVENT_NOT_FOUND", `Event ${attendee.event_id} was not found.`);
    }
    if (findDuplicate(database, attendee.email, attendee.event_id)) {
      throw createHttpError(
        409,
        "DUPLICATE_REGISTRATION",
        "This email is already registered for the selected event.",
      );
    }

    const result = database.prepare(`
      INSERT INTO attendees (
        registration_id, full_name, email, phone, notes, event_id, category, registration_date
      ) VALUES (
        @registration_id, @full_name, @email, @phone, @notes, @event_id, @category, @registration_date
      )
    `).run(attendee);
    return findAttendeeById(database, Number(result.lastInsertRowid));
  })();
}

function updateAttendee(database, id, attendee) {
  return database.transaction(() => {
    const existing = findAttendeeById(database, id);
    if (!existing) return null;

    if (!getEvent(database, attendee.event_id)) {
      throw createHttpError(404, "EVENT_NOT_FOUND", `Event ${attendee.event_id} was not found.`);
    }
    if (findDuplicate(database, attendee.email, attendee.event_id, id)) {
      throw createHttpError(
        409,
        "DUPLICATE_REGISTRATION",
        "This email is already registered for the selected event.",
      );
    }

    const updatedFields = { ...attendee, notes: attendee.notes ?? existing.notes };
    database.prepare(`
      UPDATE attendees
      SET full_name = @full_name,
          email = @email,
          phone = @phone,
          notes = @notes,
          event_id = @event_id,
          category = @category,
          registration_date = @registration_date,
          updated_at = @updated_at
      WHERE id = @id
    `).run({ ...updatedFields, id, updated_at: new Date().toISOString() });

    return findAttendeeById(database, id);
  })();
}

function cancelAttendee(database, id) {
  return database.transaction(() => {
    const existing = findAttendeeById(database, id);
    if (!existing) return { attendee: null, alreadyCancelled: false };
    if (existing.status === "Cancelled") {
      return { attendee: existing, alreadyCancelled: true };
    }

    database.prepare(`
      UPDATE attendees
      SET status = 'Cancelled', updated_at = @updated_at
      WHERE id = @id
    `).run({ id, updated_at: new Date().toISOString() });

    return { attendee: findAttendeeById(database, id), alreadyCancelled: false };
  })();
}

module.exports = {
  listAttendees,
  countAttendees,
  findAttendeeById,
  createAttendee,
  updateAttendee,
  cancelAttendee,
};
