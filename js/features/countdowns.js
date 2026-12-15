/* ==========================================================================
   features/countdowns.js: countdown data + the Today card
   --------------------------------------------------------------------------
   The Today card shows the next 3 upcoming countdowns, soonest first:
       12 │ days until
          │ 🏖️ Beach Trip
   Countdowns whose date has passed are hidden from the card automatically.
   They stay in the editor, faded, so you can re-date or delete them.

   Tapping the card opens the full-screen editor (countdowns-panel.js),
   which hands back the edited list for us to save.

   The card re-renders at midnight, and when the screen wakes, so
   "12 days" becomes "11 days" on its own.

   Reads/writes: localStorage "portal:countdowns:v1"
     [{ id: string, title: string, date: "YYYY-MM-DD", emoji: string ("" = none) }]
   Depends on: lib/store.js, lib/dom.js, lib/dates.js, countdowns-panel.js.
   ========================================================================== */

import { load, save } from '../lib/store.js';
import { el } from '../lib/dom.js';
import { daysUntil, msUntilMidnight } from '../lib/dates.js';
import { openCountdownsPanel } from './countdowns-panel.js';

const STORAGE_KEY = 'countdowns:v1';
const CARD_LIMIT = 3;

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

/** Countdowns from today onward, soonest first. */
function upcoming() {
  return getCountdowns().filter((c) => daysUntil(c.date) >= 0);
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
  const next = upcoming().slice(0, CARD_LIMIT);

  if (next.length === 0) {
    body.replaceChildren(
      el('div', { class: 'countdown-empty' },
        el('p', {}, 'Nothing to count down to yet.'),
        el('p', { class: 'card__note' }, 'Tap here to add a trip, birthday or holiday.'),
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

  if (days === 0) {
    return el('li', { class: 'countdown is-today' },
      el('span', { class: 'countdown__days' }, 'Today'),
      el('span', { class: 'countdown__label' },
        el('span', { class: 'countdown__unit' }, 'it\'s finally'),
        title,
      ),
    );
  }

  return el('li', { class: 'countdown' },
    el('span', { class: 'countdown__days' }, String(days)),
    el('span', { class: 'countdown__label' },
      el('span', { class: 'countdown__unit' }, days === 1 ? 'day until' : 'days until'),
      title,
    ),
  );
}
