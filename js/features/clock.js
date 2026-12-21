/* ==========================================================================
   features/clock.js: the gold bar's title, date and time
   --------------------------------------------------------------------------
   Fills the [data-clock="title" | "date" | "date-short" | "time" | "period"] elements
   inside the root (the masthead). The title comes from HOME.title in
   config.js. (The timer seal is features/timer.js.)
   Uses the tablet's locale: 12-hour with AM/PM in the US, 24-hour elsewhere.

   Ticks once per minute, aligned to the start of each minute. Re-syncs
   when the page becomes visible again, because tablets freeze timers while
   asleep.

   Reads/writes: nothing.  Depends on: lib/dates.js, lib/settings.js (HOME).
   ========================================================================== */

import { timeParts, formatLongDate, formatCompactDate } from '../lib/dates.js';
import { HOME } from '../lib/settings.js';

let els = null;
let timer = null;

export function init(root) {
  els = {
    time: root.querySelector('[data-clock="time"]'),
    period: root.querySelector('[data-clock="period"]'),
    date: root.querySelector('[data-clock="date"]'),
    dateShort: root.querySelector('[data-clock="date-short"]'),
  };
  root.querySelector('[data-clock="title"]').textContent = HOME.title;

  tick();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tick();
  });
}

/** Render now, then schedule the next render for the start of the next minute. */
function tick() {
  clearTimeout(timer);
  render(new Date());

  const now = Date.now();
  const msToNextMinute = 60_000 - (now % 60_000);
  timer = setTimeout(tick, msToNextMinute + 50);   // +50ms so we land just after the boundary
}

function render(now) {
  // "7:05" and "PM" are separate so the period can be styled smaller.
  const { time, period } = timeParts(now);
  els.time.textContent = time;
  els.period.textContent = period;
  els.period.hidden = !period;
  els.date.textContent = formatLongDate(now);
  els.dateShort.textContent = formatCompactDate(now);   // CSS picks one: short while a timer is set
}
