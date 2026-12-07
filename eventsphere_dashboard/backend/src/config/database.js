const fs = require("node:fs");
const path = require("node:path");
const Database = require("./sqliteDriver");

const backendRoot = path.resolve(__dirname, "../..");
const configuredPath = process.env.DB_PATH || "data/eventsphere.sqlite";
const databasePath = path.isAbsolute(configuredPath)
  ? configuredPath
  : path.resolve(backendRoot, configuredPath);

const schema = `
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_name TEXT NOT NULL CHECK (length(trim(event_name)) > 0),
    event_type TEXT NOT NULL CHECK (length(trim(event_type)) > 0),
    event_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    venue TEXT NOT NULL,
    expected_attendees INTEGER NOT NULL CHECK (typeof(expected_attendees) = 'integer' AND expected_attendees >= 0),
    status TEXT NOT NULL DEFAULT 'Planned' CHECK (status IN ('Planned', 'Active', 'Completed', 'Cancelled')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS attendees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    registration_id TEXT NOT NULL UNIQUE CHECK (length(trim(registration_id)) > 0),
    full_name TEXT NOT NULL CHECK (length(trim(full_name)) > 0),
    email TEXT NOT NULL CHECK (length(trim(email)) > 0),
    phone TEXT NOT NULL CHECK (length(trim(phone)) > 0),
    notes TEXT NOT NULL DEFAULT '',
    event_id INTEGER NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('General', 'VIP', 'Guest', 'Speaker', 'Sponsor', 'Volunteer')),
    registration_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Cancelled')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON UPDATE CASCADE ON DELETE RESTRICT
  );

  CREATE UNIQUE INDEX IF NOT EXISTS attendees_email_event_unique
    ON attendees(email COLLATE NOCASE, event_id);

  CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    total_budget REAL NOT NULL CHECK (typeof(total_budget) IN ('integer', 'real') AND total_budget > 0),
    currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON UPDATE CASCADE ON DELETE RESTRICT
  );

  CREATE UNIQUE INDEX IF NOT EXISTS budgets_event_id_unique
    ON budgets(event_id);

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    budget_id INTEGER,
    expense_title TEXT NOT NULL CHECK (length(trim(expense_title)) > 0 AND length(expense_title) <= 200),
    description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 2000),
    category TEXT NOT NULL CHECK (category IN ('Venue', 'Catering', 'Staffing', 'Marketing', 'Logistics', 'Equipment')),
    amount REAL NOT NULL CHECK (typeof(amount) IN ('integer', 'real') AND amount > 0),
    expense_date TEXT NOT NULL,
    approval_status TEXT NOT NULL DEFAULT 'Pending' CHECK (approval_status IN ('Pending', 'Approved', 'Rejected')),
    approved_by TEXT,
    approval_date TEXT,
    approval_remarks TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (budget_id) REFERENCES budgets(id) ON UPDATE CASCADE ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS expenses_event_date_idx
    ON expenses(event_id, expense_date, id);

  CREATE INDEX IF NOT EXISTS expenses_budget_id_idx
    ON expenses(budget_id);

  CREATE TABLE IF NOT EXISTS sponsorships (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    sponsor_name TEXT NOT NULL CHECK (length(trim(sponsor_name)) > 0 AND length(sponsor_name) <= 200),
    contact_person TEXT NOT NULL CHECK (length(trim(contact_person)) > 0 AND length(contact_person) <= 200),
    email TEXT NOT NULL CHECK (length(trim(email)) > 0 AND length(email) <= 254),
    phone TEXT NOT NULL CHECK (length(trim(phone)) > 0 AND length(phone) <= 40),
    sponsorship_category TEXT NOT NULL CHECK (sponsorship_category IN ('Title', 'Platinum', 'Gold', 'Silver', 'Bronze', 'Supporting')),
    sponsorship_amount REAL NOT NULL CHECK (typeof(sponsorship_amount) IN ('integer', 'real') AND sponsorship_amount > 0),
    payment_status TEXT NOT NULL DEFAULT 'Pledged' CHECK (payment_status IN ('Pledged', 'Paid')),
    description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 2000),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON UPDATE CASCADE ON DELETE RESTRICT
  );

  CREATE INDEX IF NOT EXISTS sponsorships_event_idx
    ON sponsorships(event_id, id);

  CREATE INDEX IF NOT EXISTS sponsorships_payment_status_idx
    ON sponsorships(payment_status, event_id);

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recipient_email TEXT CHECK (recipient_email IS NULL OR (length(trim(recipient_email)) > 0 AND length(recipient_email) <= 254)),
    notification_type TEXT NOT NULL CHECK (notification_type IN ('attendee_registration_confirmation', 'upcoming_event_reminder', 'expense_approval', 'expense_rejection')),
    subject TEXT NOT NULL CHECK (length(trim(subject)) > 0 AND length(subject) <= 300),
    related_event_id INTEGER,
    related_record_id INTEGER,
    delivery_status TEXT NOT NULL DEFAULT 'Pending' CHECK (delivery_status IN ('Pending', 'Sent', 'Failed')),
    delivery_mode TEXT NOT NULL DEFAULT 'test' CHECK (delivery_mode IN ('disabled', 'test', 'smtp')),
    scheduled_reminder_at TEXT,
    error_message TEXT,
    sent_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (related_event_id) REFERENCES events(id) ON UPDATE CASCADE ON DELETE SET NULL
  );

  -- EventSphere previously kept venue/resource schedules in browser storage.
  -- These tables persist the same concepts and refer to the existing events.
  CREATE TABLE IF NOT EXISTS venues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    venue_name TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(trim(venue_name)) > 0),
    location TEXT NOT NULL DEFAULT '',
    capacity INTEGER NOT NULL CHECK (typeof(capacity) = 'integer' AND capacity > 0),
    availability_status TEXT NOT NULL DEFAULT 'Available' CHECK (availability_status IN ('Available', 'Unavailable')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS resources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    resource_name TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(trim(resource_name)) > 0),
    category TEXT NOT NULL CHECK (length(trim(category)) > 0),
    total_quantity INTEGER NOT NULL CHECK (typeof(total_quantity) = 'integer' AND total_quantity > 0),
    availability_status TEXT NOT NULL DEFAULT 'Available' CHECK (availability_status IN ('Available', 'Unavailable')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS resource_assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    resource_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity > 0),
    status TEXT NOT NULL DEFAULT 'Assigned' CHECK (status IN ('Assigned', 'Cancelled')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (resource_id) REFERENCES resources(id) ON UPDATE CASCADE ON DELETE RESTRICT
  );

  CREATE INDEX IF NOT EXISTS resource_assignments_event_idx ON resource_assignments(event_id, status);
  CREATE INDEX IF NOT EXISTS resource_assignments_resource_idx ON resource_assignments(resource_id, status, event_id);

  CREATE INDEX IF NOT EXISTS notifications_recipient_created_idx
    ON notifications(recipient_email, created_at DESC, id DESC);

  CREATE INDEX IF NOT EXISTS notifications_status_created_idx
    ON notifications(delivery_status, created_at DESC, id DESC);

`;

