/* ==========================================================================
   lib/dates.js: date & time formatting
   --------------------------------------------------------------------------
   All user-visible dates and times go through here, using the tablet's own
   locale (12-hour with AM/PM in the US, 24-hour elsewhere).

   Reads/writes: nothing.  Depends on: nothing.
   ========================================================================== */

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const longDateFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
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
