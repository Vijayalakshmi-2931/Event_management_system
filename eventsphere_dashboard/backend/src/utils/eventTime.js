function parseDateParts(value) {
  const match = typeof value === "string" && value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const parts = match.slice(1).map(Number);
  const check = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (check.getUTCFullYear() !== parts[0] || check.getUTCMonth() !== parts[1] - 1 || check.getUTCDate() !== parts[2]) return null;
  return parts;
}

function parseTimeParts(value) {
  const match = typeof value === "string" && value.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const parts = [Number(match[1]), Number(match[2]), Number(match[3] || 0)];
  if (parts[0] > 23 || parts[1] > 59 || parts[2] > 59) return null;
  return parts;
}

function dateTimeParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map(({ type, value }) => [type, Number(value)]));
}

function localEventInstant(eventDate, startTime, timeZone) {
  const date = parseDateParts(eventDate);
  const time = parseTimeParts(startTime);
  if (!date || !time) return null;
  const target = Date.UTC(date[0], date[1] - 1, date[2], time[0], time[1], time[2]);
  let candidate = target;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const local = dateTimeParts(new Date(candidate), timeZone);
    const represented = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second);
    candidate += target - represented;
  }
  const verified = dateTimeParts(new Date(candidate), timeZone);
  if (verified.year !== date[0] || verified.month !== date[1] || verified.day !== date[2]
    || verified.hour !== time[0] || verified.minute !== time[1] || verified.second !== time[2]) return null;
  return new Date(candidate);
}

function localDateAt(instant, timeZone) {
  const parts = dateTimeParts(instant, timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

module.exports = { localEventInstant, localDateAt };
