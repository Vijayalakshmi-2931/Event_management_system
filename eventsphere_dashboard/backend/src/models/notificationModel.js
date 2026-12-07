const notificationColumns = [
  "id", "recipient_email", "notification_type", "subject", "related_event_id",
  "related_record_id", "delivery_status", "delivery_mode", "scheduled_reminder_at",
  "error_message", "sent_at", "created_at",
];
const notificationFields = notificationColumns.join(", ");
const qualifiedNotificationFields = notificationColumns.map((field) => `n.${field}`).join(", ");

function listNotifications(database) {
  return database.prepare(`
    SELECT ${qualifiedNotificationFields}, e.event_name AS related_event_name
    FROM notifications AS n
    LEFT JOIN events AS e ON e.id = n.related_event_id
    ORDER BY n.created_at DESC, n.id DESC
  `).all();
}

function findNotificationById(database, id) {
  return database.prepare(`
    SELECT ${qualifiedNotificationFields}, e.event_name AS related_event_name
    FROM notifications AS n
    LEFT JOIN events AS e ON e.id = n.related_event_id
    WHERE n.id = ?
  `).get(id);
}

function findBusinessEventNotification(database, notificationType, relatedRecordId, relatedEventId, scheduledReminderAt) {
  if (relatedRecordId === null || relatedRecordId === undefined) return null;
  if (notificationType === "upcoming_event_reminder" && scheduledReminderAt) {
    return database.prepare(`
      SELECT ${notificationFields}
      FROM notifications
      WHERE notification_type = ? AND related_event_id = ?
        AND related_record_id = ? AND scheduled_reminder_at = ?
      LIMIT 1
    `).get(notificationType, relatedEventId, relatedRecordId, scheduledReminderAt);
  }
  return database.prepare(`
    SELECT ${notificationFields}
    FROM notifications
    WHERE notification_type = ?
      AND related_record_id = ?
    LIMIT 1
  `).get(notificationType, relatedRecordId);
}

function createNotification(database, notification) {
  const result = database.prepare(`
    INSERT INTO notifications (
      recipient_email, notification_type, subject, related_event_id,
      related_record_id, delivery_status, delivery_mode, scheduled_reminder_at
    ) VALUES (
      @recipient_email, @notification_type, @subject, @related_event_id,
      @related_record_id, 'Pending', @delivery_mode, @scheduled_reminder_at
    )
  `).run(notification);
  return findNotificationById(database, Number(result.lastInsertRowid));
}

function updateDelivery(database, id, { status, errorMessage = null, sentAt = null }) {
  database.prepare(`
    UPDATE notifications
    SET delivery_status = @status,
        error_message = @error_message,
        sent_at = @sent_at
    WHERE id = @id
  `).run({ id, status, error_message: errorMessage, sent_at: sentAt });
  return findNotificationById(database, id);
}

module.exports = {
  listNotifications,
  findNotificationById,
  findBusinessEventNotification,
  createNotification,
  updateDelivery,
};
