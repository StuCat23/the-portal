/* ==========================================================================
   features/todos-card.js: the Today "To Do" card
   --------------------------------------------------------------------------
   Shows how many tasks are left (a burgundy count seal in the header) and
   lists them in two columns, oldest first, as many as fit; the last line
   becomes "+ N more". It re-counts when the card changes size.
   Tapping the card opens the To Do screen.

   Reads/writes: through lib/todos-data.js (portal:todos:v1).
   Depends on: lib/todos-data.js, lib/dom.js.
   ========================================================================== */

import { getOpenItems, getItems } from '../lib/todos-data.js';
import { el } from '../lib/dom.js';

let body = null;
let countEl = null;

export function init(card) {
  body = card.querySelector('.card__body');
  countEl = el('span', { class: 'count-seal' });
  card.querySelector('.card__header').append(countEl);

  const open = () => { location.hash = '#todos'; };
  card.addEventListener('click', open);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
  });

  document.addEventListener('portal:todos-updated', render);
  render();

  // The card's height depends on the cards above it (The Skies, Days Until),
  // which grow once their data arrives, so count the rows again when it changes.
  // The body's size is set by the grid, not its rows, so this can't loop.
  let lastHeight = 0;
  new ResizeObserver(() => {
    if (body.clientHeight === lastHeight) return;
    lastHeight = body.clientHeight;
    render();
  }).observe(body);
}

export function onShow() { render(); }


function render() {
  const items = getOpenItems().sort((a, b) => a.addedAt - b.addedAt);
  const done = getItems().length - items.length;

  countEl.textContent = String(items.length);
  countEl.hidden = items.length === 0;
  countEl.setAttribute('aria-label', `${items.length} to do`);

  const footer = el('p', { class: 'card__more' }, 'Open list ›');
  const summary = el('p', { class: 'todos-summary' },
    items.length === 0 ? 'All done.' : `${items.length} ${items.length === 1 ? 'task' : 'tasks'} to do`,
    done ? el('span', { class: 'todos-summary__done' }, ` · ${done} done`) : null);

  if (items.length === 0) {
    body.replaceChildren(summary, el('p', { class: 'todos-empty' }, 'Tap to add a task.'), footer);
    return;
  }

  // Show as many rows as fit; measure, and drop rows until nothing overflows.
  for (let rows = items.length; rows >= 1; rows--) {
    const shown = rows < items.length ? items.slice(0, rows - 1) : items;
    const hidden = items.length - shown.length;
    body.replaceChildren(
      summary,
      el('ul', { class: 'ruled-list todo-peek' },
        shown.map((item) => el('li', { class: 'todo-peek__item' },
          el('span', { class: 'todo-peek__box', 'aria-hidden': 'true' }),
          el('span', { class: 'todo-peek__text' }, item.text))),
        hidden ? el('li', { class: 'todo-peek__more' }, `+ ${hidden} more`) : null),
      footer);
    // Hidden view (height 0): can't measure, so keep them all until it's shown again.
    if (body.clientHeight === 0 || body.scrollHeight <= body.clientHeight + 1) break;
  }
}
