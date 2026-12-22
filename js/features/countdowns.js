/* ==========================================================================
   features/countdowns.js: countdown data + the Today card
   --------------------------------------------------------------------------
   The Today card ("Days Until") shows what's coming up, soonest first:
                      12 │ 🏖️ Beach Trip
                   Today │ 🎄 Christmas
   It mixes your own countdowns with the yearly holidays in config.js
   (COUNTDOWNS.holidays, worked out by lib/holidays.js), and shows at most
   COUNTDOWNS.max (3) within COUNTDOWNS.withinDays (30). A holiday steps
   aside if you saved a countdown with the same name on the same day.
   Countdowns whose date has passed are hidden from the card automatically.
   They stay in the editor, faded, so you can re-date or delete them.
   Holidays aren't in the editor: change them in config.js.

   Tapping the card opens the full-screen editor (countdowns-panel.js),
   which hands back the edited list for us to save.

   The card re-renders at midnight, and when the screen wakes, so
   "12 days" becomes "11 days" on its own.

   Reads/writes: localStorage "portal:countdowns:v1"
     [{ id: string, title: string, date: "YYYY-MM-DD", emoji: string ("" = none) }]
   Depends on: lib/settings.js, lib/holidays.js, lib/store.js, lib/dom.js,
   lib/dates.js, countdowns-panel.js.
   ========================================================================== */

import { COUNTDOWNS } from '../lib/settings.js';
import { upcomingHolidays } from '../lib/holidays.js';
import { load, save } from '../lib/store.js';
import { el } from '../lib/dom.js';
import { daysUntil, msUntilMidnight } from '../lib/dates.js';
import { openCountdownsPanel } from './countdowns-panel.js';

const STORAGE_KEY = 'countdowns:v1';

let card = null;
let body = null;
let midnightTimer = null;


/* ---------- Data --------------------------------------------------------- */

/** All saved countdowns, sorted by date (then title). */
export function getCountdowns() {
  const list = load(STORAGE_KEY, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter((c) => c && typeof c.title === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.date))
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

function saveCountdowns(list) {
  save(STORAGE_KEY, list);
  render();
}

/** For the card: your countdowns and the holidays from today to
    withinDays ahead, soonest first, at most max. */
function upcoming() {
  const inRange = (c) => { const d = daysUntil(c.date); return d >= 0 && d <= COUNTDOWNS.withinDays; };
  const own = getCountdowns().filter(inRange);
  const sameAsOwn = (h) => own.some((c) => c.date === h.date && c.title.trim().toLowerCase() === h.title.toLowerCase());
  const holidays = upcomingHolidays(COUNTDOWNS.holidays ?? []).filter((h) => inRange(h) && !sameAsOwn(h));
  return [...own, ...holidays]
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
    .slice(0, COUNTDOWNS.max);
}


/* ---------- Lifecycle ---------------------------------------------------- */

export function init(cardEl) {
  card = cardEl;
  body = card.querySelector('.card__body');

  // The whole card is one big button that opens the editor.
  card.addEventListener('click', openEditor);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEditor(); }
  });

  render();
  scheduleMidnight();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { render(); scheduleMidnight(); }
  });
}

/** Called by the router whenever the Today view appears. */
export function onShow() {
  render();
}

function openEditor() {
  openCountdownsPanel({
    countdowns: getCountdowns(),
    onChange: saveCountdowns,
  });
}

function scheduleMidnight() {
  clearTimeout(midnightTimer);
  midnightTimer = setTimeout(() => { render(); scheduleMidnight(); }, msUntilMidnight() + 1000);
}


/* ---------- Rendering ---------------------------------------------------- */

function render() {
  const next = upcoming();

  if (next.length === 0) {
    body.replaceChildren(
      el('div', { class: 'countdown-empty' },
        el('p', {}, `Nothing in the next ${COUNTDOWNS.withinDays} days.`),
        el('p', { class: 'card__note' }, 'Tap here to add a trip or birthday.'),
      ),
    );
    return;
  }

  body.replaceChildren(
    el('ul', { class: 'ruled-list countdown-list' }, next.map(renderRow)),
  );
}

function renderRow(countdown) {
  const days = daysUntil(countdown.date);
  const title = el('span', { class: 'countdown__title' },
    countdown.emoji ? el('span', { class: 'countdown__emoji' }, countdown.emoji) : null,
    countdown.title,
  );

  // The card's title ("Days Until") says what the number means.
  return el('li', { class: days === 0 ? 'countdown is-today' : 'countdown' },
    el('span', { class: 'countdown__days' }, days === 0 ? 'Today' : String(days)),
    title,
  );
}
