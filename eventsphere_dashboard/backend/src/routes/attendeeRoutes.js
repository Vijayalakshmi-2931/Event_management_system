const express = require("express");
const { body, param, query } = require("express-validator");
const validateRequest = require("../middleware/validateRequest");
const requireJson = require("../middleware/requireJson");
const {
  listAttendees,
  getAttendee,
  createAttendee,
  updateAttendee,
  cancelAttendee,
} = require("../controllers/attendeeController");

const router = express.Router();
const attendeeCategories = ["General", "VIP", "Guest", "Speaker", "Sponsor", "Volunteer"];
const positiveId = (value) => typeof value === "number" && Number.isSafeInteger(value) && value > 0;
const positiveIdParam = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0;

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isValidPhone(value) {
  if (!/^\+?[\d\s().-]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

function attendeePayloadValidation() {
  return [
    body().custom((value) => value !== null && typeof value === "object" && !Array.isArray(value))
      .withMessage("Request body must be a JSON object."),
    body().custom((value) => value === null || typeof value !== "object" || Array.isArray(value) || !Object.hasOwn(value, "status"))
      .withMessage("Attendee status is managed by the API. Use the cancellation endpoint to change it."),
    body("full_name").isString().withMessage("Full name must be a string.").bail()
      .trim().notEmpty().withMessage("Full name is required.").bail()
      .isLength({ max: 200 }).withMessage("Full name must be 200 characters or fewer."),
    body("email").isString().withMessage("Email must be a string.").bail()
      .trim().isEmail().withMessage("Provide a valid email address.").bail()
      .isLength({ max: 254 }).withMessage("Email must be 254 characters or fewer."),
    body("phone").isString().withMessage("Phone must be a string.").bail()
      .trim().notEmpty().withMessage("Phone is required.").bail()
      .custom(isValidPhone).withMessage("Phone must contain 7 to 15 digits and use valid phone characters."),
    body("event_id").custom(positiveId).withMessage("Event ID must be a positive integer."),
    body("category").isString().withMessage("Category must be a string.").bail()
      .trim().isIn(attendeeCategories)
      .withMessage(`Category must be one of: ${attendeeCategories.join(", ")}.`),
    body("registration_date").isString().withMessage("Registration date must be a string.").bail()
      .custom(isValidDate).withMessage("Registration date must be a real calendar date in YYYY-MM-DD format."),
    body("notes").optional().isString().withMessage("Additional notes must be a string.").bail()
      .trim().isLength({ max: 2000 }).withMessage("Additional notes must be 2000 characters or fewer."),
    validateRequest,
  ];
}

const validAttendeeId = [
  param("id").custom(positiveIdParam).withMessage("Attendee ID must be a positive integer."),
  validateRequest,
];

router.get("/", [
  query("limit").optional().isInt({ min: 1, max: 500 }).toInt()
    .withMessage("limit must be an integer between 1 and 500."),
  query("offset").optional().isInt({ min: 0, max: 2147483647 }).toInt()
    .withMessage("offset must be a non-negative integer."),
  validateRequest,
], listAttendees);
router.post("/", requireJson, attendeePayloadValidation(), createAttendee);
router.get("/:id", validAttendeeId, getAttendee);
router.put("/:id", validAttendeeId, requireJson, attendeePayloadValidation(), updateAttendee);
router.delete("/:id", validAttendeeId, cancelAttendee);

module.exports = router;
