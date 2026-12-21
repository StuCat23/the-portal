/* ==========================================================================
   lib/calendar-data.js: fetches, caches and serves the family calendar
   --------------------------------------------------------------------------
   No UI: the Today card (features/calendar.js) and the This Week view
   (features/calendar-week.js) both read from here.

   Fetches /api/calendar (our Cloudflare function, which returns every
   iCloud calendar in ICS_URLS), reads each one with lib/ics.js, and keeps
   events from yesterday to CALENDAR.daysAhead days ahead.

   Refresh: every CALENDAR.refreshMinutes (15). After a network failure,
   retries every CALENDAR.retryMinutes. Also refreshes when the network
   comes back and when the screen wakes with stale data. If one calendar
   fails, its last good copy is kept. If everything fails, the whole cache
   stays on screen with state "offline".

   After every change it fires the document event "portal:calendar-updated".

   Reads/writes: localStorage "portal:calendar-cache:v1"
     { fetchedAt: ms,
       calendars: [{ index, sourceName }],
       events: [{ key, calendar: index, title, location, allDay, start: ms, end: ms }] }
   Depends on: lib/settings.js, lib/store.js, lib/ics.js, lib/dates.js.
   ========================================================================== */

import { CALENDAR } from './settings.js';
import { load, save } from './store.js';
import { parseCalendar } from './ics.js';
import { addDays, formatTime, startOfDay } from './dates.js';

const CACHE_KEY = 'calendar-cache:v1';
const REFRESH_MS = CALENDAR.refreshMinutes * 60_000;
const RETRY_MS = CALENDAR.retryMinutes * 60_000;
const FETCH_TIMEOUT_MS = 20_000;
const COLORS = ['burgundy', 'forest', 'sapphire', 'plum', 'copper', 'gold'];

// state: loading | ok | partial | offline | signed-out | not-configured | no-function
// signed-out: Cloudflare Access answered instead of the function (its sign-in expired).
let data = { state: 'loading', fetchedAt: null, failed: 0, calendars: [], events: [] };
let started = false;
let refreshTimer = null;
let inFlight = null;


/* ---------- Reading ------------------------------------------------------ */

/** Start fetching (safe to call more than once). */
export function startCalendarSync() {
  if (started) return;
  started = true;

  const cache = load(CACHE_KEY);
  if (Array.isArray(cache?.events) && Array.isArray(cache?.calendars)) {
    data = { state: 'ok', fetchedAt: cache.fetchedAt, failed: 0, calendars: withInfo(cache.calendars), events: cache.events };
  }
  refresh();

  window.addEventListener('online', refresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (!data.fetchedAt || Date.now() - data.fetchedAt >= REFRESH_MS)) refresh();
  });
}

/** [{ index, name, color }] in ICS_URLS order. */
export function getCalendars() {
  return data.calendars;
}

/** { state, fetchedAt, failed }. See the state list above. */
export function getStatus() {
  return { state: data.state, fetchedAt: data.fetchedAt, failed: data.failed };
}

/** Events overlapping the given day: all-day first, then by start time. */
export function getEventsForDay(day) {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = addDays(startOfDay(day), 1).getTime();
  return data.events
    .filter((e) => (e.end > e.start
      ? e.end > dayStart && e.start < dayEnd
      : e.start >= dayStart && e.start < dayEnd))
    .sort((a, b) => (b.allDay - a.allDay) || (a.start - b.start) || a.title.localeCompare(b.title));
}

/** The first event starting on or after the given time, or undefined. */
export function getNextEvent(after) {
  return data.events
    .filter((e) => e.start >= after.getTime())
    .sort((a, b) => a.start - b.start)[0];
}

/** The CSS color for a calendar, e.g. "var(--cal-forest)". */
export function calendarColor(index) {
  return `var(--cal-${calendarInfo(index).color})`;
}

