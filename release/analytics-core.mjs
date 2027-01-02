// Shared Kuwait-day analytics primitives (methodology v2, 2027-01-02).
// Server time is the only reference: Asia/Kuwait is UTC+03:00 year-round.
// A Kuwait day is the half-open interval [00:00, next 00:00) Kuwait time,
// i.e. [21:00 UTC previous day, 21:00 UTC). Previous days are never folded
// into "today", and nothing here deletes or resets historical rows.
export const METHODOLOGY_VERSION = "v2";
export const METHODOLOGY_SINCE = "2027-01-02";
export const TIMEZONE = "Asia/Kuwait";
const OFFSET = 3 * 3600000;
export const DAY_MS = 86400000;

export const kuwaitDay = (now = Date.now()) =>
  new Date(now + OFFSET).toISOString().slice(0, 10);
export const kuwaitHour = (now = Date.now()) =>
  new Date(now + OFFSET).getUTCHours();
export const kuwaitClock = (now = Date.now()) =>
  new Date(now + OFFSET).toISOString().slice(11, 16);
// UTC hour bucket key used by the legacy `metrics` table.
export const utcHourKey = (now = Date.now()) =>
  new Date(now).toISOString().slice(0, 13);

export const isDay = (s) =>
  typeof s === "string" &&
  /^20\d\d-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(Date.parse(s)).toISOString().slice(0, 10) === s;
export const shiftDay = (day, n) =>
  new Date(Date.parse(day) + n * DAY_MS).toISOString().slice(0, 10);
export function enumerateDays(from, to) {
  const days = [];
  for (let d = from; d <= to; d = shiftDay(d, 1)) days.push(d);
  return days;
}

const bad = () => {
  throw new Response(null, { status: 400 });
};

// Resolve the requested period. Default is today only (Kuwait), never a
// trailing window and never cumulative. `period=all` is the explicit
// "since measurement began" view and is labelled as such by callers.
export function parsePeriod(params, now = Date.now()) {
  const today = kuwaitDay(now);
  const period = params.get("period");
  const fromParam = params.get("from");
  const toParam = params.get("to");
  for (const key of ["period", "from", "to"])
    if (params.getAll(key).length > 1) bad();
  let kind, from, to;
  if (period && period !== "custom" && (fromParam || toParam)) bad();
  if (period === "custom" && !fromParam && !toParam) bad();
  if (!period && !fromParam && !toParam) {
    kind = "today";
    from = to = today;
  } else if (period === "today") {
    kind = "today";
    from = to = today;
  } else if (period === "yesterday") {
    kind = "yesterday";
    from = to = shiftDay(today, -1);
  } else if (period === "7d" || period === "30d") {
    kind = period;
    to = today;
    from = shiftDay(today, period === "7d" ? -6 : -29);
  } else if (period === "all") {
    kind = "all";
    from = null; // resolved from coverage by the caller
    to = today;
  } else if (period === "custom" || (!period && (fromParam || toParam))) {
    kind = "custom";
    to = toParam || today;
    from = fromParam || to;
  } else bad();
  if (from && !isDay(from)) bad();
  if (!isDay(to) || to > today) bad();
  if (from && (from > to || Date.parse(to) - Date.parse(from) > 92 * DAY_MS))
    bad();
  const days = from ? enumerateDays(from, to).length : null;
  return {
    kind,
    from,
    to,
    today,
    days,
    includesToday: to >= today && (!from || from <= today),
    // Previous comparable window: same length, immediately before `from`.
    previous:
      from && kind !== "all"
        ? { from: shiftDay(from, -days), to: shiftDay(from, -1) }
        : null,
  };
}

// Rate with an honest denominator: null (rendered "—") when unavailable.
export const rate = (numerator, denominator) =>
  denominator === null || denominator === undefined || denominator <= 0
    ? null
    : numerator / denominator;
export function delta(current, previous) {
  if (current === null || previous === null || previous === undefined)
    return { diff: null, percent: null };
  return {
    diff: current - previous,
    percent: previous === 0 ? null : (current - previous) / previous,
  };
}

// Traffic classification (spec 5.1): qualified use, known automated/test,
// or unclassified. This never claims to catch every bot.
export function trafficClass(headers) {
  const ua = headers.get("User-Agent") || "";
  const purpose = [headers.get("Purpose"), headers.get("Sec-Purpose")].join(
    " ",
  );
  if (
    /bot\b|crawler|spider|headless|preview|monitor|uptime/i.test(ua) ||
    /prefetch|prerender/i.test(purpose)
  )
    return "automated";
  if (!ua) return "unclassified";
  return "qualified";
}
export const optedOut = (headers) =>
  headers.get("Sec-GPC") === "1" || headers.get("DNT") === "1";

// CSV with formula-injection defence; same filters/rows as the JSON view.
export function csvCell(value) {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
}
export const toCsv = (header, rows) =>
  [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") +
  "\r\n";

// Fill a daily series so every date in range appears (0 when the source is
// healthy, null when the day predates measurement coverage).
export function dailySeries(days, rows, coverageStart) {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  return days.map((day) => {
    const row = byDay.get(day);
    if (row) return { day, ...row.values };
    const unavailable = coverageStart && day < coverageStart;
    return { day, unavailable: !!unavailable };
  });
}
