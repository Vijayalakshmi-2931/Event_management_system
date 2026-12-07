function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const malformedJson = error.type === "entity.parse.failed";
  const databaseError = typeof error.code === "string" && error.code.startsWith("SQLITE_");
  const databaseConstraint = databaseError && error.code.startsWith("SQLITE_CONSTRAINT");
  const status = malformedJson || databaseConstraint
    ? 400
    : Number.isInteger(error.status) && error.status >= 400 && error.status < 600
      ? error.status
      : 500;

  let code = error.code || (status === 500 ? "INTERNAL_SERVER_ERROR" : "REQUEST_ERROR");
  let message = status === 500 ? "An unexpected server error occurred." : error.message;
  if (malformedJson) {
    code = "MALFORMED_JSON";
    message = "Request body contains invalid JSON.";
  } else if (databaseError && databaseConstraint) {
    code = "DATABASE_CONSTRAINT_VIOLATION";
    message = "The submitted record violates a database constraint. Check the submitted fields.";
  } else if (databaseError) {
    code = "DATABASE_ERROR";
    message = "A database operation failed.";
  }

  if (status === 500 || databaseError) {
    console.error(error);
  }

  return res.status(status).json({ error: { code, message } });
}

module.exports = errorHandler;
