/* ==========================================================================
   lib/holidays.js: the next date of each yearly holiday
   --------------------------------------------------------------------------
   No UI. Turns the rules in COUNTDOWNS.holidays (config.js) into real
   dates, so the "Days Until" card can count down to them without anyone
   typing them in. Rules (see config.js for the list):
     { date: 'MM-DD' }                  same day every year
     { month, weekday, nth }            nth weekday of a month (nth -1 = last)
     { easter: offsetDays }             Easter Sunday, moved by offsetDays

   Reads/writes: nothing.  Depends on: lib/dates.js.
   ========================================================================== */

import { isoDateLocal, startOfDay } from './dates.js';

/** Each holiday on its next date from today (today counts), as
    [{ title, emoji, date: "YYYY-MM-DD" }]. Rules that can't be read are skipped. */
export function upcomingHolidays(rules, today = new Date()) {
  const start = startOfDay(today);
  return rules.flatMap((rule) => {
    // This year's date, or next year's if it has already passed.
    for (const year of [start.getFullYear(), start.getFullYear() + 1]) {
      const date = dateIn(rule, year);
      if (!date) return [];
      if (date >= start) return [{ title: String(rule.title ?? ''), emoji: String(rule.emoji ?? ''), date: isoDateLocal(date) }];
    }
    return [];
  });
}

/** The rule's date in a given year (local midnight), or null if it can't be read. */
function dateIn(rule, year) {
  if (typeof rule.date === 'string' && /^\d{2}-\d{2}$/.test(rule.date)) {
    const [month, day] = rule.date.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
  if (Number.isInteger(rule.easter)) {
    const easter = easterSunday(year);
    easter.setDate(easter.getDate() + rule.easter);
    return easter;
  }
  if (Number.isInteger(rule.month) && Number.isInteger(rule.weekday) && Number.isInteger(rule.nth)) {
    return nthWeekday(year, rule.month, rule.weekday, rule.nth);
  }
  return null;
}

/** e.g. nthWeekday(2026, 11, 4, 4) → the 4th Thursday of November 2026.
    nth -1 means the last one in the month. */
function nthWeekday(year, month, weekday, nth) {
  if (nth === -1) {
    const last = new Date(year, month, 0);                       // last day of the month
    last.setDate(last.getDate() - ((last.getDay() - weekday + 7) % 7));
    return last;
  }
  const first = new Date(year, month - 1, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  return new Date(year, month - 1, 1 + offset + (nth - 1) * 7);
}

/** Western (Gregorian) Easter Sunday: the "anonymous Gregorian" method. */
function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}
