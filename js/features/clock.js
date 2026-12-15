/* ==========================================================================
   features/clock.js: the big gold-framed clock and date
   --------------------------------------------------------------------------
   Fills the [data-clock="time" | "period" | "date"] elements inside the root.
   Uses the tablet's locale: 12-hour with AM/PM in the US, 24-hour elsewhere.

   Ticks once per minute, aligned to the start of each minute. Re-syncs
   when the page becomes visible again, because tablets freeze timers while
   asleep.

   Reads/writes: nothing.  Depends on: nothing.
   ========================================================================== */

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

let els = null;
let timer = null;

export function init(root) {
  els = {
    time: root.querySelector('[data-clock="time"]'),
    period: root.querySelector('[data-clock="period"]'),
    date: root.querySelector('[data-clock="date"]'),
  };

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
  // Split "7:05 PM" into "7:05" and "PM" so the period can be styled smaller.
  const parts = timeFormat.formatToParts(now);
  const period = parts.find((p) => p.type === 'dayPeriod')?.value ?? '';
  const time = parts
    .filter((p) => p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .trim();

  els.time.textContent = time;
  els.period.textContent = period;
  els.period.hidden = !period;
  els.date.textContent = dateFormat.format(now);
}
