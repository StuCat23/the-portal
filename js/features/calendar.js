/* ==========================================================================
   features/calendar.js: the Today "events" card
   --------------------------------------------------------------------------
   Lists today's events in time order: all-day first, then by start time.
   Each has a time, a dot in its calendar's color, the title and, when set,
   the location. Finished events fade out. If there are too many to fit
   the screen, the last line becomes "+ N more today".

   Tapping the card opens the This Week view (#calendar, calendar-week.js),
   or, when the Cloudflare Access sign-in has expired, reloads to sign in.
   The data comes from lib/calendar-data.js, which this card starts.

   Reads/writes: nothing directly (see lib/calendar-data.js).
   Depends on: lib/calendar-data.js, lib/dom.js, lib/dates.js.
   ========================================================================== */

import {
  startCalendarSync, getEventsForDay, getNextEvent, getStatus, calendarColor, timeLabel,
} from '../lib/calendar-data.js';
import { el } from '../lib/dom.js';
import { addDays, formatTime, formatWeekdayShort, startOfDay } from '../lib/dates.js';

let card = null;
let body = null;
let tag = null;
let minuteTimer = null;

export function init(cardEl) {
  card = cardEl;
  body = card.querySelector('.card__body');
  tag = el('span', { class: 'tag tag--quiet' });
  tag.hidden = true;
  card.append(tag);

  // The whole card opens the This Week view.
  // While the Cloudflare Access sign-in has expired, a tap reloads the app
  // instead, which brings up the sign-in page.
  const openWeek = () => {
    if (getStatus().state === 'signed-out') location.reload();
    else location.hash = '#calendar';
  };
  card.addEventListener('click', openWeek);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openWeek(); }
  });

  document.addEventListener('portal:calendar-updated', render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  startCalendarSync();   // loads the saved copy right away, then fetches
  render();
}

/** The router calls these as the Today view appears and disappears. */
export function onShow() {
  render();
  clearInterval(minuteTimer);
  minuteTimer = setInterval(render, 60_000);   // fades finished events; rolls over at midnight
}

export function onHide() {
  clearInterval(minuteTimer);
}


/* ---------- Rendering ---------------------------------------------------- */

function render() {
  const status = getStatus();
  renderTag(status);

  // Nothing fetched yet, ever: explain what's going on instead.
  if (!status.fetchedAt) {
    body.replaceChildren(setupMessage(status.state));
    return;
  }

  const now = new Date();
  const today = getEventsForDay(now);
  const footer = el('p', { class: 'card__more' }, 'This week ›');

  if (today.length === 0) {
    body.replaceChildren(
      el('div', { class: 'events-empty' }, el('p', {}, 'Nothing on the calendar today.'), nextUpcoming(now)),
      footer,
    );
    return;
  }

  // Show as many rows as fit; if some don't, the last line becomes "+ N more today".
  // (Measured rather than fixed, so it adapts to the screen height.)
  for (let rows = today.length; rows >= 1; rows--) {
    const shown = rows < today.length ? today.slice(0, rows - 1) : today;
    const hidden = today.length - shown.length;
    body.replaceChildren(
      el('ul', { class: 'ruled-list event-list' },
        shown.map((e) => eventRow(e, now)),
        hidden ? el('li', { class: 'event-more' }, `+ ${hidden} more today`) : null,
      ),
      footer,
    );
    // Hidden view (height 0): can't measure, so keep them all until it's shown again.
    if (body.clientHeight === 0 || body.scrollHeight <= body.clientHeight + 1) break;
  }
}

function eventRow(event, now) {
  const finished = !event.allDay && event.end <= now.getTime();
  const row = el('li', { class: `event${finished ? ' is-past' : ''}` },
    el('span', { class: 'event__time' }, timeLabel(event, now)),
    el('span', { class: 'cal-dot' }),
    el('span', { class: 'event__text' },
      el('span', { class: 'event__title' }, event.title),
      event.location ? el('span', { class: 'event__where' }, event.location) : null,
    ),
  );
  row.style.setProperty('--event-color', calendarColor(event.calendar));
  return row;
}

/** "Next: Thu 4:15 PM · Swim lessons", for a day with nothing on. */
function nextUpcoming(now) {
  const next = getNextEvent(addDays(startOfDay(now), 1));
  if (!next) return el('p', { class: 'card__note' }, 'Nothing coming up in the next two weeks.');
  const start = new Date(next.start);
  const when = formatWeekdayShort(start) + (next.allDay ? '' : ` ${formatTime(start)}`);
  return el('p', { class: 'card__note' }, `Next: ${when} · ${next.title}`);
}

function setupMessage(state) {
  const messages = {
    'loading': ['Opening the family calendar…', ''],
    'no-function': ['The calendar needs its Cloudflare helper.',
      'To try it locally, run the app with Wrangler instead of dev-server.py (README → Calendar setup).'],
    'not-configured': ['No calendar connected yet.',
      'Add your iCloud calendar link as ICS_URLS (README → Calendar setup).'],
    'offline': ['The calendar can\'t be reached right now.', 'Trying again shortly.'],
    'signed-out': ['Sign-in expired.', 'Tap here to sign in again.'],
  };
  const [line, note] = messages[state] ?? messages.offline;
  return el('div', { class: 'events-empty' },
    el('p', {}, line),
    note ? el('p', { class: 'card__note' }, note) : null,
  );
}

/** The label on the card's top edge: "Updated 2:15 PM", or a burgundy warning. */
function renderTag({ state, fetchedAt, failed }) {
  const time = fetchedAt ? formatTime(new Date(fetchedAt)) : '';
  let text = '';
  let warn = false;
  if (state === 'ok') text = `Updated ${time}`;
  if (state === 'partial') { text = `${failed} calendar${failed > 1 ? 's' : ''} offline · ${time}`; warn = true; }
  if (state === 'offline' && fetchedAt) { text = `Offline · ${time}`; warn = true; }
  if (state === 'signed-out' && fetchedAt) { text = 'Sign-in expired · tap to sign in'; warn = true; }
  tag.textContent = text;
  tag.classList.toggle('tag--quiet', !warn);
  tag.hidden = !text;
}
