const express = require("express");
const { param } = require("express-validator");
const { getDashboardAnalytics } = require("../controllers/analyticsController");
const { getAttendanceForecast } = require("../controllers/attendanceForecastController");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.get("/dashboard", getDashboardAnalytics);
router.get("/attendance-forecast/:eventId", [
  param("eventId").isInt({ min: 1 }).toInt().withMessage("Event ID must be a positive integer."),
  validateRequest,
], getAttendanceForecast);

module.exports = router;