const requiredColumns = [
  "id",
  "event_name",
  "event_type",
  "event_date",
  "start_time",
  "end_time",
  "venue",
  "expected_attendees",
  "status",
  "created_at",
  "updated_at",
];

const requiredAttendeeColumns = [
  "id",
  "registration_id",
  "full_name",
  "email",
  "phone",
  "notes",
  "event_id",
  "category",
  "registration_date",
  "status",
  "created_at",
  "updated_at",
];

const requiredBudgetColumns = [
  "id",
  "event_id",
  "total_budget",
  "currency",
  "created_at",
  "updated_at",
];

const requiredExpenseColumns = [
  "id",
  "event_id",
  "budget_id",
  "expense_title",
  "description",
  "category",
  "amount",
  "expense_date",
  "approval_status",
  "approved_by",
  "approval_date",
  "approval_remarks",
  "created_at",
  "updated_at",
];

const requiredSponsorshipColumns = [
  "id",
  "event_id",
  "sponsor_name",
  "contact_person",
  "email",
  "phone",
  "sponsorship_category",
  "sponsorship_amount",
  "payment_status",
  "description",
  "created_at",
  "updated_at",
];

const requiredNotificationColumns = [
  "id",
  "recipient_email",
  "notification_type",
  "subject",
  "related_event_id",
  "related_record_id",
  "delivery_status",
  "delivery_mode",
  "scheduled_reminder_at",
  "error_message",
  "sent_at",
  "created_at",
];

