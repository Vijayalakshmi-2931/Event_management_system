const express = require("express");
const { body, param } = require("express-validator");
const validateRequest = require("../middleware/validateRequest");
const requireJson = require("../middleware/requireJson");
const {
  listEvents,
  getEvent,
  createEvent,
  updateEvent,
  cancelEvent,
  deleteEvent,
} = require("../controllers/eventController");

const router = express.Router();
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function eventPayloadValidation() {
  return [
    body().custom((value) => value !== null && typeof value === "object" && !Array.isArray(value))
      .withMessage("Request body must be a JSON object."),
    body("event_name").isString().withMessage("Event name must be a string.").bail()
      .trim().notEmpty().withMessage("Event name is required.").bail()
      .isLength({ max: 200 }).withMessage("Event name must be 200 characters or fewer."),
    body("event_type").isString().withMessage("Event type must be a string.").bail()
      .trim().notEmpty().withMessage("Event type is required.").bail()
      .isLength({ max: 100 }).withMessage("Event type must be 100 characters or fewer."),
    body("event_date").isString().withMessage("Event date must be a string.").bail()
      .custom(isValidDate).withMessage("Event date must be a real calendar date in YYYY-MM-DD format."),
    body("start_time").isString().withMessage("Start time must be a string.").bail()
      .matches(timePattern).withMessage("Start time must use 24-hour HH:mm format."),
    body("end_time").isString().withMessage("End time must be a string.").bail()
      .matches(timePattern).withMessage("End time must use 24-hour HH:mm format.").bail()
      .custom((value, { req }) => (
        req.body && timePattern.test(req.body.start_time) && value > req.body.start_time
      ))
      .withMessage("End time must be later than start time."),
    body("venue").isString().withMessage("Venue must be a string.").bail()
      .trim().notEmpty().withMessage("Venue is required.").bail()
      .isLength({ max: 200 }).withMessage("Venue must be 200 characters or fewer."),
    body("expected_attendees").custom((value) => (
      typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    )).withMessage("Expected attendees must be a non-negative integer."),
    body("status").optional().isIn(["Planned", "Active", "Completed", "Cancelled"]),
    validateRequest,
  ];
}

const validEventId = [
  param("id").custom((value) => Number.isSafeInteger(Number(value)) && Number(value) > 0)
    .withMessage("Event ID must be a positive integer."),
  validateRequest,
];

router.get("/", listEvents);
router.post("/", requireJson, eventPayloadValidation(), createEvent);
router.get("/:id", validEventId, getEvent);
router.post("/:id/cancel", validEventId, cancelEvent);
router.put("/:id", validEventId, requireJson, eventPayloadValidation(), updateEvent);
router.delete("/:id", validEventId, deleteEvent);

module.exports = router;
