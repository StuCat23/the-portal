/* ==========================================================================
   features/groceries-card.js: the Today "Groceries" card
   --------------------------------------------------------------------------
   Shows how many items are left to buy (a burgundy count seal in the
   header) and lists them, oldest first, as many as fit; the last line
   becomes "+ N more". It re-counts when the card changes size.
   Tapping the card opens the Groceries screen.

   Reads/writes: through lib/groceries-data.js (portal:groceries:v1).
   Depends on: lib/groceries-data.js, lib/dom.js.
   ========================================================================== */

import { getOpenItems, getItems, CATEGORIES } from '../lib/groceries-data.js';
import { el } from '../lib/dom.js';

let body = null;
let countEl = null;

export function init(card) {
  body = card.querySelector('.card__body');
  countEl = el('span', { class: 'count-seal' });
  card.querySelector('.card__header').append(countEl);

  const open = () => { location.hash = '#groceries'; };
  card.addEventListener('click', open);
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
  });

  document.addEventListener('portal:groceries-updated', render);
  render();

  // The card's height depends on the cards above it (The Skies, Countdowns),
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
  const checked = getItems().length - items.length;

  countEl.textContent = String(items.length);
  countEl.hidden = items.length === 0;
  countEl.setAttribute('aria-label', `${items.length} to buy`);

  const footer = el('p', { class: 'card__more' }, 'Open list ›');
  const summary = el('p', { class: 'groceries-summary' },
    items.length === 0 ? 'Nothing to buy.' : `${items.length} ${items.length === 1 ? 'item' : 'items'} to buy`,
    checked ? el('span', { class: 'groceries-summary__done' }, ` · ${checked} in the basket`) : null);

  if (items.length === 0) {
    body.replaceChildren(summary, el('p', { class: 'groceries-empty' }, 'Tap to add something.'), footer);
    return;
  }

  // Show as many rows as fit; measure, and drop rows until nothing overflows.
  for (let rows = items.length; rows >= 1; rows--) {
    const shown = rows < items.length ? items.slice(0, rows - 1) : items;
    const hidden = items.length - shown.length;
    body.replaceChildren(
      summary,
      el('ul', { class: 'ruled-list grocery-peek' },
        shown.map((item) => el('li', { class: 'grocery-peek__item' },
          el('span', { class: 'grocery-peek__emoji', 'aria-hidden': 'true' }, emojiOf(item.category)),
          el('span', { class: 'grocery-peek__text' }, item.text))),
        hidden ? el('li', { class: 'grocery-peek__more' }, `+ ${hidden} more`) : null),
      footer);
    // Hidden view (height 0): can't measure, so keep them all until it's shown again.
    if (body.clientHeight === 0 || body.scrollHeight <= body.clientHeight + 1) break;
  }
}

function emojiOf(id) {
  return CATEGORIES.find((c) => c.id === id)?.emoji ?? '🛒';
}
