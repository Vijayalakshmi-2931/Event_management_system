const express = require("express");
const { param } = require("express-validator");
const validateRequest = require("../middleware/validateRequest");
const { listNotifications, getNotification } = require("../controllers/notificationController");

const router = express.Router();
const validNotificationId = [
  param("id").custom((value) => Number.isSafeInteger(Number(value)) && Number(value) > 0)
    .withMessage("Notification ID must be a positive integer."),
  validateRequest,
];

router.get("/", listNotifications);
router.get("/:id", validNotificationId, getNotification);

module.exports = router;