function initializeDatabase() {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });

  let connection;
  try {
    connection = new Database(databasePath);
    connection.pragma("journal_mode = WAL");
    connection.pragma("foreign_keys = ON");
    connection.exec(schema);

    const eventColumnsBeforeMigration = new Set(
      connection.prepare("PRAGMA table_info(events)").all().map((column) => column.name),
    );
    if (!eventColumnsBeforeMigration.has("status")) {
      connection.exec("ALTER TABLE events ADD COLUMN status TEXT NOT NULL DEFAULT 'Planned' CHECK (status IN ('Planned', 'Active', 'Completed', 'Cancelled'))");
    }

    const expenseColumnsBeforeMigration = new Set(
      connection.prepare("PRAGMA table_info(expenses)").all().map((column) => column.name),
    );
    const expenseApprovalMigration = [
      ["approval_status", "ALTER TABLE expenses ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'Pending' CHECK (approval_status IN ('Pending', 'Approved', 'Rejected'))"],
      ["approved_by", "ALTER TABLE expenses ADD COLUMN approved_by TEXT"],
      ["approval_date", "ALTER TABLE expenses ADD COLUMN approval_date TEXT"],
      ["approval_remarks", "ALTER TABLE expenses ADD COLUMN approval_remarks TEXT NOT NULL DEFAULT ''"],
    ];
    connection.transaction(() => {
      for (const [columnName, alterStatement] of expenseApprovalMigration) {
        if (!expenseColumnsBeforeMigration.has(columnName)) connection.exec(alterStatement);
      }
      connection.exec(`
        CREATE INDEX IF NOT EXISTS expenses_approval_status_idx
          ON expenses(approval_status, event_id, expense_date, id)
      `);
    })();

    // Earlier notification tables required a recipient address. Approval
    // decisions can have no organizer contact on file; keep that failed
    // attempt in history with a NULL recipient instead of inventing an email.
    let notificationInfo = connection.prepare("PRAGMA table_info(notifications)").all();
    if (!notificationInfo.some((column) => column.name === "scheduled_reminder_at")) {
      connection.exec("ALTER TABLE notifications ADD COLUMN scheduled_reminder_at TEXT");
      notificationInfo = connection.prepare("PRAGMA table_info(notifications)").all();
    }
    const recipientColumn = notificationInfo.find((column) => column.name === "recipient_email");
    if (recipientColumn?.notnull) {
      connection.transaction(() => {
        connection.exec(`
          CREATE TABLE notifications_migration (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipient_email TEXT CHECK (recipient_email IS NULL OR (length(trim(recipient_email)) > 0 AND length(recipient_email) <= 254)),
            notification_type TEXT NOT NULL CHECK (notification_type IN ('attendee_registration_confirmation', 'upcoming_event_reminder', 'expense_approval', 'expense_rejection')),
            subject TEXT NOT NULL CHECK (length(trim(subject)) > 0 AND length(subject) <= 300),
            related_event_id INTEGER,
            related_record_id INTEGER,
            delivery_status TEXT NOT NULL DEFAULT 'Pending' CHECK (delivery_status IN ('Pending', 'Sent', 'Failed')),
            delivery_mode TEXT NOT NULL DEFAULT 'test' CHECK (delivery_mode IN ('disabled', 'test', 'smtp')),
            scheduled_reminder_at TEXT,
            error_message TEXT,
            sent_at TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (related_event_id) REFERENCES events(id) ON UPDATE CASCADE ON DELETE SET NULL
          );
          INSERT INTO notifications_migration (
            id, recipient_email, notification_type, subject, related_event_id,
            related_record_id, delivery_status, delivery_mode, scheduled_reminder_at,
            error_message, sent_at, created_at
          ) SELECT id, recipient_email, notification_type, subject, related_event_id,
            related_record_id, delivery_status, delivery_mode, scheduled_reminder_at,
            error_message, sent_at, created_at
            FROM notifications;
          DROP TABLE notifications;
          ALTER TABLE notifications_migration RENAME TO notifications;
        `);
        connection.exec(`
          CREATE INDEX notifications_recipient_created_idx
            ON notifications(recipient_email, created_at DESC, id DESC);
          CREATE INDEX notifications_status_created_idx
            ON notifications(delivery_status, created_at DESC, id DESC);
          CREATE UNIQUE INDEX notifications_business_event_unique
            ON notifications(notification_type, related_record_id)
            WHERE related_record_id IS NOT NULL AND notification_type <> 'upcoming_event_reminder';
          CREATE UNIQUE INDEX notifications_reminder_unique
            ON notifications(notification_type, related_event_id, related_record_id, scheduled_reminder_at)
            WHERE notification_type = 'upcoming_event_reminder' AND scheduled_reminder_at IS NOT NULL;
        `);
      })();
    }

    connection.exec(`
      DROP INDEX IF EXISTS notifications_business_event_unique;
      DROP INDEX IF EXISTS notifications_reminder_unique;
      CREATE UNIQUE INDEX notifications_business_event_unique
        ON notifications(notification_type, related_record_id)
        WHERE related_record_id IS NOT NULL AND notification_type <> 'upcoming_event_reminder';
      CREATE UNIQUE INDEX notifications_reminder_unique
        ON notifications(notification_type, related_event_id, related_record_id, scheduled_reminder_at)
        WHERE notification_type = 'upcoming_event_reminder' AND scheduled_reminder_at IS NOT NULL;
    `);

    const columns = connection.prepare("PRAGMA table_info(events)").all();
    const presentColumns = new Set(columns.map((column) => column.name));
    const missingColumns = requiredColumns.filter((column) => !presentColumns.has(column));
    if (missingColumns.length > 0) {
      throw new Error(`The events table is missing required columns: ${missingColumns.join(", ")}`);
    }

    const attendeeColumns = connection.prepare("PRAGMA table_info(attendees)").all();
    const presentAttendeeColumns = new Set(attendeeColumns.map((column) => column.name));
    if (!presentAttendeeColumns.has("notes")) {
      connection.exec("ALTER TABLE attendees ADD COLUMN notes TEXT NOT NULL DEFAULT ''");
      presentAttendeeColumns.add("notes");
    }
    const missingAttendeeColumns = requiredAttendeeColumns.filter((column) => !presentAttendeeColumns.has(column));
    if (missingAttendeeColumns.length > 0) {
      throw new Error(`The attendees table is missing required columns: ${missingAttendeeColumns.join(", ")}`);
    }

    const attendeeForeignKeys = connection.pragma("foreign_key_list(attendees)");
    if (!attendeeForeignKeys.some((foreignKey) => (
      foreignKey.table === "events" && foreignKey.from === "event_id" && foreignKey.to === "id"
    ))) {
      throw new Error("The attendees.event_id foreign key to events.id is missing.");
    }

    const emailEventIndex = connection.pragma("index_list(attendees)")
      .find((index) => index.name === "attendees_email_event_unique");
    if (!emailEventIndex || emailEventIndex.unique !== 1) {
      throw new Error("The unique attendee email/event index is missing.");
    }

    const budgetColumns = connection.prepare("PRAGMA table_info(budgets)").all();
    const presentBudgetColumns = new Set(budgetColumns.map((column) => column.name));
    const missingBudgetColumns = requiredBudgetColumns.filter((column) => !presentBudgetColumns.has(column));
    if (missingBudgetColumns.length > 0) {
      throw new Error(`The budgets table is missing required columns: ${missingBudgetColumns.join(", ")}`);
    }

    const budgetForeignKeys = connection.pragma("foreign_key_list(budgets)");
    if (!budgetForeignKeys.some((foreignKey) => (
      foreignKey.table === "events" && foreignKey.from === "event_id" && foreignKey.to === "id"
    ))) {
      throw new Error("The budgets.event_id foreign key to events.id is missing.");
    }

    const budgetEventIndex = connection.pragma("index_list(budgets)")
      .find((index) => index.name === "budgets_event_id_unique");
    if (!budgetEventIndex || budgetEventIndex.unique !== 1) {
      throw new Error("The unique budget event index is missing.");
    }

    const expenseColumns = connection.prepare("PRAGMA table_info(expenses)").all();
    const presentExpenseColumns = new Set(expenseColumns.map((column) => column.name));
    const missingExpenseColumns = requiredExpenseColumns.filter((column) => !presentExpenseColumns.has(column));
    if (missingExpenseColumns.length > 0) {
      throw new Error(`The expenses table is missing required columns: ${missingExpenseColumns.join(", ")}`);
    }

    const expenseForeignKeys = connection.pragma("foreign_key_list(expenses)");
    if (!expenseForeignKeys.some((foreignKey) => (
      foreignKey.table === "events" && foreignKey.from === "event_id" && foreignKey.to === "id"
    )) || !expenseForeignKeys.some((foreignKey) => (
      foreignKey.table === "budgets" && foreignKey.from === "budget_id" && foreignKey.to === "id"
    ))) {
      throw new Error("The expenses table is missing its event or budget foreign key.");
    }

    const expenseIndexes = connection.pragma("index_list(expenses)").map((index) => index.name);
    if (!expenseIndexes.includes("expenses_event_date_idx")
      || !expenseIndexes.includes("expenses_budget_id_idx")
      || !expenseIndexes.includes("expenses_approval_status_idx")) {
      throw new Error("The expected expense indexes are missing.");
    }

    const sponsorshipColumns = connection.prepare("PRAGMA table_info(sponsorships)").all();
    const presentSponsorshipColumns = new Set(sponsorshipColumns.map((column) => column.name));
    const missingSponsorshipColumns = requiredSponsorshipColumns.filter((column) => !presentSponsorshipColumns.has(column));
    if (missingSponsorshipColumns.length > 0) {
      throw new Error(`The sponsorships table is missing required columns: ${missingSponsorshipColumns.join(", ")}`);
    }

    const sponsorshipForeignKeys = connection.pragma("foreign_key_list(sponsorships)");
    if (!sponsorshipForeignKeys.some((foreignKey) => (
      foreignKey.table === "events" && foreignKey.from === "event_id" && foreignKey.to === "id"
    ))) {
      throw new Error("The sponsorships.event_id foreign key to events.id is missing.");
    }

    const sponsorshipIndexes = connection.pragma("index_list(sponsorships)").map((index) => index.name);
    if (!sponsorshipIndexes.includes("sponsorships_event_idx") || !sponsorshipIndexes.includes("sponsorships_payment_status_idx")) {
      throw new Error("The expected sponsorship indexes are missing.");
    }

    const notificationColumns = connection.prepare("PRAGMA table_info(notifications)").all();
    const presentNotificationColumns = new Set(notificationColumns.map((column) => column.name));
    const missingNotificationColumns = requiredNotificationColumns.filter((column) => !presentNotificationColumns.has(column));
    if (missingNotificationColumns.length > 0) {
      throw new Error(`The notifications table is missing required columns: ${missingNotificationColumns.join(", ")}`);
    }

    const notificationForeignKeys = connection.pragma("foreign_key_list(notifications)");
    if (!notificationForeignKeys.some((foreignKey) => (
      foreignKey.table === "events" && foreignKey.from === "related_event_id" && foreignKey.to === "id"
    ))) {
      throw new Error("The notifications.related_event_id foreign key to events.id is missing.");
    }

    const notificationIndexes = connection.pragma("index_list(notifications)").map((index) => index.name);
    if (!notificationIndexes.includes("notifications_recipient_created_idx")
      || !notificationIndexes.includes("notifications_status_created_idx")
      || !notificationIndexes.includes("notifications_business_event_unique")
      || !notificationIndexes.includes("notifications_reminder_unique")) {
      throw new Error("The expected notification indexes are missing.");
    }

    const check = connection.prepare("SELECT 1 AS connected").get();
    if (check.connected !== 1) {
      throw new Error("SQLite connection check returned an unexpected result.");
    }

    console.log(`SQLite database connection established: ${databasePath}`);
    return { connection, databasePath };
  } catch (error) {
    if (connection && connection.open) {
      connection.close();
    }
    throw error;
  }
}

module.exports = { initializeDatabase };
