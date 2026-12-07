const { matchedData } = require("express-validator");
const { createAttendanceForecast, getEventWithRegistrations } = require("../models/attendanceForecastModel");

function httpError(status, code, message) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function getAttendanceForecast(req, res, next) {
  try {
    const database = req.app.locals.database;
    if (!database) throw httpError(503, "DATABASE_UNAVAILABLE", "SQLite database is unavailable.");

    const { eventId } = matchedData(req, { locations: ["params"] });
    const event = getEventWithRegistrations(database, eventId);
    if (!event) throw httpError(404, "EVENT_NOT_FOUND", `Event ${eventId} was not found.`);
    if (event.status === "Cancelled" || event.status === "Completed") throw httpError(409, "EVENT_NOT_UPCOMING", "Attendance forecasts are available only for planned or active events.");

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    if (event.event_date < today) {
      throw httpError(409, "EVENT_NOT_UPCOMING", "Attendance forecasts are available only for events that have not yet passed.");
    }

    return res.status(200).json({ data: createAttendanceForecast(database, event, today) });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getAttendanceForecast };
