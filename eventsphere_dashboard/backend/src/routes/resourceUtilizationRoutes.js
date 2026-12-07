const express = require("express");
const { body, param, query } = require("express-validator");
const validateRequest = require("../middleware/validateRequest");
const requireJson = require("../middleware/requireJson");
const { listResources, listAssignments, createResource, updateResource, deleteResource, createAssignment, updateAssignment, cancelAssignment, setResourceAvailability } = require("../controllers/resourceUtilizationController");

const router = express.Router();
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
const dateFilters = [
  query("from").optional().custom(validDate).withMessage("from must be a real date in YYYY-MM-DD format."),
  query("to").optional().custom(validDate).withMessage("to must be a real date in YYYY-MM-DD format."),
  query().custom((value) => !value.from || !value.to || value.from <= value.to).withMessage("from must be on or before to."),
  validateRequest,
];

router.get("/utilization", dateFilters, listResources);
router.get("/", dateFilters, listResources);
router.post("/", requireJson, [
  body("resource_name").isString().trim().notEmpty().isLength({ max: 200 }),
  body("category").isString().trim().notEmpty().isLength({ max: 100 }),
  body("total_quantity").isInt({ min: 1, max: 1000000 }).toInt(),
  body("availability_status").optional().isIn(["Available", "Unavailable"]),
  validateRequest,
], createResource);
router.put("/:id", requireJson, [
  param("id").isInt({ min: 1 }).toInt(),
  body("resource_name").isString().trim().notEmpty().isLength({ max: 200 }),
  body("category").isString().trim().notEmpty().isLength({ max: 100 }),
  body("total_quantity").isInt({ min: 1, max: 1000000 }).toInt(),
  body("availability_status").isIn(["Available", "Unavailable"]),
  validateRequest,
], updateResource);
router.delete("/:id", [param("id").isInt({ min: 1 }).toInt(), validateRequest], deleteResource);
router.patch("/:id/availability", requireJson, [
  param("id").isInt({ min: 1 }).toInt(),
  body("availability_status").isIn(["Available", "Unavailable"]),
  validateRequest,
], setResourceAvailability);
router.get("/assignments", dateFilters, listAssignments);
router.post("/assignments", requireJson, [
  body("event_id").isInt({ min: 1 }).toInt(),
  body("resource_id").isInt({ min: 1 }).toInt(),
  body("quantity").isInt({ min: 1, max: 1000000 }).toInt(),
  validateRequest,
], createAssignment);
router.put("/assignments/:id", requireJson, [
  param("id").isInt({ min: 1 }).toInt(),
  body("event_id").isInt({ min: 1 }).toInt(),
  body("resource_id").isInt({ min: 1 }).toInt(),
  body("quantity").isInt({ min: 1, max: 1000000 }).toInt(),
  validateRequest,
], updateAssignment);
router.put("/assignments/:id/cancel", requireJson, [
  param("id").isInt({ min: 1 }).toInt(),
  validateRequest,
], cancelAssignment);

module.exports = router;
