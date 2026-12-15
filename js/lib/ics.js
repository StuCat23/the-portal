/* ==========================================================================
   lib/ics.js: turn an .ics calendar into a simple list of events
   --------------------------------------------------------------------------
   The heavy lifting is done by ical.js (js/vendor/ical.js, Mozilla's
   iCalendar library, MPL-2.0). This file is a thin wrapper that:
     1. registers the calendar's time zones (VTIMEZONE), so "9:00 AM in
        Los Angeles" shows up as the right local time on the tablet;
     2. expands repeating events (RRULE), skipping removed dates (EXDATE)
        and applying edited occurrences (RECURRENCE-ID);
     3. keeps only what falls inside [rangeStart, rangeEnd);
     4. returns plain objects the rest of the app can use.

   parseCalendar(icsText, rangeStart, rangeEnd) →
     { name: "Family",            // the calendar's own name (X-WR-CALNAME), or ""
       events: [{
         key:      "uid|start",   // unique per occurrence
         title:    "Swim lessons",
         location: "Aquatic Center" or "",
         allDay:   true/false,
         start:    Date,          // all-day: local midnight of the first day
         end:      Date,          // all-day: local midnight AFTER the last day (exclusive)
       }] }

   Known limits:
   - A TZID with no matching VTIMEZONE in the file is read as the tablet's
     local time. (iCloud always includes VTIMEZONE blocks.)
   - Cancelled events and cancelled occurrences are skipped.

   Reads/writes: nothing.  Depends on: vendor/ical.js.
   ========================================================================== */

import ICAL from '../vendor/ical.js';

// Safety cap: a daily event repeating since the 1990s is ~12,000 steps.
const MAX_OCCURRENCE_STEPS = 50_000;
const DAY_MS = 86_400_000;

export function parseCalendar(icsText, rangeStart, rangeEnd) {
  const calendar = new ICAL.Component(ICAL.parse(icsText));

  // 1. Time zones first: event times are looked up against these.
  for (const vtimezone of calendar.getAllSubcomponents('vtimezone')) {
    ICAL.TimezoneService.register(vtimezone);
  }

  // Split events into "series / single events" and "edited occurrences".
  // Exceptions are grouped by UID so an edit can only ever affect its own series.
  const masters = [];
  const exceptionsByUid = new Map();
  for (const vevent of calendar.getAllSubcomponents('vevent')) {
    if (vevent.hasProperty('recurrence-id')) {
      const uid = vevent.getFirstPropertyValue('uid');
      if (!exceptionsByUid.has(uid)) exceptionsByUid.set(uid, []);
      exceptionsByUid.get(uid).push(vevent);
    } else {
      masters.push(vevent);
    }
  }

  const events = [];
  const range = { start: rangeStart.getTime(), end: rangeEnd.getTime() };

  for (const vevent of masters) {
    const uid = vevent.getFirstPropertyValue('uid');
    const exceptions = exceptionsByUid.get(uid) ?? [];
    exceptionsByUid.delete(uid);
    try {
      const event = new ICAL.Event(vevent, { exceptions, strictExceptions: true });
      if (event.isRecurring()) addOccurrences(event, range, events);
      else addSingle(event, range, events);
    } catch (err) {
      console.warn('[portal] skipped an event that could not be read:', uid, err);
    }
  }

  // Edited occurrences whose series is missing: show them as ordinary events.
  for (const orphans of exceptionsByUid.values()) {
    for (const vevent of orphans) {
      try { addSingle(new ICAL.Event(vevent), range, events); } catch { /* skip */ }
    }
  }

  return {
    name: calendar.getFirstPropertyValue('x-wr-calname') || '',
    events,
  };
}


/* ---------- helpers ------------------------------------------------------ */

function addSingle(event, range, out) {
  if (isCancelled(event)) return;
  pushIfInRange(event, event.startDate, event.endDate, range, out);
}

function addOccurrences(event, range, out) {
  const iterator = event.iterator();
  let next;
  let steps = 0;
  while ((next = iterator.next()) && steps++ < MAX_OCCURRENCE_STEPS) {
    if (next.toJSDate().getTime() >= range.end) break;      // past the window: done

    const details = event.getOccurrenceDetails(next);
    if (isCancelled(details.item)) continue;
    pushIfInRange(details.item, details.startDate, details.endDate, range, out);
  }
}

function pushIfInRange(item, startTime, endTime, range, out) {
  const allDay = startTime.isDate;
  const start = startTime.toJSDate();
  let end = endTime ? endTime.toJSDate() : null;

  // Missing or backwards end: all-day lasts one day, timed is a moment.
  if (!end || end <= start) end = allDay ? new Date(start.getTime() + DAY_MS) : start;

  const overlaps = end > start
    ? end.getTime() > range.start && start.getTime() < range.end
    : start.getTime() >= range.start && start.getTime() < range.end;
  if (!overlaps) return;

  out.push({
    key: `${item.uid}|${start.getTime()}`,
    title: (item.summary || '').trim() || '(No title)',
    location: (item.location || '').trim(),
    allDay,
    start,
    end,
  });
}

function isCancelled(event) {
  return String(event.component.getFirstPropertyValue('status') || '').toUpperCase() === 'CANCELLED';
}
