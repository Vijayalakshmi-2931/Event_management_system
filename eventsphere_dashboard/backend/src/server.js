const app = require("./app");
const { host, port } = require("./config/env");
const { initializeDatabase } = require("./config/database");
const { createNotificationService } = require("./services/notificationService");
const { createReminderScheduler } = require("./services/reminderScheduler");
const { loadReminderConfig } = require("./config/reminderConfig");

let database;
let reminderScheduler;

try {
  database = initializeDatabase();
  app.locals.database = database.connection;
  app.locals.notificationService = createNotificationService({ database: database.connection });
  reminderScheduler = createReminderScheduler({
    database: database.connection,
    notificationService: app.locals.notificationService,
    config: loadReminderConfig(),
  });
  app.locals.reminderScheduler = reminderScheduler;

  // Local development remains loopback-only. Container deployments set HOST=0.0.0.0
  // so the service is reachable over the private Docker network.
  const server = app.listen(port, host, () => {
    console.log(`EventSphere API listening on http://localhost:${port}`);
  });

  server.on("error", (error) => {
    console.error("EventSphere API failed to start:", error);
    reminderScheduler.stop();
    database.connection.close();
    process.exitCode = 1;
  });

  server.on("close", () => {
    reminderScheduler.stop();
    if (database.connection.open) database.connection.close();
  });

  const shutdown = () => server.close();
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  reminderScheduler.start();
} catch (error) {
  console.error("EventSphere backend startup failed:", error.message || error);
  if (database?.connection?.open) database.connection.close();
  process.exitCode = 1;
}
