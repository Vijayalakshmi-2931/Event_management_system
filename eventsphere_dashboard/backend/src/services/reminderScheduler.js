const cron = require("node-cron");
const { loadReminderConfig } = require("../config/reminderConfig");
const reminderModel = require("../models/reminderModel");
const { localDateAt, localEventInstant } = require("../utils/eventTime");

const activeSchedulers = new WeakMap();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createReminderScheduler({ database, notificationService, config = loadReminderConfig(), cronScheduler = cron } = {}) {
  if (!database) throw new Error("Reminder scheduler requires the configured SQLite database connection.");
  if (!notificationService) throw new Error("Reminder scheduler requires the notification service.");

  let task = null;
  let running = false;

  async function runOnce(nowValue = new Date()) {
    if (!config.enabled) return { enabled: false, examined: 0, sent: 0, failed: 0, duplicates: 0, skipped: 0 };
    if (running) return { enabled: true, already_running: true, examined: 0, sent: 0, failed: 0, duplicates: 0, skipped: 0 };
    running = true;
    const summary = { enabled: true, examined: 0, sent: 0, failed: 0, duplicates: 0, skipped: 0 };
    try {
      const now = nowValue instanceof Date ? nowValue : new Date(nowValue);
      if (Number.isNaN(now.getTime())) throw new Error("Reminder scheduler received an invalid current time.");
      const localDate = localDateAt(now, config.timeZone);
      const candidates = reminderModel.listActiveAttendeesForUpcomingEvents(database, localDate);
      summary.examined = candidates.length;

      for (const attendee of candidates) {
        if (attendee.status !== "Active" || !emailPattern.test(String(attendee.email || "").trim())) {
          summary.skipped += 1;
          continue;
        }
        const eventStart = localEventInstant(attendee.event_date, attendee.start_time, config.timeZone);
        if (!eventStart || eventStart <= now) {
          summary.skipped += 1;
          continue;
        }
        const event = {
          id: attendee.event_id,
          event_name: attendee.event_name,
          event_date: attendee.event_date,
          start_time: attendee.start_time,
          end_time: attendee.end_time,
          venue: attendee.venue,
        };
        for (const leadHours of config.leadHours) {
          const scheduledAt = new Date(eventStart.getTime() - leadHours * 60 * 60 * 1000);
          if (scheduledAt > now) continue;
          try {
            const result = await notificationService.sendUpcomingEventReminder({
              attendee,
              event,
              scheduledReminderAt: scheduledAt.toISOString(),
            });
            if (result.duplicate) summary.duplicates += 1;
            else if (result.notification?.delivery_status === "Sent") summary.sent += 1;
            else if (result.notification?.delivery_status === "Failed") summary.failed += 1;
            else summary.skipped += 1;
          } catch (error) {
            summary.failed += 1;
            const code = String(error?.code || "UNKNOWN").toUpperCase().replace(/[^A-Z0-9_]/g, "").slice(0, 32) || "UNKNOWN";
            console.warn(`[reminder-scheduler] Reminder attempt failed (${code}).`);
          }
        }
      }
      return summary;
    } finally {
      running = false;
    }
  }

  function start() {
    if (!config.enabled) return { started: false, disabled: true };
    if (activeSchedulers.has(database)) return { started: false, duplicate: true };
    task = cronScheduler.schedule(config.checkCron, async () => {
      const result = await runOnce();
      if (result.failed) console.warn(`[reminder-scheduler] ${result.failed} reminder(s) failed.`);
    }, { timezone: config.timeZone, noOverlap: true });
    activeSchedulers.set(database, task);
    void runOnce().then((result) => {
      if (result.failed) console.warn(`[reminder-scheduler] ${result.failed} reminder(s) failed.`);
    }).catch((error) => {
      const code = String(error?.code || "UNKNOWN").toUpperCase().replace(/[^A-Z0-9_]/g, "").slice(0, 32) || "UNKNOWN";
      console.warn(`[reminder-scheduler] Initial reminder check failed (${code}).`);
    });
    console.log(`Automated event reminders enabled (${config.checkCron}, ${config.timeZone}).`);
    return { started: true };
  }

  function stop() {
    if (!task) return;
    task.stop();
    task.destroy?.();
    activeSchedulers.delete(database);
    task = null;
  }

  return { start, stop, runOnce, config };
}

module.exports = { createReminderScheduler };
