const { matchedData } = require("express-validator");
const expenseModel = require("../models/expenseModel");

function databaseFrom(req) {
  return req.app.locals.database;
}

function expenseNotFound(id) {
  const error = new Error(`Expense ${id} was not found.`);
  error.status = 404;
  error.code = "EXPENSE_NOT_FOUND";
  return error;
}

function eventNotFound(id) {
  const error = new Error(`Event ${id} was not found.`);
  error.status = 404;
  error.code = "EVENT_NOT_FOUND";
  return error;
}

function listExpenses(req, res) {
  const database = databaseFrom(req);
  return res.status(200).json({
    data: expenseModel.listExpenses(database),
    budget_summaries: expenseModel.listBudgetSummaries(database),
    approval_summary: expenseModel.getApprovalSummary(database),
  });
}

function listPendingApprovals(req, res) {
  const database = databaseFrom(req);
  return res.status(200).json({
    data: expenseModel.listPendingExpenses(database),
    approval_summary: expenseModel.getApprovalSummary(database),
  });
}

function getApprovalSummary(req, res) {
  return res.status(200).json({ data: expenseModel.getApprovalSummary(databaseFrom(req)) });
}

async function decideApproval(req, res, next, decision) {
  const database = databaseFrom(req);
  const id = Number(req.params.id);
  const input = matchedData(req, { locations: ["body"] });
  try {
    const result = expenseModel.decideExpense(database, id, decision, {
      approvedBy: input.approved_by || "Organizer",
      remarks: input.approval_remarks ?? "",
    });
    if (!result.expense) return next(expenseNotFound(id));
    if (result.alreadyProcessed) {
      const error = new Error(`Expense ${id} has already been ${result.expense.approval_status.toLowerCase()}.`);
      error.status = 409;
      error.code = "EXPENSE_ALREADY_PROCESSED";
      return next(error);
    }
    let notificationResult;
    try {
      notificationResult = req.app.locals.notificationService
        ? await req.app.locals.notificationService.sendExpenseDecisionNotification(result.expense)
        : { skipped: true, error_message: "Notification service is unavailable." };
    } catch {
      console.warn("[notifications] Expense decision notification could not be recorded.");
      notificationResult = { skipped: true, error_message: "Notification could not be recorded." };
    }
    return res.status(200).json({
      data: result.expense,
      notification: notificationSummary(notificationResult),
      approval_summary: expenseModel.getApprovalSummary(database),
      budget_summary: expenseModel.getEventBudgetSummary(database, result.expense.event_id),
    });
  } catch (error) {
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

function approveExpense(req, res, next) {
  return decideApproval(req, res, next, "Approved");
}

function rejectExpense(req, res, next) {
  return decideApproval(req, res, next, "Rejected");
}

function getExpense(req, res, next) {
  const database = databaseFrom(req);
  const expense = expenseModel.findExpenseById(database, Number(req.params.id));
  if (!expense) return next(expenseNotFound(req.params.id));
  return res.status(200).json({
    data: expense,
    budget_summary: expenseModel.getEventBudgetSummary(database, expense.event_id),
  });
}

function listExpensesByEvent(req, res, next) {
  const database = databaseFrom(req);
  const eventId = Number(req.params.eventId);
  const budgetSummary = expenseModel.getEventBudgetSummary(database, eventId);
  if (!budgetSummary) return next(eventNotFound(eventId));
  return res.status(200).json({
    data: expenseModel.listExpensesByEventId(database, eventId),
    budget_summary: budgetSummary,
  });
}

function createExpense(req, res, next) {
  const database = databaseFrom(req);
  const expense = matchedData(req, { locations: ["body"] });
  expense.description = expense.description ?? "";

  try {
    const created = expenseModel.createExpense(database, expense);
    return res.status(201).json({
      data: created,
      budget_summary: expenseModel.getEventBudgetSummary(database, created.event_id),
    });
  } catch (error) {
    return next(error);
  }
}

function updateExpense(req, res, next) {
  const database = databaseFrom(req);
  const id = Number(req.params.id);
  const expense = matchedData(req, { locations: ["body"] });
  expense.description = expense.description ?? "";

  try {
    const updated = expenseModel.updateExpense(database, id, expense);
    if (!updated) return next(expenseNotFound(id));
    return res.status(200).json({
      data: updated,
      budget_summary: expenseModel.getEventBudgetSummary(database, updated.event_id),
    });
  } catch (error) {
    return next(error);
  }
}

function deleteExpense(req, res, next) {
  const database = databaseFrom(req);
  const id = Number(req.params.id);
  const deletedExpense = expenseModel.deleteExpense(database, id);
  if (!deletedExpense) return next(expenseNotFound(id));
  return res.status(200).json({
    data: { id, deleted: true },
    budget_summary: expenseModel.getEventBudgetSummary(database, deletedExpense.event_id),
  });
}

module.exports = {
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
};
