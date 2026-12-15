/* ==========================================================================
   features/calendar-week.js: the "This Week" view (#calendar)
   --------------------------------------------------------------------------
   Seven columns, today and the 6 days after it: a rolling week is more useful
   on a wall than Monday–Sunday, because Saturday then still shows next week.
   Each column lists all-day events as colored bars, then timed events with a
   colored edge in their calendar's color. Finished events fade, today's
   column is lightly gilded, and a busy column scrolls by touch.

   Reached by tapping the Events card on Today; "‹ Today" (or the Today
   seal) goes back.

   Reads/writes: nothing directly (see lib/calendar-data.js).
   Depends on: lib/calendar-data.js, lib/dom.js, lib/dates.js.
   ========================================================================== */

import {
  startCalendarSync, getEventsForDay, getCalendars, getStatus, calendarColor, timeLabel,
} from '../lib/calendar-data.js';
import { el } from '../lib/dom.js';
import { addDays, formatDateRange, formatTime, formatWeekdayShort, startOfDay } from '../lib/dates.js';

const DAYS = 7;

let view = null;
let ui = {};
let minuteTimer = null;

export function init(viewEl) {
  view = viewEl;
  ui = {
    range: view.querySelector('[data-week="range"]'),
    legend: view.querySelector('[data-week="legend"]'),
    grid: view.querySelector('[data-week="grid"]'),
    tag: el('span', { class: 'tag tag--quiet' }),
  };
  ui.tag.hidden = true;
  view.querySelector('.week').append(ui.tag);

  document.addEventListener('portal:calendar-updated', () => { if (!view.hidden) render(); });
  startCalendarSync();
}

export function onShow() {
  render();
  clearInterval(minuteTimer);
  minuteTimer = setInterval(render, 60_000);
}

export function onHide() {
  clearInterval(minuteTimer);
}


/* ---------- Rendering ---------------------------------------------------- */

function render() {
  const today = startOfDay(new Date());
  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i));

  ui.range.textContent = formatDateRange(days[0], days[DAYS - 1]);
  ui.legend.replaceChildren(...getCalendars().map((c) => {
    const item = el('li', { class: 'week__legend-item' }, el('span', { class: 'cal-dot' }), c.name);
    item.style.setProperty('--event-color', calendarColor(c.index));
    return item;
  }));
  renderTag();

  ui.grid.replaceChildren(...days.map((day, i) => dayColumn(day, i === 0)));
  ui.grid.querySelectorAll('.week__events').forEach(markOverflow);
}

/** Show a "more ▾" hint on a column that scrolls, until it's scrolled to the end. */
function markOverflow(list) {
  const update = () => {
    const more = list.scrollTop + list.clientHeight < list.scrollHeight - 2;
    list.parentElement.classList.toggle('has-more', more);
  };
  list.addEventListener('scroll', update, { passive: true });
  update();
}

function dayColumn(day, isToday) {
  const now = Date.now();
  const events = getEventsForDay(day);

  const list = events.length
    ? el('ul', { class: 'week__events' }, events.map((event) => {
        const finished = !event.allDay && event.end <= now;
        const item = event.allDay
          ? el('li', { class: 'week-event week-event--allday' }, event.title)
          : el('li', { class: `week-event${finished ? ' is-past' : ''}` },
              el('span', { class: 'week-event__time' }, timeLabel(event, day)),
              el('span', { class: 'week-event__title' }, event.title),
            );
        item.style.setProperty('--event-color', calendarColor(event.calendar));
        return item;
      }))
    : el('p', { class: 'week__free' }, 'Free');

  return el('section', { class: `week__day${isToday ? ' is-today' : ''}`, 'aria-label': day.toDateString() },
    el('header', { class: 'week__day-head' },
      el('span', { class: 'week__weekday' }, isToday ? 'Today' : formatWeekdayShort(day)),
      el('span', { class: 'week__date' }, String(day.getDate())),
    ),
    list,
  );
}

function renderTag() {
  const { state, fetchedAt, failed } = getStatus();
  const time = fetchedAt ? formatTime(new Date(fetchedAt)) : '';
  const messages = {
    'ok': [`Updated ${time}`, false],
    'partial': [`${failed} calendar${failed > 1 ? 's' : ''} offline · ${time}`, true],
    'offline': [fetchedAt ? `Offline · ${time}` : 'Offline', true],
    'not-configured': ['No calendar connected', true],
    'no-function': ['Calendar helper not running', true],
  };
  const [text, warn] = messages[state] ?? ['', false];
  ui.tag.textContent = text;
  ui.tag.classList.toggle('tag--quiet', !warn);
  ui.tag.hidden = !text;
}
