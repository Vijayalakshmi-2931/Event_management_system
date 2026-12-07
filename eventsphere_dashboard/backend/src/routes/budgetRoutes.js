const express = require("express");
const { body, param } = require("express-validator");
const validateRequest = require("../middleware/validateRequest");
const requireJson = require("../middleware/requireJson");
const {
  listBudgets,
  getBudget,
  getBudgetByEvent,
  createBudget,
  updateBudget,
  deleteBudget,
} = require("../controllers/budgetController");

const router = express.Router();
const positiveId = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0;

function budgetPayloadValidation(requireEventId) {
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
    body("total_budget").custom((value) => typeof value === "number" && Number.isFinite(value) && value > 0)
      .withMessage("Total budget must be a positive finite number."),
    body("currency").optional({ values: "undefined" }).isString().withMessage("Currency must be a string.").bail()
      .trim().matches(/^[A-Z]{3}$/).withMessage("Currency must be a three-letter uppercase currency code."),
    validateRequest,
  );

  return validators;
}

const validBudgetId = [
  param("id").custom(positiveId).withMessage("Budget ID must be a positive integer."),
  validateRequest,
];

const validEventId = [
  param("eventId").custom(positiveId).withMessage("Event ID must be a positive integer."),
  validateRequest,
];

router.get("/", listBudgets);
router.post("/", requireJson, budgetPayloadValidation(true), createBudget);
router.get("/event/:eventId", validEventId, getBudgetByEvent);
router.get("/:id", validBudgetId, getBudget);
router.put("/:id", validBudgetId, requireJson, budgetPayloadValidation(false), updateBudget);
router.delete("/:id", validBudgetId, deleteBudget);

module.exports = router;
