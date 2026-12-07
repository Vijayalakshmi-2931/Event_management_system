const expenseModel = require("./expenseModel");

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function getDashboardAnalytics(database, today) {
  const eventCounts = database.prepare(`
    SELECT
      COUNT(*) AS total_events,
      SUM(CASE WHEN status = 'Completed' OR (status <> 'Cancelled' AND event_date < ?) THEN 1 ELSE 0 END) AS completed_events,
      SUM(CASE WHEN status NOT IN ('Cancelled', 'Completed') AND event_date >= ? THEN 1 ELSE 0 END) AS upcoming_events,
      SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled_events
    FROM events
  `).get(today, today);

  const attendeeCounts = database.prepare(`
    SELECT
      COUNT(*) AS total_registered_attendees,
      SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) AS active_attendees,
      SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled_attendees
    FROM attendees
  `).get();

  const budgetTotalsByCurrency = database.prepare(`
    SELECT currency, ROUND(COALESCE(SUM(total_budget), 0), 2) AS total
    FROM budgets
    GROUP BY currency
    ORDER BY currency
  `).all().map((row) => ({ currency: row.currency, amount: Number(row.total) }));

  const expenseTotalsByCurrency = database.prepare(`
    SELECT COALESCE(b.currency, 'INR') AS currency,
      ROUND(COALESCE(SUM(x.amount), 0), 2) AS total
    FROM expenses AS x
    LEFT JOIN budgets AS b ON b.event_id = x.event_id
    GROUP BY COALESCE(b.currency, 'INR')
    ORDER BY currency
  `).all().map((row) => ({ currency: row.currency, amount: Number(row.total) }));

  const eventStatistics = database.prepare(`
    SELECT CASE WHEN status = 'Cancelled' THEN 'cancelled'
      WHEN status = 'Completed' OR event_date < ? THEN 'completed' ELSE 'upcoming' END AS status,
      COUNT(*) AS count
    FROM events
    GROUP BY CASE WHEN status = 'Cancelled' THEN 'cancelled'
      WHEN status = 'Completed' OR event_date < ? THEN 'completed' ELSE 'upcoming' END
    ORDER BY status
  `).all(today, today);

  const attendeeRegistrations = database.prepare(`
    SELECT registration_date, COUNT(*) AS total,
      SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) AS active,
      SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled
    FROM attendees
    GROUP BY registration_date
    ORDER BY registration_date
  `).all().map((row) => ({
    registration_date: row.registration_date,
    total: Number(row.total),
    active: Number(row.active),
    cancelled: Number(row.cancelled),
  }));

  const categoryDistribution = database.prepare(`
    SELECT event_type AS category, COUNT(*) AS count
    FROM events
    GROUP BY event_type
    ORDER BY event_type COLLATE NOCASE
  `).all().map((row) => ({ category: row.category, count: Number(row.count) }));

  const budgetUtilization = expenseModel.listBudgetSummaries(database).map((row) => ({
    ...row,
    total_budget: row.total_budget === null ? null : roundMoney(row.total_budget),
    total_expenses: roundMoney(row.total_expenses),
    remaining_budget: row.remaining_budget === null ? null : roundMoney(row.remaining_budget),
    budget_utilization_percentage: row.budget_utilization_percentage === null
      ? null
      : roundMoney(row.budget_utilization_percentage),
  }));

  return {
    summary: {
      total_events: Number(eventCounts.total_events),
      total_registered_attendees: Number(attendeeCounts.total_registered_attendees),
      active_attendees: Number(attendeeCounts.active_attendees),
      cancelled_attendees: Number(attendeeCounts.cancelled_attendees),
      completed_events: Number(eventCounts.completed_events),
      upcoming_events: Number(eventCounts.upcoming_events),
      cancelled_events: Number(eventCounts.cancelled_events),
      total_event_budget_by_currency: budgetTotalsByCurrency,
      total_recorded_expenses_by_currency: expenseTotalsByCurrency,
    },
    event_statistics: eventStatistics.reduce((result, row) => {
      result[row.status] = Number(row.count);
      return result;
    }, { completed: 0, upcoming: 0, cancelled: 0 }),
    attendee_registration_statistics: attendeeRegistrations,
    budget_utilization: budgetUtilization,
    event_category_distribution: categoryDistribution,
  };
}

module.exports = { getDashboardAnalytics };
