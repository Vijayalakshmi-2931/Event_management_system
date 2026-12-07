/* EventSphere Milestone 3 additions (loaded after script.js):
   1. Event sync  - mirrors events created/edited/deleted on the Events page to the REST API.
   2. Sponsorship - sponsor management page backed by /api/sponsorships.
   3. Notifications - notification/reminder history page backed by /api/notifications.
*/
(function () {
  "use strict";

  /* ---------------------------------------------------------------- Event sync */
  const SYNCED_IDS_KEY = "eventsphere.apiEventIds.v1";
  let syncChain = Promise.resolve();
  let lastSyncWarning = "";

  function readSyncedIds() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SYNCED_IDS_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.map(Number).filter(Number.isSafeInteger) : [];
    } catch (error) { return []; }
  }
  function writeSyncedIds(ids) {
    try { localStorage.setItem(SYNCED_IDS_KEY, JSON.stringify([...new Set(ids)])); } catch (error) { /* ignore */ }
  }
  function eventPayload(ev) {
    const venue = (typeof venues !== "undefined" && venues.find(item => item.id === ev.venueId)?.name) || "Unassigned";
    return {
      event_name: String(ev.name || "").trim(),
      event_type: String(ev.type || "").trim(),
      event_date: ev.date,
      start_time: ev.startTime,
      end_time: ev.endTime,
      venue,
      expected_attendees: Number(ev.attendees),
    };
  }

  async function runEventSync() {
    let list;
    try {
      list = await financeApiRequest("/events");
    } catch (error) {
      return { ok: false, message: error.message };
    }
    const remote = Array.isArray(list.data) ? list.data : [];
    const remoteById = new Map(remote.map(item => [item.id, item]));
    const claimed = new Set(events.map(ev => ev.apiId).filter(Boolean));
    let ids = readSyncedIds();
    let changed = false;
    const problems = [];

    for (const ev of events) {
      const payload = eventPayload(ev);
      const hash = JSON.stringify(payload);
      try {
        if (ev.apiId && !remoteById.has(ev.apiId)) { delete ev.apiId; delete ev.apiHash; changed = true; }
        if (!ev.apiId) {
          const match = remote.find(item => !claimed.has(item.id)
            && item.event_name === payload.event_name && item.event_date === payload.event_date);
          if (match) {
            ev.apiId = match.id; claimed.add(match.id);
            const response = await financeApiRequest(`/events/${match.id}`, { method: "PUT", body: JSON.stringify(payload) });
            ev.apiHash = JSON.stringify(eventPayload(ev)); void response;
          } else {
            const response = await financeApiRequest("/events", { method: "POST", body: JSON.stringify(payload) });
            ev.apiId = response.data.id; claimed.add(ev.apiId); ev.apiHash = hash;
          }
          ids.push(ev.apiId); changed = true;
        } else if (ev.apiHash !== hash) {
          await financeApiRequest(`/events/${ev.apiId}`, { method: "PUT", body: JSON.stringify(payload) });
          ev.apiHash = hash; changed = true;
        }
      } catch (error) {
        problems.push(`"${ev.name}": ${error.message}`);
      }
    }

    // Events deleted locally -> delete from the backend (only ids this browser synced).
    const liveApiIds = new Set(events.map(ev => ev.apiId).filter(Boolean));
    for (const id of [...ids]) {
      if (liveApiIds.has(id)) continue;
      if (!remoteById.has(id)) { ids = ids.filter(value => value !== id); continue; }
      try {
        await financeApiRequest(`/events/${id}`, { method: "DELETE" });
        ids = ids.filter(value => value !== id);
      } catch (error) {
        problems.push(`Deleted event "${remoteById.get(id).event_name}" is still in the backend: ${error.message}`);
        ids = ids.filter(value => value !== id); // do not retry forever
      }
    }

    writeSyncedIds(ids);
    if (changed) persistEvents();
    return { ok: problems.length === 0, message: problems.join(" ") };
  }

  function syncEvents() {
    syncChain = syncChain.then(runEventSync).then(result => {
      if (!result.ok && result.message && result.message !== lastSyncWarning) {
        lastSyncWarning = result.message;
        showToast(`Backend sync: ${result.message}`.slice(0, 220));
      } else if (result.ok) lastSyncWarning = "";
      return result;
    }, () => ({ ok: false, message: "" }));
    return syncChain;
  }

  // Make the budget / expense / attendee / sponsor pickers see freshly synced events.
  const originalLoadFinanceEvents = loadFinanceEvents;
  loadFinanceEvents = async function () { await syncEvents(); return originalLoadFinanceEvents(); };
  const originalLoadAttendeeEvents = loadAttendeeEvents;
  loadAttendeeEvents = async function () { await syncEvents(); return originalLoadAttendeeEvents(); };
  const originalLoadDashboard = loadOrganizerDashboard;
  loadOrganizerDashboard = async function () { await syncEvents(); return originalLoadDashboard(); };

  // Run after the existing create / edit / delete handlers have updated local state.
  addForm.addEventListener("submit", () => setTimeout(syncEvents, 0));
  editForm.addEventListener("submit", () => setTimeout(syncEvents, 0));
  tableBody.addEventListener("click", event => {
    if (event.target.closest('button[data-action="delete"]')) setTimeout(syncEvents, 0);
  });
  syncEvents();

  /* -------------------------------------------------------------- Sponsorships */
  const $ = id => document.getElementById(id);
  const sponsorForm = $("sponsorForm");
  let sponsorData = [];
  let sponsorSummary = null;
  let sponsorEvents = [];
  let sponsorEditingId = null;
  let sponsorBusy = false;

  function sponsorEventOptions(select, placeholder, keepValue) {
    const previous = keepValue ? select.value : "";
    select.replaceChildren(new Option(placeholder, ""));
    sponsorEvents.forEach(ev => select.appendChild(new Option(`${ev.event_name} (${formatDate(ev.event_date)})`, String(ev.id))));
    if (previous && sponsorEvents.some(ev => String(ev.id) === previous)) select.value = previous;
  }

  function renderSponsors() {
    const filter = $("sponsorEventFilter").value;
    const rows = sponsorData.filter(item => !filter || String(item.event_id) === filter);
    const table = $("sponsorsTable");
    table.replaceChildren();
    const received = rows.filter(item => item.payment_status === "Paid").reduce((sum, item) => sum + Number(item.sponsorship_amount), 0);
    const total = rows.reduce((sum, item) => sum + Number(item.sponsorship_amount), 0);
    $("sponsorTotalReceived").textContent = financeCurrency(received);
    $("sponsorTotalPledged").textContent = financeCurrency(total - received);
    $("sponsorTotalAll").textContent = financeCurrency(total);
    $("sponsorCount").textContent = String(rows.length);
    $("sponsorListSummary").textContent = `${rows.length} sponsor${rows.length === 1 ? "" : "s"}${filter ? " for the selected event" : ""}`;
    if (!rows.length) {
      table.innerHTML = '<tr><td colspan="7" class="finance-empty-state">No sponsors recorded yet.</td></tr>';
      return;
    }
    rows.forEach(item => {
      const row = document.createElement("tr");
      const statusClass = item.payment_status === "Paid" ? "status-approved" : "status-pending";
      row.innerHTML = `<td><strong>${escapeHtml(item.sponsor_name)}</strong><small class="finance-count">${escapeHtml(item.description || "")}</small></td>`
        + `<td>${escapeHtml(item.event_name || `Event ${item.event_id}`)}</td>`
        + `<td>${escapeHtml(item.contact_person)}<small class="finance-count">${escapeHtml(item.email)} · ${escapeHtml(item.phone)}</small></td>`
        + `<td>${escapeHtml(item.sponsorship_category)}</td>`
        + `<td>${escapeHtml(financeCurrency(item.sponsorship_amount))}</td>`
        + `<td><span class="status status-approval ${statusClass}">${escapeHtml(item.payment_status)}</span></td>`
        + `<td><div class="action-buttons"><button class="action-btn edit-btn" data-sponsor-action="edit" data-id="${escapeHtml(item.id)}" title="Edit sponsor" aria-label="Edit sponsor"><i class="fa-solid fa-pen"></i></button>`
        + `<button class="action-btn delete-btn" data-sponsor-action="delete" data-id="${escapeHtml(item.id)}" title="Delete sponsor" aria-label="Delete sponsor"><i class="fa-solid fa-trash"></i></button></div></td>`;
      table.appendChild(row);
    });
  }

  async function loadSponsors() {
    $("sponsorListMessage").textContent = "";
    try {
      await syncEvents();
      const [eventResponse, sponsorResponse] = await Promise.all([financeApiRequest("/events"), financeApiRequest("/sponsorships")]);
      sponsorEvents = Array.isArray(eventResponse.data) ? eventResponse.data : [];
      sponsorData = Array.isArray(sponsorResponse.data) ? sponsorResponse.data : [];
      sponsorSummary = sponsorResponse.revenue_summary || null;
      sponsorEventOptions($("sponsorEventSelect"), sponsorEvents.length ? "Select an event" : "No backend events yet — create one on the Events page", true);
      sponsorEventOptions($("sponsorEventFilter"), "All events", true);
      renderSponsors();
    } catch (error) {
      sponsorData = [];
      renderSponsors();
      $("sponsorListMessage").textContent = error.message;
      $("sponsorListMessage").classList.add("error");
    }
  }

  function resetSponsorForm() {
    sponsorEditingId = null;
    sponsorForm.reset();
    $("sponsorEventSelect").disabled = false;
    $("sponsorSubmitButton").textContent = "Add Sponsor";
    $("sponsorCancelEdit").classList.add("hidden");
    setFinanceMessage("sponsorFormMessage", "");
  }

  function sponsorPayload() {
    const data = new FormData(sponsorForm);
    return {
      event_id: Number(data.get("event_id")),
      sponsor_name: String(data.get("sponsor_name") || "").trim(),
      contact_person: String(data.get("contact_person") || "").trim(),
      email: String(data.get("email") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      sponsorship_category: String(data.get("sponsorship_category") || ""),
      sponsorship_amount: Number(data.get("sponsorship_amount")),
      payment_status: String(data.get("payment_status") || "Pledged"),
      description: String(data.get("description") || "").trim(),
    };
  }

  sponsorForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (sponsorBusy) return;
    const payload = sponsorPayload();
    if (!payload.event_id) return setFinanceMessage("sponsorFormMessage", "Select an event.", "error");
    if (!payload.sponsor_name) return setFinanceMessage("sponsorFormMessage", "Sponsor name is required.", "error");
    if (!payload.contact_person) return setFinanceMessage("sponsorFormMessage", "Contact person is required.", "error");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) return setFinanceMessage("sponsorFormMessage", "Enter a valid email address.", "error");
    const digits = payload.phone.replace(/\D/g, "");
    if (!/^\+?[\d\s().-]+$/.test(payload.phone) || digits.length < 7 || digits.length > 15) return setFinanceMessage("sponsorFormMessage", "Enter a valid phone number (7–15 digits).", "error");
    if (!payload.sponsorship_category) return setFinanceMessage("sponsorFormMessage", "Select a sponsorship category.", "error");
    if (!Number.isFinite(payload.sponsorship_amount) || payload.sponsorship_amount <= 0) return setFinanceMessage("sponsorFormMessage", "Enter a sponsorship amount greater than zero.", "error");
    sponsorBusy = true;
    $("sponsorSubmitButton").disabled = true;
    try {
      const editing = sponsorEditingId !== null;
      await financeApiRequest(editing ? `/sponsorships/${sponsorEditingId}` : "/sponsorships", {
        method: editing ? "PUT" : "POST", body: JSON.stringify(payload),
      });
      showToast(editing ? "Sponsor updated successfully." : "Sponsor added successfully.");
      resetSponsorForm();
      await loadSponsors();
    } catch (error) {
      setFinanceMessage("sponsorFormMessage", error.message, "error");
    } finally {
      sponsorBusy = false;
      $("sponsorSubmitButton").disabled = false;
    }
  });
  sponsorForm.addEventListener("reset", () => setTimeout(() => { if (sponsorEditingId === null) setFinanceMessage("sponsorFormMessage", ""); }, 0));
  $("sponsorCancelEdit").addEventListener("click", resetSponsorForm);
  $("sponsorEventFilter").addEventListener("change", renderSponsors);

  $("sponsorsTable").addEventListener("click", async event => {
    const button = event.target.closest("button[data-sponsor-action]");
    if (!button) return;
    const item = sponsorData.find(entry => String(entry.id) === button.dataset.id);
    if (!item) return;
    if (button.dataset.sponsorAction === "edit") {
      sponsorEditingId = item.id;
      const f = sponsorForm.elements;
      f.event_id.value = String(item.event_id); f.sponsor_name.value = item.sponsor_name;
      f.contact_person.value = item.contact_person; f.email.value = item.email; f.phone.value = item.phone;
      f.sponsorship_category.value = item.sponsorship_category; f.sponsorship_amount.value = item.sponsorship_amount;
      f.payment_status.value = item.payment_status; f.description.value = item.description || "";
      $("sponsorSubmitButton").textContent = "Update Sponsor";
      $("sponsorCancelEdit").classList.remove("hidden");
      setFinanceMessage("sponsorFormMessage", `Editing ${item.sponsor_name}.`);
      sponsorForm.scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (confirm(`Delete sponsor "${item.sponsor_name}"? This cannot be undone.`)) {
      try {
        await financeApiRequest(`/sponsorships/${item.id}`, { method: "DELETE" });
        showToast("Sponsor deleted successfully.");
        if (sponsorEditingId === item.id) resetSponsorForm();
        await loadSponsors();
      } catch (error) {
        $("sponsorListMessage").textContent = error.message;
        $("sponsorListMessage").classList.add("error");
      }
    }
  });

  /* ------------------------------------------------------------- Notifications */
  let notifications = [];
  function notifLabel(type) { return String(type || "").replace(/_/g, " ").replace(/^./, c => c.toUpperCase()); }

  function renderNotifications() {
    const filter = $("notifTypeFilter").value;
    const rows = notifications.filter(item => !filter || item.notification_type === filter);
    const table = $("notifTable");
    table.replaceChildren();
    const sent = rows.filter(item => item.delivery_status === "Sent").length;
    $("notifSummary").textContent = `${rows.length} notification${rows.length === 1 ? "" : "s"} · ${sent} sent · ${rows.length - sent} not sent`;
    if (!rows.length) {
      table.innerHTML = '<tr><td colspan="7" class="finance-empty-state">No notifications yet. Registering an attendee or approving/rejecting an expense creates one.</td></tr>';
      return;
    }
    rows.forEach(item => {
      const row = document.createElement("tr");
      const cls = item.delivery_status === "Sent" ? "status-approved" : item.delivery_status === "Failed" ? "status-rejected" : "status-pending";
      const when = String(item.sent_at || item.created_at || "").replace("T", " ").slice(0, 16);
      row.innerHTML = `<td>${escapeHtml(when)}</td><td>${escapeHtml(notifLabel(item.notification_type))}</td>`
        + `<td>${escapeHtml(item.related_event_name || "—")}</td><td>${escapeHtml(item.recipient_email || "—")}</td>`
        + `<td>${escapeHtml(item.subject || "—")}${item.error_message ? `<small class="finance-count">${escapeHtml(item.error_message)}</small>` : ""}</td>`
        + `<td><span class="status status-approval ${cls}">${escapeHtml(item.delivery_status)}</span></td>`
        + `<td>${escapeHtml(item.delivery_mode || "—")}</td>`;
      table.appendChild(row);
    });
  }

  async function loadNotifications() {
    $("notifMessage").textContent = "";
    try {
      const response = await financeApiRequest("/notifications");
      notifications = Array.isArray(response.data) ? response.data : [];
      const select = $("notifTypeFilter"), previous = select.value;
      select.replaceChildren(new Option("All types", ""));
      [...new Set(notifications.map(item => item.notification_type))].forEach(type => select.appendChild(new Option(notifLabel(type), type)));
      select.value = [...select.options].some(option => option.value === previous) ? previous : "";
      renderNotifications();
    } catch (error) {
      notifications = [];
      renderNotifications();
      $("notifMessage").textContent = error.message;
      $("notifMessage").classList.add("error");
    }
  }
  $("notifRefresh").addEventListener("click", loadNotifications);
  $("notifTypeFilter").addEventListener("change", renderNotifications);

  // Replace the placeholder bell handler with navigation to the history page.
  const bell = $("notificationsButton");
  const freshBell = bell.cloneNode(true);
  bell.replaceWith(freshBell);
  freshBell.addEventListener("click", () => setView("notifications"));

  /* ----------------------------------------------------------------- Routing */
  const originalSetView = setView;
  setView = function (view) {
    originalSetView(view);
    const selected = view || "dashboard";
    const isSponsors = selected === "sponsorships", isNotifs = selected === "notifications";
    $("sponsorshipsView").classList.toggle("hidden", !isSponsors);
    $("notificationsView").classList.toggle("hidden", !isNotifs);
    if (isSponsors || isNotifs) {
      document.querySelector(".search-wrap").classList.add("hidden");
      ["eventStats", "events", "eventForms"].forEach(id => $(id).classList.add("hidden"));
      $("pageTitle").textContent = isSponsors ? "Sponsorship Management" : "Notifications";
      $("pageSubtitle").textContent = isSponsors
        ? "Register sponsors and track pledged and received sponsorship revenue."
        : "History of registration confirmations, expense decisions and event reminders.";
    }
    if (isSponsors) loadSponsors();
    if (isNotifs) loadNotifications();
  };
  // Deep links such as index.html#sponsorships
  const hash = location.hash.replace("#", "");
  if (hash === "sponsorships" || hash === "notifications") setView(hash);
})();
