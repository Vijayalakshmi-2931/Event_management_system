const expenseSelect = `
  SELECT
    x.id,
    x.event_id,
    x.budget_id,
    x.expense_title,
    x.description,
    x.category,
    x.amount,
    x.expense_date,
    x.approval_status,
    x.approved_by,
    x.approval_date,
    x.approval_remarks,
    x.created_at,
    x.updated_at,
    e.event_name,
    e.event_date,
    e.venue,
    b.currency AS budget_currency
  FROM expenses AS x
  JOIN events AS e ON e.id = x.event_id
  LEFT JOIN budgets AS b ON b.id = x.budget_id
`;

const summarySelect = `
  SELECT
    e.id AS event_id,
    e.event_name,
    b.id AS budget_id,
    b.total_budget,
    b.currency,
    COALESCE(SUM(x.amount), 0) AS total_expenses
  FROM events AS e
  LEFT JOIN budgets AS b ON b.event_id = e.id
  LEFT JOIN expenses AS x ON x.event_id = e.id
`;

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function presentSummary(row) {
  if (!row) return null;

  const hasBudget = row.total_budget !== null;
  const totalExpenses = roundMoney(Number(row.total_expenses));
  const totalBudget = hasBudget ? Number(row.total_budget) : null;

  return {
    event_id: row.event_id,
    event_name: row.event_name,
    budget_id: row.budget_id,
    currency: row.currency,
    total_budget: totalBudget === null ? null : roundMoney(totalBudget),
    total_expenses: totalExpenses,
    remaining_budget: totalBudget === null ? null : roundMoney(totalBudget - totalExpenses),
    budget_utilization_percentage: totalBudget === null ? null : roundMoney((totalExpenses / totalBudget) * 100),
    over_budget: totalBudget !== null && totalExpenses > totalBudget,
  };
}

function listExpenses(database) {
  return database.prepare(`${expenseSelect} ORDER BY x.expense_date DESC, x.id DESC`).all();
}

function findExpenseById(database, id) {
  return database.prepare(`${expenseSelect} WHERE x.id = ?`).get(id);
}

function listExpensesByEventId(database, eventId) {
  return database.prepare(`${expenseSelect} WHERE x.event_id = ? ORDER BY x.expense_date DESC, x.id DESC`).all(eventId);
}

function listPendingExpenses(database) {
  return database.prepare(`${expenseSelect} WHERE x.approval_status = 'Pending' ORDER BY x.expense_date ASC, x.id ASC`).all();
}

function getApprovalSummary(database) {
  const rows = database.prepare(`
    SELECT
      x.approval_status,
      COALESCE(b.currency, 'INR') AS currency,
      COUNT(x.id) AS count,
      COALESCE(SUM(x.amount), 0) AS amount
    FROM expenses AS x
    LEFT JOIN budgets AS b ON b.event_id = x.event_id
    GROUP BY x.approval_status, COALESCE(b.currency, 'INR')
  `).all();
  const emptyBucket = () => ({ count: 0, amount: 0, amount_by_currency: {} });
  const summary = {
    pending: emptyBucket(),
    approved: emptyBucket(),
    rejected: emptyBucket(),
    total: emptyBucket(),
  };
  for (const row of rows) {
    const key = row.approval_status.toLowerCase();
    const amount = Number(row.amount);
    const count = Number(row.count);
    for (const bucket of [summary[key], summary.total]) {
      bucket.count += count;
      bucket.amount = roundMoney(bucket.amount + amount);
      bucket.amount_by_currency[row.currency] = roundMoney((bucket.amount_by_currency[row.currency] || 0) + amount);
    }
  }
  return summary;
}

function decideExpense(database, id, decision, { approvedBy, remarks }) {
  return database.transaction(() => {
    const existing = findExpenseById(database, id);
    if (!existing) return { expense: null, alreadyProcessed: false };
    if (existing.approval_status !== "Pending") {
      return { expense: existing, alreadyProcessed: true };
    }

    const decisionDate = new Date().toISOString();
    database.prepare(`
      UPDATE expenses
      SET approval_status = @approval_status,
          approved_by = @approved_by,
          approval_date = @approval_date,
          approval_remarks = @approval_remarks,
          updated_at = @updated_at
      WHERE id = @id AND approval_status = 'Pending'
    `).run({
      id,
      approval_status: decision,
      approved_by: approvedBy,
      approval_date: decisionDate,
      approval_remarks: remarks,
      updated_at: decisionDate,
    });

    return { expense: findExpenseById(database, id), alreadyProcessed: false };
  })();
}

function listBudgetSummaries(database) {
  const rows = database.prepare(`${summarySelect} GROUP BY e.id, b.id ORDER BY e.id ASC`).all();
  return rows.map(presentSummary);
}

function getEventBudgetSummary(database, eventId) {
  const row = database.prepare(`${summarySelect} WHERE e.id = ? GROUP BY e.id, b.id`).get(eventId);
  return presentSummary(row);
}

function existingBudgetId(database, eventId) {
  return database.prepare("SELECT id FROM budgets WHERE event_id = ?").get(eventId)?.id ?? null;
}

function createExpense(database, expense) {
  return database.transaction(() => {
    const event = database.prepare("SELECT id FROM events WHERE id = ?").get(expense.event_id);
    if (!event) {
      const error = new Error(`Event ${expense.event_id} was not found.`);
      error.status = 404;
      error.code = "EVENT_NOT_FOUND";
      throw error;
    }

    const result = database.prepare(`
      INSERT INTO expenses (
        event_id, budget_id, expense_title, description, category, amount, expense_date
      ) VALUES (
        @event_id, @budget_id, @expense_title, @description, @category, @amount, @expense_date
      )
    `).run({ ...expense, budget_id: existingBudgetId(database, expense.event_id) });

    return findExpenseById(database, Number(result.lastInsertRowid));
  })();
}

function updateExpense(database, id, expense) {
  return database.transaction(() => {
    const existing = findExpenseById(database, id);
    if (!existing) return null;

    const event = database.prepare("SELECT id FROM events WHERE id = ?").get(expense.event_id);
    if (!event) {
      const error = new Error(`Event ${expense.event_id} was not found.`);
      error.status = 404;
      error.code = "EVENT_NOT_FOUND";
      throw error;
    }

    database.prepare(`
      UPDATE expenses
      SET event_id = @event_id,
          budget_id = @budget_id,
          expense_title = @expense_title,
          description = @description,
          category = @category,
          amount = @amount,
          expense_date = @expense_date,
          approval_status = 'Pending',
          approved_by = NULL,
          approval_date = NULL,
          approval_remarks = '',
          updated_at = @updated_at
      WHERE id = @id
    `).run({
      ...expense,
      id,
      budget_id: existingBudgetId(database, expense.event_id),
      updated_at: new Date().toISOString(),
    });

    return findExpenseById(database, id);
  })();
}

function deleteExpense(database, id) {
  return database.transaction(() => {
    const existing = findExpenseById(database, id);
    if (!existing) return null;
    database.prepare("DELETE FROM expenses WHERE id = ?").run(id);
    return existing;
  })();
}

module.exports = {
  listExpenses,
  findExpenseById,
  listExpensesByEventId,
  listPendingExpenses,
  getApprovalSummary,
  decideExpense,
  listBudgetSummaries,
  getEventBudgetSummary,
  createExpense,
  updateExpense,
  deleteExpense,
};
