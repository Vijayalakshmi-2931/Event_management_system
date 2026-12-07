function getHealth(req, res, next) {
  try {
    const result = req.app.locals.database.prepare("SELECT 1 AS connected").get();
    if (result.connected !== 1) {
      throw new Error("SQLite connection check returned an unexpected result.");
    }

    return res.status(200).json({
      status: "ok",
      service: "eventsphere-api",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    error.status = 503;
    error.code = "DATABASE_UNAVAILABLE";
    error.message = "SQLite database connection check failed.";
    return next(error);
  }
}

module.exports = { getHealth };
