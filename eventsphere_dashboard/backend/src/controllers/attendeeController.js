const { randomUUID } = require("node:crypto");
const { matchedData } = require("express-validator");
const attendeeModel = require("../models/attendeeModel");

function databaseFrom(req) {
  return req.app.locals.database;
}

function attendeeNotFound(id) {
  const error = new Error(`Attendee ${id} was not found.`);
  error.status = 404;
  error.code = "ATTENDEE_NOT_FOUND";
  return error;
}

function listAttendees(req, res) {
  const database = databaseFrom(req);
  const pagination = matchedData(req, { locations: ["query"] });
  if (pagination.limit === undefined && pagination.offset === undefined) {
    return res.status(200).json({ data: attendeeModel.listAttendees(database) });
  }
  const limit = pagination.limit ?? 100;
  const offset = pagination.offset ?? 0;
  return res.status(200).json({
    data: attendeeModel.listAttendees(database, { limit, offset }),
    meta: { limit, offset, total: attendeeModel.countAttendees(database) },
  });
}

function getAttendee(req, res, next) {
  const attendee = attendeeModel.findAttendeeById(databaseFrom(req), Number(req.params.id));
  if (!attendee) return next(attendeeNotFound(req.params.id));
  return res.status(200).json({ data: attendee });
}

async function createAttendee(req, res, next) {
  const attendee = matchedData(req, { locations: ["body"] });
  attendee.registration_id = `ATT-${randomUUID()}`;
  attendee.notes = attendee.notes || "";

  try {
    const created = attendeeModel.createAttendee(databaseFrom(req), attendee);
    let notificationResult;
    try {
      notificationResult = req.app.locals.notificationService
        ? await req.app.locals.notificationService.sendAttendeeRegistrationConfirmation(created)
        : { skipped: true, error_message: "Notification service is unavailable." };
    } catch {
      console.warn("[notifications] Attendee confirmation could not be recorded.");
      notificationResult = { skipped: true, error_message: "Notification could not be recorded." };
    }
    return res.status(201).json({
      data: created,
      notification: notificationSummary(notificationResult),
    });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      const duplicate = databaseFrom(req).prepare(
        "SELECT id FROM attendees WHERE email COLLATE NOCASE = ? COLLATE NOCASE AND event_id = ?",
      ).get(attendee.email, attendee.event_id);
      if (duplicate) {
        error.status = 409;
        error.code = "DUPLICATE_REGISTRATION";
        error.message = "This email is already registered for the selected event.";
      }
    }
    return next(error);
  }
}

function notificationSummary(result) {
  return {
    delivery_status: result?.notification?.delivery_status || (result?.skipped ? "Skipped" : "Unavailable"),
    delivery_mode: result?.delivery_mode || null,
    error_message: result?.notification?.error_message || result?.error_message || null,
  };
}

function updateAttendee(req, res, next) {
  const id = Number(req.params.id);
  const attendee = matchedData(req, { locations: ["body"] });
  try {
    const updated = attendeeModel.updateAttendee(databaseFrom(req), id, attendee);
    if (!updated) return next(attendeeNotFound(id));
    return res.status(200).json({ data: updated });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      const duplicate = databaseFrom(req).prepare(
        "SELECT id FROM attendees WHERE email COLLATE NOCASE = ? COLLATE NOCASE AND event_id = ? AND id <> ?",
      ).get(attendee.email, attendee.event_id, id);
      if (duplicate) {
        error.status = 409;
        error.code = "DUPLICATE_REGISTRATION";
        error.message = "This email is already registered for the selected event.";
      }
    }
    return next(error);
  }
}

function cancelAttendee(req, res, next) {
  const id = Number(req.params.id);
  const result = attendeeModel.cancelAttendee(databaseFrom(req), id);
  if (!result.attendee) return next(attendeeNotFound(id));
  if (result.alreadyCancelled) {
    const error = new Error(`Attendee ${id} is already cancelled.`);
    error.status = 409;
    error.code = "ATTENDEE_ALREADY_CANCELLED";
    return next(error);
  }
  return res.status(200).json({ data: result.attendee });
}

module.exports = { listAttendees, getAttendee, createAttendee, updateAttendee, cancelAttendee };
