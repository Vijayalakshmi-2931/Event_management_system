const cron = require("node-cron");

function parseBoolean(value, name, fallback = false) {
  if (value === undefined || value === "") return fallback;
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  throw new Error(`${name} must be true or false.`);
}

function parseLeadHours(value) {
  const entries = String(value || "24").split(",").map((part) => Number(part.trim()));
  if (!entries.length || entries.some((hours) => !Number.isFinite(hours) || hours <= 0 || hours > 8760)) {
    throw new Error("REMINDER_LEAD_HOURS must be a comma-separated list of positive hours up to one year.");
  }
  return [...new Set(entries)].sort((a, b) => b - a);
}

function loadReminderConfig(env = process.env) {
  const enabled = parseBoolean(env.REMINDERS_ENABLED, "REMINDERS_ENABLED", false);
  const checkCron = String(env.REMINDER_CHECK_CRON || "*/15 * * * *").trim();
  const timeZone = String(env.EVENT_TIME_ZONE || "Asia/Kolkata").trim();
  if (!cron.validate(checkCron)) throw new Error("REMINDER_CHECK_CRON must be a valid cron expression.");
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
  } catch {
    throw new Error("EVENT_TIME_ZONE must be a valid IANA time zone.");
  }
  return { enabled, checkCron, timeZone, leadHours: parseLeadHours(env.REMINDER_LEAD_HOURS) };
}

module.exports = { loadReminderConfig };
