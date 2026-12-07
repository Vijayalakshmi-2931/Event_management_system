const express = require("express");
const { body, param } = require("express-validator");
const validateRequest = require("../middleware/validateRequest");
const requireJson = require("../middleware/requireJson");
const {
  listExpenses,
  listPendingApprovals,
  getApprovalSummary,
  approveExpense,
  rejectExpense,
  getExpense,
  listExpensesByEvent,
  createExpense,
  updateExpense,
  deleteExpense,
} = require("../controllers/expenseController");

const router = express.Router();
const expenseCategories = ["Venue", "Catering", "Staffing", "Marketing", "Logistics", "Equipment"];
const positiveId = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0;

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function expensePayloadValidation() {
  return [
    body().custom((value) => value !== null && typeof value === "object" && !Array.isArray(value))
      .withMessage("Request body must be a JSON object."),
    body("event_id").custom((value) => typeof value === "number" && Number.isSafeInteger(value) && value > 0)
      .withMessage("Event ID must be a positive integer."),
    body("expense_title").isString().withMessage("Expense title must be a string.").bail()
      .trim().notEmpty().withMessage("Expense title is required.").bail()
      .isLength({ max: 200 }).withMessage("Expense title must be 200 characters or fewer."),
    body("description").optional({ values: "undefined" }).isString()
      .withMessage("Expense description must be a string.").bail()
      .trim().isLength({ max: 2000 }).withMessage("Expense description must be 2000 characters or fewer."),
    body("category").isString().withMessage("Expense category must be a string.").bail()
      .trim().isIn(expenseCategories)
      .withMessage(`Category must be one of: ${expenseCategories.join(", ")}.`),
    body("amount").custom((value) => typeof value === "number" && Number.isFinite(value) && value > 0)
      .withMessage("Expense amount must be a positive finite number."),
    body("expense_date").isString().withMessage("Expense date must be a string.").bail()
      .custom(isValidDate).withMessage("Expense date must be a real calendar date in YYYY-MM-DD format."),
    validateRequest,
  ];
}

const validExpenseId = [
  param("id").custom(positiveId).withMessage("Expense ID must be a positive integer."),
  validateRequest,
];

const validEventId = [
  param("eventId").custom(positiveId).withMessage("Event ID must be a positive integer."),
  validateRequest,
];

const approvalDecisionValidation = [
  body().custom((value) => value !== null && typeof value === "object" && !Array.isArray(value))
    .withMessage("Request body must be a JSON object."),
  body("approved_by").optional({ values: "undefined" }).isString()
    .withMessage("Approver identifier must be a string.").bail()
    .trim().notEmpty().withMessage("Approver identifier cannot be empty.").bail()
    .isLength({ max: 120 }).withMessage("Approver identifier must be 120 characters or fewer."),
  body("approval_remarks").optional({ values: "undefined" }).isString()
    .withMessage("Approval remarks must be a string.").bail()
    .trim().isLength({ max: 1000 }).withMessage("Approval remarks must be 1000 characters or fewer."),
  validateRequest,
];

router.get("/", listExpenses);
router.get("/pending-approval", listPendingApprovals);
router.get("/approval-summary", getApprovalSummary);
router.post("/", requireJson, expensePayloadValidation(), createExpense);
router.put("/:id/approve", validExpenseId, requireJson, approvalDecisionValidation, approveExpense);
router.put("/:id/reject", validExpenseId, requireJson, approvalDecisionValidation, rejectExpense);
router.get("/event/:eventId", validEventId, listExpensesByEvent);
router.get("/:id", validExpenseId, getExpense);
router.put("/:id", validExpenseId, requireJson, expensePayloadValidation(), updateExpense);
router.delete("/:id", validExpenseId, deleteExpense);

module.exports = router;
