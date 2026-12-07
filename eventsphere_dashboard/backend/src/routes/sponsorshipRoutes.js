const express = require("express");
const { body, param } = require("express-validator");
const validateRequest = require("../middleware/validateRequest");
const requireJson = require("../middleware/requireJson");
const {
  listSponsorships,
  getSponsorship,
  listSponsorshipsByEvent,
  createSponsorship,
  updateSponsorship,
  deleteSponsorship,
} = require("../controllers/sponsorshipController");

const router = express.Router();
const sponsorshipCategories = ["Title", "Platinum", "Gold", "Silver", "Bronze", "Supporting"];
const paymentStatuses = ["Pledged", "Paid"];
const positiveId = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0;
const phonePattern = /^\+?[\d\s().-]+$/;

function sponsorshipPayloadValidation(requireEventId) {
  const validators = [
    body().custom((value) => value !== null && typeof value === "object" && !Array.isArray(value))
      .withMessage("Request body must be a JSON object."),
  ];

  if (requireEventId) {
    validators.push(
      body("event_id").custom((value) => typeof value === "number" && Number.isSafeInteger(value) && value > 0)
        .withMessage("Event ID must be a positive integer."),
    );
  }

  validators.push(
    body("sponsor_name").isString().withMessage("Sponsor name must be a string.").bail()
      .trim().notEmpty().withMessage("Sponsor name is required.").bail()
      .isLength({ max: 200 }).withMessage("Sponsor name must be 200 characters or fewer."),
    body("contact_person").isString().withMessage("Contact person must be a string.").bail()
      .trim().notEmpty().withMessage("Contact person is required.").bail()
      .isLength({ max: 200 }).withMessage("Contact person must be 200 characters or fewer."),
    body("email").isString().withMessage("Email must be a string.").bail()
      .trim().isEmail().withMessage("Enter a valid email address.").bail()
      .isLength({ max: 254 }).withMessage("Email must be 254 characters or fewer."),
    body("phone").isString().withMessage("Phone must be a string.").bail()
      .trim().matches(phonePattern).withMessage("Enter a valid phone number.").bail()
      .custom((value) => {
        const digits = value.replace(/\D/g, "");
        return digits.length >= 7 && digits.length <= 15;
      }).withMessage("Phone number must contain 7 to 15 digits."),
    body("sponsorship_category").isString().withMessage("Sponsorship category must be a string.").bail()
      .trim().isIn(sponsorshipCategories)
      .withMessage(`Sponsorship category must be one of: ${sponsorshipCategories.join(", ")}.`),
    body("sponsorship_amount").custom((value) => typeof value === "number" && Number.isFinite(value) && value > 0)
      .withMessage("Sponsorship amount must be a positive finite number."),
    body("payment_status").optional({ values: "undefined" }).isString()
      .withMessage("Payment status must be a string.").bail()
      .trim().isIn(paymentStatuses).withMessage(`Payment status must be one of: ${paymentStatuses.join(", ")}.`),
    body("description").optional({ values: "undefined" }).isString()
      .withMessage("Description must be a string.").bail()
      .trim().isLength({ max: 2000 }).withMessage("Description must be 2000 characters or fewer."),
    validateRequest,
  );

  return validators;
}

const validSponsorshipId = [
  param("id").custom(positiveId).withMessage("Sponsorship ID must be a positive integer."),
  validateRequest,
];

const validEventId = [
  param("eventId").custom(positiveId).withMessage("Event ID must be a positive integer."),
  validateRequest,
];

router.get("/", listSponsorships);
router.post("/", requireJson, sponsorshipPayloadValidation(true), createSponsorship);
router.get("/event/:eventId", validEventId, listSponsorshipsByEvent);
router.get("/:id", validSponsorshipId, getSponsorship);
router.put("/:id", validSponsorshipId, requireJson, sponsorshipPayloadValidation(true), updateSponsorship);
router.delete("/:id", validSponsorshipId, deleteSponsorship);

module.exports = router;
