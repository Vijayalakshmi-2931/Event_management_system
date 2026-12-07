const express = require("express");
const { body, param } = require("express-validator");
const validateRequest = require("../middleware/validateRequest");
const requireJson = require("../middleware/requireJson");
const { recommend, confirmSchedule, cancelSchedule } = require("../controllers/optimizationController");
const { getResourceRequirementForecast } = require("../controllers/resourceRequirementForecastController");

const router = express.Router();
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const scheduleFields = [
  body("date").isString().custom(validDate).withMessage("date must be a real date in YYYY-MM-DD format."),
  body("start_time").isString().matches(timePattern),
  body("end_time").isString().matches(timePattern).custom((value, { req }) => value > req.body.start_time).withMessage("end_time must be later than start_time."),
  body("expected_attendees").isInt({ min: 0, max: 1000000 }).toInt(),
];
function requirementValidation() {
  return body("requirements").optional().isArray({ max: 100 }).custom((value) => {
    const ids = new Set();
    return value.every((item) => {
      const id = Number(item?.resource_id), quantity = Number(item?.quantity);
      if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(quantity) || quantity < 1 || ids.has(id)) return false;
      ids.add(id); return true;
    });
  }).withMessage("requirements must contain unique resources with positive resource_id and quantity integers.");
}
function resourceSelectionValidation() {
  return body("resources").optional().isArray({ max: 100 }).custom((value) => value.every((item) => item && Number.isSafeInteger(Number(item.resource_id)) && Number(item.resource_id) > 0 && Number.isSafeInteger(Number(item.quantity)) && Number(item.quantity) > 0)).withMessage("resources must contain positive resource_id and quantity integers.");
}
function requirementPayloadValidation() {
  return body("requirements").optional().isArray({ max: 100 }).custom((value) => {
    const ids = new Set();
    return value.every((item) => {
      const id = Number(item?.resource_id), quantity = Number(item?.quantity);
      if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(quantity) || quantity < 1 || ids.has(id)) return false;
      ids.add(id); return true;
    });
  }).withMessage("requirements must contain unique resources with positive resource_id and quantity integers.");
}

router.post("/forecast", requireJson, [
  body("event_id").isInt({ min: 1 }).toInt(),
  body("date").optional().isString().custom(validDate).withMessage("date must be a real date in YYYY-MM-DD format."),
  body("start_time").optional().isString().matches(timePattern),
  body("end_time").optional().isString().matches(timePattern),
  body().custom((value) => Boolean(value) && (Object.hasOwn(value, "start_time") === Object.hasOwn(value, "end_time")))
    .withMessage("Provide both start_time and end_time, or neither."),
  body("attendee_forecast_override").optional().isInt({ min: 0, max: 1000000 }).toInt(),
  requirementPayloadValidation(),
  body("requirements.*.resource_id").optional().isInt({ min: 1 }).toInt(),
  body("requirements.*.quantity").optional().isInt({ min: 1, max: 1000000 }).toInt(),
  validateRequest,
], getResourceRequirementForecast);

router.post("/recommendations", requireJson, [
  body("event_id").isInt({ min: 1 }).toInt(),
  ...scheduleFields,
  requirementValidation(),
  validateRequest,
], recommend);
router.put("/:eventId/confirm", requireJson, [
  param("eventId").isInt({ min: 1 }).toInt(),
  ...scheduleFields,
  body("venue_id").isInt({ min: 1 }).toInt(),
  resourceSelectionValidation(),
  body("resources.*.resource_id").optional().isInt({ min: 1 }).toInt(),
  body("resources.*.quantity").optional().isInt({ min: 1, max: 1000000 }).toInt(),
  validateRequest,
], confirmSchedule);
router.post("/:eventId/cancel", [
  param("eventId").isInt({ min: 1 }).toInt(),
  validateRequest,
], cancelSchedule);

module.exports = router;
