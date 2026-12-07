function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function formatDate(value) {
  if (!value) return "Date to be announced";
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(value);
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    .toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function formatTime(start, end) {
  if (!start) return "Time to be announced";
  return end ? `${start}–${end}` : start;
}

function formatAmount(amount, currency = "INR") {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(amount));
  } catch {
    return `${currency} ${Number(amount || 0).toLocaleString("en-IN")}`;
  }
}

function safeSubject(value) {
  return String(value || "EventSphere notification").replace(/[\r\n\t]+/g, " ").slice(0, 300).trim();
}

function layout({ preheader, title, content }) {
  const safePreheader = escapeHtml(preheader);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>${escapeHtml(title)}</title>
<style>body{margin:0;padding:0;background:#f2f6fc;font-family:Arial,Helvetica,sans-serif;color:#172b46}.wrap{width:100%;padding:28px 12px}.card{max-width:600px;margin:0 auto;background:#fff;border:1px solid #e1e9f4;border-radius:10px;overflow:hidden}.brand{padding:22px 28px;background:#102743;color:#fff;font-size:20px;font-weight:700;letter-spacing:.2px}.brand span{color:#4da0ff}.body{padding:30px 28px}.body h1{margin:0 0 12px;color:#122946;font-size:23px;line-height:1.3}.body p{margin:0 0 15px;color:#526680;font-size:15px;line-height:1.65}.details{margin:22px 0;padding:16px 18px;background:#f6f9fe;border:1px solid #e3ebf6;border-radius:7px}.details p{margin:0 0 9px;font-size:14px}.details p:last-child{margin-bottom:0}.details strong{color:#273e5d}.accent{color:#0861ee;font-weight:700}.footer{padding:16px 28px;background:#f8fafd;border-top:1px solid #edf1f7;color:#8391a7;font-size:11px;line-height:1.5}@media(max-width:480px){.wrap{padding:12px 8px}.brand{padding:18px 20px}.body{padding:23px 20px}.body h1{font-size:20px}.footer{padding:14px 20px}}</style></head>
<body><div style="display:none;max-height:0;overflow:hidden;opacity:0">${safePreheader}</div><div class="wrap"><div class="card"><div class="brand">Event<span>Sphere</span></div><div class="body">${content}</div><div class="footer">You are receiving this message from EventSphere. Please contact your event organizer if you need assistance.</div></div></div></body></html>`;
}

function renderAttendeeRegistrationConfirmation(attendee) {
  const name = escapeHtml(attendee.full_name || attendee.name || "Attendee");
  const eventName = escapeHtml(attendee.event_name || "your event");
  const date = escapeHtml(formatDate(attendee.event_date));
  const time = escapeHtml(formatTime(attendee.start_time, attendee.end_time));
  const venue = escapeHtml(attendee.venue || "Venue to be announced");
  const registrationId = escapeHtml(attendee.registration_id || "Not provided");
  const subject = safeSubject(`Registration confirmed: ${attendee.event_name || "EventSphere event"}`);
  const content = `<h1>Your registration is confirmed</h1><p>Hello ${name},</p><p>You're registered for <span class="accent">${eventName}</span>. We look forward to seeing you there.</p><div class="details"><p><strong>Registration reference</strong><br>${registrationId}</p><p><strong>Event</strong><br>${eventName}</p><p><strong>Date</strong><br>${date}</p><p><strong>Time</strong><br>${time}</p><p><strong>Venue</strong><br>${venue}</p></div><p>Please keep this email for your records.</p>`;
  return {
    subject,
    html: layout({ preheader: `Your registration for ${attendee.event_name || "the event"} is confirmed.`, title: subject, content }),
    text: `Your registration is confirmed\n\nHello ${attendee.full_name || attendee.name || "Attendee"},\nYou're registered for ${attendee.event_name || "your event"}.\nRegistration reference: ${attendee.registration_id || "Not provided"}\nDate: ${formatDate(attendee.event_date)}\nTime: ${formatTime(attendee.start_time, attendee.end_time)}\nVenue: ${attendee.venue || "Venue to be announced"}\n\nPlease keep this email for your records.`,
  };
}

function renderUpcomingEventReminder({ event }) {
  const eventName = escapeHtml(event.event_name || event.name || "EventSphere event");
  const date = escapeHtml(formatDate(event.event_date || event.date));
  const time = escapeHtml(formatTime(event.start_time || event.startTime, event.end_time || event.endTime));
  const venue = escapeHtml(event.venue || "Venue to be announced");
  const subject = safeSubject(`Reminder: ${event.event_name || event.name || "Upcoming EventSphere event"}`);
  const content = `<h1>Your event is coming up</h1><p>This is a reminder about your upcoming EventSphere event. We look forward to welcoming you.</p><div class="details"><p><strong>Event</strong><br>${eventName}</p><p><strong>Date</strong><br>${date}</p><p><strong>Time</strong><br>${time}</p><p><strong>Venue</strong><br>${venue}</p></div>`;
  return {
    subject,
    html: layout({ preheader: `A reminder for ${event.event_name || event.name || "your upcoming event"}.`, title: subject, content }),
    text: `Your event is coming up\n\nThis is a reminder about your upcoming EventSphere event.\nEvent: ${event.event_name || event.name || "EventSphere event"}\nDate: ${formatDate(event.event_date || event.date)}\nTime: ${formatTime(event.start_time || event.startTime, event.end_time || event.endTime)}\nVenue: ${event.venue || "Venue to be announced"}`,
  };
}

function renderExpenseDecisionNotification(expense) {
  const approved = expense.approval_status === "Approved";
  if (!approved && expense.approval_status !== "Rejected") {
    throw new Error("Expense decision email requires an Approved or Rejected status.");
  }
  const status = approved ? "Approved" : "Rejected";
  const expenseTitle = escapeHtml(expense.expense_title || "Expense request");
  const eventName = escapeHtml(expense.event_name || "EventSphere event");
  const amount = escapeHtml(formatAmount(expense.amount, expense.budget_currency || "INR"));
  const remarks = String(expense.approval_remarks || "").trim();
  const remarksHtml = remarks ? `<p><strong>Remarks</strong><br>${escapeHtml(remarks)}</p>` : "";
  const subject = safeSubject(`Expense ${status.toLowerCase()}: ${expense.expense_title || "Expense request"}`);
  const content = `<h1>Expense ${status.toLowerCase()}</h1><p>The following expense request has been <span class="accent">${status.toLowerCase()}</span>.</p><div class="details"><p><strong>Expense</strong><br>${expenseTitle}</p><p><strong>Event</strong><br>${eventName}</p><p><strong>Amount</strong><br>${amount}</p>${remarksHtml}</div>`;
  return {
    subject,
    html: layout({ preheader: `Expense request ${status.toLowerCase()}: ${expense.expense_title || "Expense request"}.`, title: subject, content }),
    text: `Expense ${status.toLowerCase()}\n\nExpense: ${expense.expense_title || "Expense request"}\nEvent: ${expense.event_name || "EventSphere event"}\nAmount: ${formatAmount(expense.amount, expense.budget_currency || "INR")}${remarks ? `\nRemarks: ${remarks}` : ""}`,
  };
}

module.exports = {
  escapeHtml,
  renderAttendeeRegistrationConfirmation,
  renderUpcomingEventReminder,
  renderExpenseDecisionNotification,
};
