const notificationModel = require("../models/notificationModel");

function databaseFrom(req) {
  return req.app.locals.database;
}

function listNotifications(req, res) {
  return res.status(200).json({ data: notificationModel.listNotifications(databaseFrom(req)) });
}

function getNotification(req, res, next) {
  const id = Number(req.params.id);
  const notification = notificationModel.findNotificationById(databaseFrom(req), id);
  if (!notification) {
    const error = new Error(`Notification ${id} was not found.`);
    error.status = 404;
    error.code = "NOTIFICATION_NOT_FOUND";
    return next(error);
  }
  return res.status(200).json({ data: notification });
}

module.exports = { listNotifications, getNotification };
