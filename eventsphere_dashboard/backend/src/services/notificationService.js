const nodemailer = require("nodemailer");
const { loadNotificationConfig, validateNotificationConfig } = require("../config/notificationConfig");
const notificationModel = require("../models/notificationModel");
const templates = require("../templates/notificationTemplates");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const safeTransportCodes = new Set(["EAUTH", "ECONNECTION", "ETIMEDOUT", "ESOCKET", "EENVELOPE", "ESMTP", "ESECURITY", "EINVALID", "EPIPE", "ECONNREFUSED", "ENOTFOUND"]);

function safeErrorMessage(error) {
  const code = String(error?.code || "").toUpperCase();
  const safeCode = safeTransportCodes.has(code) ? code : "UNKNOWN";
  return `Email delivery failed (${safeCode}).`;
}

function createTransport(config) {
  if (config.mode === "test") return nodemailer.createTransport({ jsonTransport: true });
  if (config.mode !== "smtp") return null;
  return nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpSecure,
    ...(config.smtpUser ? { auth: { user: config.smtpUser, pass: config.smtpPass } } : {}),
  });
}

function createNotificationService({ database, config = loadNotificationConfig(), transporter } = {}) {
  if (!database) throw new Error("Notification service requires the configured SQLite database connection.");
  validateNotificationConfig(config);
  const mailTransport = transporter || createTransport(config);
  const from = config.mode === "test" ? "EventSphere Test <no-reply@eventsphere.test>" : config.smtpFrom;

  async function sendNotification({
    recipientEmail,
    notificationType,
    subject,
    relatedEventId = null,
    relatedRecordId = null,
    scheduledReminderAt = null,
    html,
    text,
  }) {
    const recipient = String(recipientEmail || "").trim();
    if (!Number.isSafeInteger(Number(relatedRecordId)) || Number(relatedRecordId) <= 0) {
      return { success: false, skipped: true, error_message: "A valid related record is required for duplicate prevention." };
    }

    const duplicate = notificationModel.findBusinessEventNotification(
      database, notificationType, relatedRecordId, relatedEventId, scheduledReminderAt,
    );
    if (duplicate) {
      return {
        success: duplicate.delivery_status === "Sent",
        duplicate: true,
        notification: duplicate,
        delivery_mode: duplicate.delivery_mode,
      };
    }

    let notification;
    try {
      notification = notificationModel.createNotification(database, {
        recipient_email: recipient || null,
        notification_type: notificationType,
        subject,
        related_event_id: relatedEventId,
        related_record_id: relatedRecordId,
        delivery_mode: config.mode,
        scheduled_reminder_at: scheduledReminderAt,
      });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        const existing = notificationModel.findBusinessEventNotification(
          database, notificationType, relatedRecordId, relatedEventId, scheduledReminderAt,
        );
        if (existing) return { success: existing.delivery_status === "Sent", duplicate: true, notification: existing, delivery_mode: existing.delivery_mode };
      }
      throw error;
    }

    if (!emailPattern.test(recipient)) {
      const failed = notificationModel.updateDelivery(database, notification.id, {
        status: "Failed",
        errorMessage: "Recipient email is missing or invalid.",
      });
      return { success: false, notification: failed, delivery_mode: config.mode };
    }

    if (config.mode === "disabled") {
      const failed = notificationModel.updateDelivery(database, notification.id, {
        status: "Failed",
        errorMessage: "Notification delivery is disabled by configuration.",
      });
      return { success: false, notification: failed, delivery_mode: config.mode };
    }

    if (config.mode === "smtp" && !config.smtpAllowedRecipients.includes(recipient.toLowerCase())) {
      const failed = notificationModel.updateDelivery(database, notification.id, {
        status: "Failed",
        errorMessage: "Recipient is not included in SMTP_ALLOWED_RECIPIENTS.",
      });
      return { success: false, notification: failed, delivery_mode: config.mode };
    }

    try {
      await mailTransport.sendMail({ from, to: recipient, subject, html, text });
      const sent = notificationModel.updateDelivery(database, notification.id, {
        status: "Sent",
        sentAt: new Date().toISOString(),
      });
      return { success: true, notification: sent, delivery_mode: config.mode };
    } catch (error) {
      const errorMessage = safeErrorMessage(error);
      const failed = notificationModel.updateDelivery(database, notification.id, {
        status: "Failed",
        errorMessage,
      });
      const rawCode = String(error?.code || "").toUpperCase();
      const safeCode = safeTransportCodes.has(rawCode) ? rawCode : "UNKNOWN";
      console.warn(`[notifications] Notification ${notification.id} failed (${safeCode}).`);
      return { success: false, notification: failed, delivery_mode: config.mode };
    }
  }

  async function sendAttendeeRegistrationConfirmation(attendee) {
    const email = templates.renderAttendeeRegistrationConfirmation(attendee);
    return sendNotification({
      recipientEmail: attendee.email,
      notificationType: "attendee_registration_confirmation",
      subject: email.subject,
      relatedEventId: attendee.event_id,
      relatedRecordId: attendee.id,
      html: email.html,
      text: email.text,
    });
  }

  async function sendUpcomingEventReminder({ attendee, event, scheduledReminderAt }) {
    if (!scheduledReminderAt || Number.isNaN(Date.parse(scheduledReminderAt))) {
      return { success: false, skipped: true, error_message: "A valid scheduled reminder time is required for duplicate prevention." };
    }
    const email = templates.renderUpcomingEventReminder({ event });
    return sendNotification({
      recipientEmail: attendee?.email,
      notificationType: "upcoming_event_reminder",
      subject: email.subject,
      relatedEventId: event?.id,
      relatedRecordId: attendee?.id,
      scheduledReminderAt,
      html: email.html,
      text: email.text,
    });
  }

  async function sendExpenseDecisionNotification(expense) {
    const notificationType = expense.approval_status === "Approved"
      ? "expense_approval"
      : expense.approval_status === "Rejected" ? "expense_rejection" : null;
    if (!notificationType) return { success: false, skipped: true, error_message: "Expense has no final approval decision." };
    const email = templates.renderExpenseDecisionNotification(expense);
    // Only use a contact attached to the event/expense data. Never invent a
    // recipient or route organizer decisions to an unrelated global mailbox.
    const recipientEmail = expense.organizer_email || expense.contact_email || String(process.env.ORGANIZER_EMAIL || "").trim();
    return sendNotification({
      recipientEmail,
      notificationType,
      subject: email.subject,
      relatedEventId: expense.event_id,
      relatedRecordId: expense.id,
      html: email.html,
      text: email.text,
    });
  }

  return {
    sendAttendeeRegistrationConfirmation,
    sendUpcomingEventReminder,
    sendExpenseDecisionNotification,
  };
}

module.exports = { createNotificationService, safeErrorMessage };
