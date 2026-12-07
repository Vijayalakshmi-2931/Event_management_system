const sponsorshipSelect = `
  SELECT
    s.id,
    s.event_id,
    s.sponsor_name,
    s.contact_person,
    s.email,
    s.phone,
    s.sponsorship_category,
    s.sponsorship_amount,
    s.payment_status,
    s.description,
    s.created_at,
    s.updated_at,
    e.event_name,
    e.event_date,
    e.venue
  FROM sponsorships AS s
  JOIN events AS e ON e.id = s.event_id
`;

const eventSummarySelect = `
  SELECT
    e.id AS event_id,
    e.event_name,
    COALESCE(SUM(s.sponsorship_amount), 0) AS total_sponsorship_amount,
    COALESCE(SUM(CASE WHEN s.payment_status = 'Paid' THEN s.sponsorship_amount ELSE 0 END), 0) AS total_sponsorship_revenue_received,
    COALESCE(SUM(CASE WHEN s.payment_status = 'Pledged' THEN s.sponsorship_amount ELSE 0 END), 0) AS total_pledged_amount,
    COUNT(s.id) AS sponsorship_count,
    COALESCE(SUM(CASE WHEN s.payment_status = 'Paid' THEN 1 ELSE 0 END), 0) AS paid_sponsorship_count
  FROM events AS e
  LEFT JOIN sponsorships AS s ON s.event_id = e.id
`;

function createHttpError(status, code, message) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function listSponsorships(database) {
  return database.prepare(`${sponsorshipSelect} ORDER BY s.id ASC`).all();
}

function findSponsorshipById(database, id) {
  return database.prepare(`${sponsorshipSelect} WHERE s.id = ?`).get(id);
}

function listSponsorshipsByEventId(database, eventId) {
  return database.prepare(`${sponsorshipSelect} WHERE s.event_id = ? ORDER BY s.id ASC`).all(eventId);
}

function listEventSummaries(database) {
  return database.prepare(`${eventSummarySelect} GROUP BY e.id ORDER BY e.id ASC`).all();
}

function getEventSummary(database, eventId) {
  return database.prepare(`${eventSummarySelect} WHERE e.id = ? GROUP BY e.id`).get(eventId);
}

function getRevenueSummary(database) {
  return database.prepare(`
    SELECT
      COALESCE(SUM(sponsorship_amount), 0) AS total_sponsorship_amount,
      COALESCE(SUM(CASE WHEN payment_status = 'Paid' THEN sponsorship_amount ELSE 0 END), 0) AS total_sponsorship_revenue_received,
      COALESCE(SUM(CASE WHEN payment_status = 'Pledged' THEN sponsorship_amount ELSE 0 END), 0) AS total_pledged_amount,
      COUNT(*) AS sponsorship_count,
      COALESCE(SUM(CASE WHEN payment_status = 'Paid' THEN 1 ELSE 0 END), 0) AS paid_sponsorship_count
    FROM sponsorships
  `).get();
}

function requireEvent(database, eventId) {
  if (!database.prepare("SELECT id FROM events WHERE id = ?").get(eventId)) {
    throw createHttpError(404, "EVENT_NOT_FOUND", `Event ${eventId} was not found.`);
  }
}

function createSponsorship(database, sponsorship) {
  return database.transaction(() => {
    requireEvent(database, sponsorship.event_id);
    const result = database.prepare(`
      INSERT INTO sponsorships (
        event_id, sponsor_name, contact_person, email, phone,
        sponsorship_category, sponsorship_amount, payment_status, description
      ) VALUES (
        @event_id, @sponsor_name, @contact_person, @email, @phone,
        @sponsorship_category, @sponsorship_amount, @payment_status, @description
      )
    `).run(sponsorship);
    return findSponsorshipById(database, Number(result.lastInsertRowid));
  })();
}

function updateSponsorship(database, id, sponsorship) {
  return database.transaction(() => {
    const existing = findSponsorshipById(database, id);
    if (!existing) return null;
    requireEvent(database, sponsorship.event_id);
    database.prepare(`
      UPDATE sponsorships
      SET event_id = @event_id,
          sponsor_name = @sponsor_name,
          contact_person = @contact_person,
          email = @email,
          phone = @phone,
          sponsorship_category = @sponsorship_category,
          sponsorship_amount = @sponsorship_amount,
          payment_status = @payment_status,
          description = @description,
          updated_at = @updated_at
      WHERE id = @id
    `).run({
      ...sponsorship,
      payment_status: sponsorship.payment_status ?? existing.payment_status,
      id,
      updated_at: new Date().toISOString(),
    });
    return findSponsorshipById(database, id);
  })();
}

function deleteSponsorship(database, id) {
  return database.transaction(() => {
    const existing = findSponsorshipById(database, id);
    if (!existing) return null;
    database.prepare("DELETE FROM sponsorships WHERE id = ?").run(id);
    return existing;
  })();
}

module.exports = {
  listSponsorships,
  findSponsorshipById,
  listSponsorshipsByEventId,
  listEventSummaries,
  getEventSummary,
  getRevenueSummary,
  createSponsorship,
  updateSponsorship,
  deleteSponsorship,
};
