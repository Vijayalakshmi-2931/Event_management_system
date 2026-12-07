const { matchedData } = require("express-validator");
const sponsorshipModel = require("../models/sponsorshipModel");

function databaseFrom(req) {
  return req.app.locals.database;
}

function sponsorshipNotFound(id) {
  const error = new Error(`Sponsorship ${id} was not found.`);
  error.status = 404;
  error.code = "SPONSORSHIP_NOT_FOUND";
  return error;
}

function listSponsorships(req, res) {
  const database = databaseFrom(req);
  return res.status(200).json({
    data: sponsorshipModel.listSponsorships(database),
    revenue_summary: sponsorshipModel.getRevenueSummary(database),
    event_summaries: sponsorshipModel.listEventSummaries(database),
  });
}

function getSponsorship(req, res, next) {
  const database = databaseFrom(req);
  const sponsorship = sponsorshipModel.findSponsorshipById(database, Number(req.params.id));
  if (!sponsorship) return next(sponsorshipNotFound(req.params.id));
  return res.status(200).json({
    data: sponsorship,
    event_summary: sponsorshipModel.getEventSummary(database, sponsorship.event_id),
  });
}

function listSponsorshipsByEvent(req, res, next) {
  const database = databaseFrom(req);
  const eventId = Number(req.params.eventId);
  const eventSummary = sponsorshipModel.getEventSummary(database, eventId);
  if (!eventSummary) {
    const error = new Error(`Event ${eventId} was not found.`);
    error.status = 404;
    error.code = "EVENT_NOT_FOUND";
    return next(error);
  }
  return res.status(200).json({
    data: sponsorshipModel.listSponsorshipsByEventId(database, eventId),
    event_summary: eventSummary,
  });
}

function createSponsorship(req, res, next) {
  const database = databaseFrom(req);
  const sponsorship = matchedData(req, { locations: ["body"] });
  sponsorship.payment_status = sponsorship.payment_status ?? "Pledged";
  sponsorship.description = sponsorship.description ?? "";
  try {
    const created = sponsorshipModel.createSponsorship(database, sponsorship);
    return res.status(201).json({
      data: created,
      event_summary: sponsorshipModel.getEventSummary(database, created.event_id),
    });
  } catch (error) {
    return next(error);
  }
}

function updateSponsorship(req, res, next) {
  const database = databaseFrom(req);
  const id = Number(req.params.id);
  const sponsorship = matchedData(req, { locations: ["body"] });
  sponsorship.description = sponsorship.description ?? "";
  try {
    const updated = sponsorshipModel.updateSponsorship(database, id, sponsorship);
    if (!updated) return next(sponsorshipNotFound(id));
    return res.status(200).json({
      data: updated,
      event_summary: sponsorshipModel.getEventSummary(database, updated.event_id),
    });
  } catch (error) {
    return next(error);
  }
}

function deleteSponsorship(req, res, next) {
  const database = databaseFrom(req);
  const id = Number(req.params.id);
  const deleted = sponsorshipModel.deleteSponsorship(database, id);
  if (!deleted) return next(sponsorshipNotFound(id));
  return res.status(200).json({
    data: { id, deleted: true },
    event_summary: sponsorshipModel.getEventSummary(database, deleted.event_id),
  });
}

module.exports = {
  listSponsorships,
  getSponsorship,
  listSponsorshipsByEvent,
  createSponsorship,
  updateSponsorship,
  deleteSponsorship,
};
