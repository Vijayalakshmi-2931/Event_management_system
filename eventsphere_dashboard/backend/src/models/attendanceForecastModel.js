const MINIMUM_SIMILAR_EVENTS = 3;

function getEventWithRegistrations(database, eventId) {
  return database.prepare(`
    SELECT e.id, e.event_name, e.event_type, e.event_date, e.start_time, e.end_time, e.status,
      e.venue, e.expected_attendees,
      (SELECT v.capacity FROM venues v WHERE v.venue_name = e.venue COLLATE NOCASE LIMIT 1) AS venue_capacity,
      COUNT(a.id) AS total_registrations,
      COALESCE(SUM(CASE WHEN a.status = 'Active' THEN 1 ELSE 0 END), 0) AS active_registrations,
      COALESCE(SUM(CASE WHEN a.status = 'Cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_registrations
    FROM events e
    LEFT JOIN attendees a ON a.event_id = e.id
    WHERE e.id = ?
    GROUP BY e.id
  `).get(eventId);
}

function getComparableEvents(database, event, today) {
  return database.prepare(`
    SELECT e.id, e.event_name, e.event_type, e.event_date,
      COUNT(a.id) AS total_registrations,
      COALESCE(SUM(CASE WHEN a.status = 'Active' THEN 1 ELSE 0 END), 0) AS active_registrations,
      COALESCE(SUM(CASE WHEN a.status = 'Cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_registrations
    FROM events e
    LEFT JOIN attendees a ON a.event_id = e.id
    WHERE e.event_type = @event_type
      AND e.event_date < @today
      AND e.status <> 'Cancelled'
      AND e.id <> @event_id
    GROUP BY e.id
    ORDER BY e.event_date DESC, e.id DESC
  `).all({ event_type: event.event_type, today, event_id: event.id });
}

function roundCount(value) {
  return Math.max(0, Math.round(Number(value) || 0));
}

function createAttendanceForecast(database, event, today) {
  const comparableEvents = getComparableEvents(database, event, today);
  const comparableWithRegistrations = comparableEvents.filter((item) => Number(item.active_registrations) > 0);
  const sufficientHistory = comparableWithRegistrations.length >= MINIMUM_SIMILAR_EVENTS;
  const historicalAverage = comparableWithRegistrations.length
    ? comparableWithRegistrations.reduce((sum, item) => sum + Number(item.active_registrations), 0) / comparableWithRegistrations.length
    : null;
  const expectedAttendees = Number(event.expected_attendees);

  let forecastedAttendees = null;
  let baseEstimate = null;
  let method;
  let confidence;
  const limitations = [];

  if (sufficientHistory) {
    baseEstimate = roundCount(historicalAverage);
    forecastedAttendees = Math.max(baseEstimate, Number(event.active_registrations));
    method = "same_category_historical_active_registrations_with_current_registration_floor";
    confidence = "limited";
  } else if (Number.isSafeInteger(expectedAttendees) && expectedAttendees > 0) {
    baseEstimate = expectedAttendees;
    forecastedAttendees = Math.max(baseEstimate, Number(event.active_registrations));
    method = "expected_attendees_baseline_with_current_registration_floor";
    confidence = "insufficient_historical_data";
    limitations.push(`Only ${comparableWithRegistrations.length} completed same-category events have active registrations; ${MINIMUM_SIMILAR_EVENTS} are required to use a historical average.`);
  } else {
    method = "insufficient_data";
    confidence = "unavailable";
    limitations.push("There are too few completed same-category events with registration records, and this event has no positive expected attendee baseline.");
  }

  if (comparableEvents.length < MINIMUM_SIMILAR_EVENTS) {
    limitations.push(`Only ${comparableEvents.length} completed events in this category exist before ${today}.`);
  }
  limitations.push("Backend check-in history is not available; estimates use registration records, not actual attendance.");
  if (sufficientHistory) {
    limitations.push("Historical averages do not adjust for seasonality, promotion, event scale, or registration lead time.");
  }
  if (event.venue_capacity !== null && forecastedAttendees !== null && forecastedAttendees > Number(event.venue_capacity)) {
    limitations.push(`The estimate exceeds the assigned venue capacity of ${event.venue_capacity}; review the venue assignment.`);
  }

  return {
    event: {
      id: event.id,
      event_name: event.event_name,
      event_type: event.event_type,
      status: event.status,
      event_date: event.event_date,
      start_time: event.start_time,
      end_time: event.end_time,
      venue: event.venue,
      expected_attendees: expectedAttendees,
      venue_capacity: event.venue_capacity === null ? null : Number(event.venue_capacity),
      registration_snapshot: {
        total: Number(event.total_registrations),
        active: Number(event.active_registrations),
        cancelled: Number(event.cancelled_registrations),
      },
    },
    forecast: {
      estimated_attendees: forecastedAttendees,
      base_estimate: baseEstimate,
      method,
      confidence,
      factors: [
        { name: "event_category", value: event.event_type },
        { name: "expected_attendees", value: expectedAttendees },
        { name: "current_active_registrations", value: Number(event.active_registrations) },
        { name: "venue_capacity", value: event.venue_capacity === null ? null : Number(event.venue_capacity) },
        { name: "historical_active_registrations_average", value: sufficientHistory ? roundCount(historicalAverage * 100) / 100 : null },
      ],
      historical_data: {
        completed_same_category_events: comparableEvents.length,
        events_with_registration_records: comparableWithRegistrations.length,
        minimum_events_required: MINIMUM_SIMILAR_EVENTS,
        total_historical_registrations: comparableWithRegistrations.reduce((sum, item) => sum + Number(item.total_registrations), 0),
        active_historical_registrations: comparableWithRegistrations.reduce((sum, item) => sum + Number(item.active_registrations), 0),
        cancelled_historical_registrations: comparableWithRegistrations.reduce((sum, item) => sum + Number(item.cancelled_registrations), 0),
        average_active_registrations: historicalAverage === null ? null : roundCount(historicalAverage * 100) / 100,
        actual_attendance_available: false,
      },
      limitations,
      generated_at: new Date().toISOString(),
      as_of_date: today,
    },
  };
}

module.exports = { createAttendanceForecast, getEventWithRegistrations, MINIMUM_SIMILAR_EVENTS };
