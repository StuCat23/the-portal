/* ==========================================================================
   lib/dates.js: date & time formatting
   --------------------------------------------------------------------------
   All user-visible dates and times go through here, using the tablet's own
   locale (12-hour with AM/PM in the US, 24-hour elsewhere).

   Reads/writes: nothing.  Depends on: nothing.
   ========================================================================== */

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const longDateFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const compactDateFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const weekdayShortFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short' });

/** "7:05 PM" */
export function formatTime(date) {
  return timeFormat.format(date);
}

/** Split a time so the AM/PM can be styled separately: { time: "7:05", period: "PM" }.
    period is "" in 24-hour locales. */
export function timeParts(date) {
  const parts = timeFormat.formatToParts(date);
  const period = parts.find((p) => p.type === 'dayPeriod')?.value ?? '';
  const time = parts
    .filter((p) => p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .trim();
  return { time, period };
}

/** "Tuesday, December 15" */
export function formatLongDate(date) {
  return longDateFormat.format(date);
}

/** "Tue, Dec 15" */
export function formatCompactDate(date) {
  return compactDateFormat.format(date);
}

/** "Tue" */
export function formatWeekdayShort(date) {
  return weekdayShortFormat.format(date);
}

/** Local calendar date as "YYYY-MM-DD" (not UTC, unlike toISOString). */
export function isoDateLocal(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "YYYY-MM-DD" → a Date at local midnight that day. */
export function parseIsoDate(text) {
  const [y, m, d] = text.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const shortDateFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const shortDateYearFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

/** "Sat, Jan 3", plus the year when it isn't this year: "Sat, Jan 3, 2028" */
export function formatShortDate(date) {
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return (sameYear ? shortDateFormat : shortDateYearFormat).format(date);
}

/** Whole calendar days from today until "YYYY-MM-DD": 0 = today, 1 = tomorrow,
    negative = already passed. Rounding absorbs daylight-saving hour shifts. */
export function daysUntil(isoDate, from = new Date()) {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round((parseIsoDate(isoDate) - today) / 86_400_000);
}

/** Milliseconds until the next local midnight (for "the day changed" updates). */
export function msUntilMidnight(from = new Date()) {
  const midnight = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1);
  return midnight - from;
}

/** Local midnight at the start of the given day. */
export function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** The same time of day, n calendar days later (safe across daylight-saving changes). */
export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

const monthDayFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

/** "Dec 15 – 21" (or "Dec 29 – Jan 4"). Falls back to two dates on older browsers. */
export function formatDateRange(start, end) {
  if (typeof monthDayFormat.formatRange === 'function') return monthDayFormat.formatRange(start, end);
  return `${monthDayFormat.format(start)} – ${monthDayFormat.format(end)}`;
}

/** "22:30" → minutes after midnight (1350). */
export function parseClockTime(hhmm) {
  const [h, m = 0] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

/** Milliseconds from `now` until the clock next reads `hhmm` (always in the future). */
export function msUntilClockTime(hhmm, now = new Date()) {
  const mins = parseClockTime(hhmm);
  const next = new Date(now);
  next.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  return next - now;
}
