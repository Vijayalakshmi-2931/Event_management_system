const express = require("express");
const cors = require("cors");
const healthRoutes = require("./routes/healthRoutes");
const eventRoutes = require("./routes/eventRoutes");
const attendeeRoutes = require("./routes/attendeeRoutes");
const budgetRoutes = require("./routes/budgetRoutes");
const expenseRoutes = require("./routes/expenseRoutes");
const sponsorshipRoutes = require("./routes/sponsorshipRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const resourceUtilizationRoutes = require("./routes/resourceUtilizationRoutes");
const venueUtilizationRoutes = require("./routes/venueUtilizationRoutes");
const optimizationRoutes = require("./routes/optimizationRoutes");
const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");
const { corsOrigins } = require("./config/env");

const app = express();

app.disable("x-powered-by");
app.use(cors({
  origin(origin, callback) {
    // Requests without an Origin header (for example, local command-line checks) are allowed.
    if (!origin || corsOrigins.includes(origin)) {
      return callback(null, true);
    }
    const error = new Error("Origin is not allowed by CORS.");
    error.status = 403;
    error.code = "CORS_ORIGIN_DENIED";
    return callback(error);
  },
}));
app.use(express.json({ limit: "1mb" }));

app.use("/api", healthRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/attendees", attendeeRoutes);
app.use("/api/budgets", budgetRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/sponsorships", sponsorshipRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/resources", resourceUtilizationRoutes);
app.use("/api/venues", venueUtilizationRoutes);
app.use("/api/optimization", optimizationRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
