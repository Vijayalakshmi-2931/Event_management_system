function listActiveAttendeesForUpcomingEvents(database, localDate) {
  return database.prepare(`
    SELECT
      a.id, a.registration_id, a.full_name, a.email, a.status, a.event_id,
      e.event_name, e.event_date, e.start_time, e.end_time, e.venue
    FROM attendees AS a
    JOIN events AS e ON e.id = a.event_id
    WHERE a.status = 'Active' AND e.event_date >= ?
    ORDER BY e.event_date ASC, e.start_time ASC, e.id ASC, a.id ASC
  `).all(localDate);
}

module.exports = { listActiveAttendeesForUpcomingEvents };