/** "7:30 AM", "All day", or "Until 1:00 AM" for something that began the day before. */
export function timeLabel(event, day) {
  if (event.allDay) return 'All day';
  const dayStart = startOfDay(day).getTime();
  const dayEnd = addDays(startOfDay(day), 1).getTime();
  if (event.start < dayStart) return event.end <= dayEnd ? `Until ${formatTime(new Date(event.end))}` : 'All day';
  return formatTime(new Date(event.start));
}


/* ---------- Fetching ----------------------------------------------------- */

function refresh() {
  if (inFlight) return inFlight;
  clearTimeout(refreshTimer);

  inFlight = (async () => {
    try {
      const res = await fetchWithTimeout('/api/calendar');
      if (res.status === 404) return fail('no-function');        // e.g. served by dev-server.py
      // Our function never redirects or refuses: that's Cloudflare Access wanting a new sign-in.
      if (res.type === 'opaqueredirect' || res.status === 401 || res.status === 403) return fail('signed-out');
      const json = await res.json().catch(() => null);
      if (json?.error === 'not-configured') return fail('not-configured');
      if (!res.ok || !Array.isArray(json?.calendars)) throw new Error(`HTTP ${res.status}`);
      applyFresh(json.calendars);
      schedule(REFRESH_MS);
    } catch (err) {
      console.warn('[portal] calendar refresh failed:', err);
      fail('offline');
    }
  })().finally(() => { inFlight = null; });

  return inFlight;
}

async function fetchWithTimeout(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { signal: controller.signal, cache: 'no-store', redirect: 'manual' });
  } finally {
    clearTimeout(timeout);
  }
}

function applyFresh(feeds) {
  const today = startOfDay(new Date());
  const windowStart = addDays(today, -1);
  const windowEnd = addDays(today, CALENDAR.daysAhead + 1);
  const cache = load(CACHE_KEY);

  const calendars = [];
  const events = [];
  let failed = 0;

  for (const feed of feeds) {
    if (feed.ok) {
      try {
        const parsed = parseCalendar(feed.ics, windowStart, windowEnd);
        calendars.push({ index: feed.index, sourceName: parsed.name });
        for (const e of parsed.events) {
          events.push({ ...e, calendar: feed.index, start: e.start.getTime(), end: e.end.getTime() });
        }
        continue;
      } catch (err) {
        console.warn(`[portal] calendar ${feed.index + 1} could not be read:`, err);
      }
    }
    // This calendar failed: keep its last good copy, if we have one.
    failed++;
    const old = cache?.calendars?.find((c) => c.index === feed.index);
    if (old) {
      calendars.push(old);
      events.push(...cache.events.filter((e) => e.calendar === feed.index));
    }
  }

  const fetchedAt = Date.now();
  save(CACHE_KEY, { fetchedAt, calendars, events });
  data = { state: failed ? 'partial' : 'ok', fetchedAt, failed, calendars: withInfo(calendars), events };
  notify();
}

function fail(state) {
  data = { ...data, state };
  // Setup problems won't fix themselves in 5 minutes; network problems might.
  schedule(state === 'offline' ? RETRY_MS : REFRESH_MS);
  notify();
}

function schedule(ms) {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refresh, ms);
}

function notify() {
  document.dispatchEvent(new CustomEvent('portal:calendar-updated'));
}


/* ---------- Names & colors ---------------------------------------------- */

function withInfo(calendars) {
  return calendars
    .map((c) => ({ ...calendarInfo(c.index, c.sourceName), sourceName: c.sourceName }))
    .sort((a, b) => a.index - b.index);
}

/** Label + color: config.js first, then the calendar's own name from iCloud. */
function calendarInfo(index, sourceName = '') {
  const cfg = CALENDAR.feeds[index] ?? {};
  return {
    index,
    name: cfg.label || sourceName || `Calendar ${index + 1}`,
    color: COLORS.includes(cfg.color) ? cfg.color : COLORS[index % COLORS.length],
  };
}
