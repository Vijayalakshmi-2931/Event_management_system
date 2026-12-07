const analyticsModel = require("../models/analyticsModel");

function getDashboardAnalytics(req, res, next) {
  try {
    const database = req.app.locals.database;
    if (!database) {
      const error = new Error("SQLite database is unavailable.");
      error.status = 503;
      error.code = "DATABASE_UNAVAILABLE";
      throw error;
    }

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    return res.status(200).json({
      data: {
        ...analyticsModel.getDashboardAnalytics(database, today),
        generated_at: now.toISOString(),
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getDashboardAnalytics };
