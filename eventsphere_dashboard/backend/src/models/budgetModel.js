const budgetSelect = `
  SELECT
    b.id,
    b.event_id,
    b.total_budget,
    b.currency,
    b.created_at,
    b.updated_at,
    e.event_name,
    e.event_type,
    e.event_date,
    e.venue
  FROM budgets AS b
  JOIN events AS e ON e.id = b.event_id
`;

function createHttpError(status, code, message) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function listBudgets(database) {
  return database.prepare(`${budgetSelect} ORDER BY b.id ASC`).all();
}

function findBudgetById(database, id) {
  return database.prepare(`${budgetSelect} WHERE b.id = ?`).get(id);
}

function findBudgetByEventId(database, eventId) {
  return database.prepare(`${budgetSelect} WHERE b.event_id = ?`).get(eventId);
}

function createBudget(database, budget) {
  return database.transaction(() => {
    const event = database.prepare("SELECT id FROM events WHERE id = ?").get(budget.event_id);
    if (!event) {
      throw createHttpError(404, "EVENT_NOT_FOUND", `Event ${budget.event_id} was not found.`);
    }

    if (findBudgetByEventId(database, budget.event_id)) {
      throw createHttpError(409, "BUDGET_ALREADY_ASSIGNED", `Event ${budget.event_id} already has a budget assigned.`);
    }

    const result = database.prepare(`
      INSERT INTO budgets (event_id, total_budget, currency)
      VALUES (@event_id, @total_budget, @currency)
    `).run(budget);

    return findBudgetById(database, Number(result.lastInsertRowid));
  })();
}

function updateBudget(database, id, budget) {
  return database.transaction(() => {
    const existing = findBudgetById(database, id);
    if (!existing) return null;

    database.prepare(`
      UPDATE budgets
      SET total_budget = @total_budget,
          currency = @currency,
          updated_at = @updated_at
      WHERE id = @id
    `).run({
      id,
      total_budget: budget.total_budget,
      currency: budget.currency ?? existing.currency,
      updated_at: new Date().toISOString(),
    });

    return findBudgetById(database, id);
  })();
}

function deleteBudget(database, id) {
  return database.transaction(() => {
    const existing = findBudgetById(database, id);
    if (!existing) return false;

    database.prepare("DELETE FROM budgets WHERE id = ?").run(id);
    return true;
  })();
}

module.exports = {
  listBudgets,
  findBudgetById,
  findBudgetByEventId,
  createBudget,
  updateBudget,
  deleteBudget,
};
