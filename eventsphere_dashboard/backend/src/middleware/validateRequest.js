const { validationResult } = require("express-validator");

function validateRequest(req, res, next) {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  return res.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Request validation failed.",
      details: result.array().map(({ type, path, msg }) => ({ type, path, message: msg })),
    },
  });
}

module.exports = validateRequest;
