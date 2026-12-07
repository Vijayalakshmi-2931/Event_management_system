const { matchedData } = require("express-validator");
const { createAttendanceForecast, getEventWithRegistrations } = require("../models/attendanceForecastModel");
const { estimateResourceRequirements } = require("../models/resourceRequirementForecastModel");
const { buildRecommendations, httpError, validEventTime } = require("./optimizationController");

function getResourceRequirementForecast(req, res, next) {
  try {
    const database = req.app.locals.database;
    if (!database) throw httpError(503, "DATABASE_UNAVAILABLE", "SQLite database is unavailable.");
    const input = matchedData(req, { locations: ["body"] });
    const event = getEventWithRegistrations(database, input.event_id);
    if (!event) throw httpError(404, "EVENT_NOT_FOUND", `Event ${input.event_id} was not found.`);
    if (event.status === "Cancelled" || event.status === "Completed") throw httpError(409, "EVENT_NOT_UPCOMING", "Resource forecasts are available only for planned or active events.");

    const now = new Date();
    const asOfDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    if (event.event_date < asOfDate) throw httpError(409, "EVENT_NOT_UPCOMING", "Resource forecasts are available only for events that have not yet passed.");

    const date = input.date || event.event_date;
    const start_time = input.start_time || event.start_time;
    const end_time = input.end_time || event.end_time;
    if (!validEventTime(date, start_time, end_time)) throw httpError(400, "INVALID_SCHEDULE", "Enter a valid event date and a start/end time in HH:mm format.");
    if (date < asOfDate) throw httpError(409, "SCHEDULE_NOT_UPCOMING", "Resource forecasts require a schedule date that has not yet passed.");

    const attendance = createAttendanceForecast(database, event, asOfDate);
    const attendeeEstimate = Object.hasOwn(input, "attendee_forecast_override")
      ? input.attendee_forecast_override
      : attendance.forecast.estimated_attendees;
    if (!Number.isSafeInteger(attendeeEstimate) || attendeeEstimate < 0) {
      throw httpError(422, "ATTENDANCE_ESTIMATE_UNAVAILABLE", "A usable attendee estimate is unavailable for venue and resource forecasting.");
    }

    const requirementForecast = estimateResourceRequirements(database, event, asOfDate, attendeeEstimate);
    const manualRequirements = input.requirements || [];
    const requirementsById = new Map(requirementForecast.resources
      .filter((item) => Number.isSafeInteger(item.estimated_required_quantity) && item.estimated_required_quantity > 0)
      .map((item) => [item.resource_id, item.estimated_required_quantity]));
    manualRequirements.forEach((item) => requirementsById.set(Number(item.resource_id), Number(item.quantity)));
    const requirements = [...requirementsById.entries()].map(([resource_id, quantity]) => ({ resource_id, quantity }));
    const optimization = buildRecommendations(database, {
      event_id: event.id,
      date,
      start_time,
      end_time,
      expected_attendees: attendeeEstimate,
      requirements,
    });

    const requirementById = new Map(requirementForecast.resources.map((item) => [item.resource_id, item]));
    const selectedRequirements = new Map(requirements.map((item) => [Number(item.resource_id), Number(item.quantity)]));
    const resourceRecommendations = optimization.data.resourceRecommendations.map((recommendation) => {
      const estimate = requirementById.get(recommendation.id);
      const manualQuantity = manualRequirements.find((item) => Number(item.resource_id) === recommendation.id)?.quantity;
      const requiredQuantity = selectedRequirements.get(recommendation.id) ?? null;
      const shortage = requiredQuantity === null ? null : Math.max(0, requiredQuantity - recommendation.availableQuantity);
      const alternativeCandidates = shortage > 0
        ? optimization.data.resourceRecommendations
          .filter((candidate) => candidate.id !== recommendation.id
            && candidate.category === recommendation.category
            && candidate.availability_status === "Available"
            && candidate.availableQuantity >= requiredQuantity
            && !candidate.overbooked)
          .map((candidate) => ({
            resource_id: candidate.id,
            resource_name: candidate.resource_name,
            available_quantity: candidate.availableQuantity,
            reason: "Same resource category and enough available inventory; category alone does not confirm interchangeability, so organizer review is required.",
          }))
        : [];
      return {
        ...recommendation,
        reason: requiredQuantity === null
          ? "No event-specific requirement is recorded and assignment history is insufficient to estimate one. Inventory is shown for organizer review."
          : shortage > 0
            ? `Short by ${shortage} unit${shortage === 1 ? "" : "s"} for this time slot.`
            : recommendation.reason,
        requirement_source: manualQuantity !== undefined
          ? "organizer_provided"
          : estimate?.estimated_required_quantity !== null && estimate?.estimated_required_quantity !== undefined
            ? estimate.estimation_method
            : "unknown_insufficient_history",
        estimated_required_quantity: requiredQuantity,
        shortage_quantity: shortage,
        requirement_history_event_count: estimate?.historical_event_count ?? 0,
        requirement_limitation: manualQuantity !== undefined ? null : estimate ? estimate.limitation : "Requirement history is unavailable.",
        alternative_candidates: alternativeCandidates,
        recommendation_reason: requiredQuantity === null
          ? "Inventory availability is shown, but no event requirement is recorded or supported by sufficient history."
          : shortage > 0
            ? `Short by ${shortage} unit${shortage === 1 ? "" : "s"} for this time slot.`
            : recommendation.reason,
      };
    });

    return res.status(200).json({
      data: {
        event: optimization.data.event,
        schedule: optimization.data.schedule,
        attendance_forecast: {
          ...attendance.forecast,
          estimated_attendees: attendeeEstimate,
          source: Object.hasOwn(input, "attendee_forecast_override") ? "organizer_override" : attendance.forecast.method,
          schedule_date_adjustment_applied: date !== event.event_date,
          schedule_date_limitation: "Changing the proposed date updates availability and conflict checks; no seasonal attendance adjustment is applied without supporting history.",
        },
        venue_capacity_requirement: {
          minimum_capacity: attendeeEstimate,
          assigned_venue_capacity: event.venue_capacity === null ? null : Number(event.venue_capacity),
          venue_recommendations: optimization.data.venueRecommendations,
          explanation: "Venue recommendations compare the attendee estimate with venue capacity, availability status, and existing bookings for the requested date and time.",
        },
        resource_requirement_forecast: {
          ...requirementForecast.meta,
          requirements_provided_by_organizer: manualRequirements.length > 0,
          recommendations: resourceRecommendations,
        },
        assignment_requires_organizer_confirmation: true,
      },
      meta: { generated_at: new Date().toISOString(), as_of_date: asOfDate },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getResourceRequirementForecast };
