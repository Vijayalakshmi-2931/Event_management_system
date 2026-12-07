const { matchedData } = require("express-validator");
const budgetModel = require("../models/budgetModel");

function databaseFrom(req) {
  return req.app.locals.database;
}

function budgetNotFound(id) {
  const error = new Error(`Budget ${id} was not found.`);
  error.status = 404;
  error.code = "BUDGET_NOT_FOUND";
  return error;
}

function listBudgets(req, res) {
  return res.status(200).json({ data: budgetModel.listBudgets(databaseFrom(req)) });
}

function getBudget(req, res, next) {
  const budget = budgetModel.findBudgetById(databaseFrom(req), Number(req.params.id));
  if (!budget) return next(budgetNotFound(req.params.id));
  return res.status(200).json({ data: budget });
}

function getBudgetByEvent(req, res, next) {
  const budget = budgetModel.findBudgetByEventId(databaseFrom(req), Number(req.params.eventId));
  if (!budget) return next(budgetNotFound(`for event ${req.params.eventId}`));
  return res.status(200).json({ data: budget });
}

function createBudget(req, res, next) {
  const budget = matchedData(req, { locations: ["body"] });
  budget.currency = budget.currency ?? "INR";

  try {
    const created = budgetModel.createBudget(databaseFrom(req), budget);
    return res.status(201).json({ data: created });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      error.status = 409;
      error.code = "BUDGET_ALREADY_ASSIGNED";
      error.message = `Event ${budget.event_id} already has a budget assigned.`;
    }
    return next(error);
  }
}

function updateBudget(req, res, next) {
  const id = Number(req.params.id);
  const budget = matchedData(req, { locations: ["body"] });
  const updated = budgetModel.updateBudget(databaseFrom(req), id, budget);
  if (!updated) return next(budgetNotFound(id));
  return res.status(200).json({ data: updated });
}

function deleteBudget(req, res, next) {
  const id = Number(req.params.id);
  const deleted = budgetModel.deleteBudget(databaseFrom(req), id);
  if (!deleted) return next(budgetNotFound(id));
  return res.status(200).json({ data: { id, deleted: true } });
}

module.exports = { listBudgets, getBudget, getBudgetByEvent, createBudget, updateBudget, deleteBudget };
