const MINIMUM_RESOURCE_HISTORY_EVENTS = 3;

function estimateResourceRequirements(database, event, asOfDate, forecastedAttendees) {
  const resources = database.prepare(`
    SELECT id, resource_name, category, total_quantity, availability_status
    FROM resources ORDER BY resource_name
  `).all();
  const historyQuery = database.prepare(`
    SELECT e.id AS event_id, e.expected_attendees, SUM(a.quantity) AS assigned_quantity
    FROM resource_assignments a
    JOIN events e ON e.id = a.event_id
    WHERE a.resource_id = @resource_id
      AND a.status = 'Assigned'
      AND e.event_type = @event_type
      AND e.event_date < @as_of_date
      AND e.status <> 'Cancelled'
      AND e.id <> @target_event_id
      AND e.expected_attendees > 0
    GROUP BY e.id, e.expected_attendees
    ORDER BY e.event_date DESC, e.id DESC
  `);

  const estimates = resources.map((resource) => {
    const history = historyQuery.all({
      resource_id: resource.id,
      event_type: event.event_type,
      as_of_date: asOfDate,
      target_event_id: event.id,
    });
    const enoughHistory = history.length >= MINIMUM_RESOURCE_HISTORY_EVENTS;
    const averageQuantityPerExpectedAttendee = enoughHistory
      ? history.reduce((sum, row) => sum + Number(row.assigned_quantity) / Number(row.expected_attendees), 0) / history.length
      : null;
    const estimatedQuantity = averageQuantityPerExpectedAttendee * forecastedAttendees;
    const roundingTolerance = Number.EPSILON * Math.max(1, Math.abs(estimatedQuantity)) * 8;
    const estimatedRequiredQuantity = enoughHistory && forecastedAttendees !== null
      ? Math.ceil(estimatedQuantity - roundingTolerance)
      : null;

    return {
      resource_id: resource.id,
      resource_name: resource.resource_name,
      category: resource.category,
      total_quantity: Number(resource.total_quantity),
      availability_status: resource.availability_status,
      estimated_required_quantity: estimatedRequiredQuantity,
      estimation_method: estimatedRequiredQuantity === null
        ? null
        : "same_category_historical_assignment_ratio_per_expected_attendee",
      historical_event_count: history.length,
      minimum_historical_events_required: MINIMUM_RESOURCE_HISTORY_EVENTS,
      average_assigned_quantity_per_expected_attendee: averageQuantityPerExpectedAttendee,
      limitation: estimatedRequiredQuantity === null
        ? `No quantity estimate: ${history.length} completed same-category events with this resource assigned; ${MINIMUM_RESOURCE_HISTORY_EVENTS} are required.`
        : null,
    };
  });

  return {
    resources: estimates,
    meta: {
      source: "SQLite resource assignments from completed same-category events",
      minimum_historical_events_required: MINIMUM_RESOURCE_HISTORY_EVENTS,
      requirements_stored_on_event: false,
      message: estimates.length
        ? "Requirement quantities are estimated only where sufficient assignment history exists; other inventory is shown without claiming it is required."
        : "No backend resources are registered, so equipment requirements cannot be estimated.",
    },
  };
}

module.exports = { estimateResourceRequirements, MINIMUM_RESOURCE_HISTORY_EVENTS };
