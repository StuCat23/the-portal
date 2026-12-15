/* ==========================================================================
   features/groceries.js: the Groceries screen (#groceries)
   --------------------------------------------------------------------------
   Two parchment cards side by side:
     Left:  the list, grouped by category in shop-walk order. Tap an item to
            check it off (an ink line strikes through it); tap again to
            undo. "Clear checked" removes the ticked items, and turns into
            "Undo" for a few seconds afterwards.
     Right: the "Add item" card (built by groceries-add.js).

   Ticked items stay where they are until the list is next redrawn (an add,
   a clear, or coming back to the screen), so rows don't jump under a finger.

   Reads/writes: through lib/groceries-data.js (portal:groceries:v1).
   Depends on: lib/groceries-data.js, lib/dom.js, features/groceries-add.js.
   ========================================================================== */

import { getGroups, getOpenItems, getItems, toggleItem, clearChecked, putBack } from '../lib/groceries-data.js';
import { el, icon } from '../lib/dom.js';
import { buildAddCard, blurAddCard } from './groceries-add.js';

const UNDO_MS = 6000;

let listEl = null;     // the scrolling area holding the groups
let countEl = null;    // header count seal
let clearBtn = null;
let selfToggle = false;          // true while our own tap is saving (skip the redraw)
let undo = null;                 // { items, timer } after a clear

export function init(root) {
  const listCard = el('article', { class: 'card groceries' },
    el('header', { class: 'card__header' },
      icon('i-basket', 'card__icon'),
      el('h2', { class: 'card__title' }, 'Groceries'),
      countEl = el('span', { class: 'count-seal', 'aria-live': 'polite' }),
      clearBtn = el('button', { class: 'plate groceries__clear', type: 'button' }),
    ),
    listEl = el('div', { class: 'card__body groceries__body' }),
  );

  root.replaceChildren(listCard, buildAddCard());

  listEl.addEventListener('click', onListTap);
  clearBtn.addEventListener('click', onClear);
  document.addEventListener('portal:groceries-updated', () => {
    if (selfToggle) renderHeader();
    else render();
  });
  render();
}

export function onShow() { render(); }
export function onHide() {
  blurAddCard();
  if (undo) endUndo();
}


/* ---------- Rendering ---------------------------------------------------- */

function render() {
  renderHeader();
  const groups = getGroups();

  if (groups.length === 0) {
    listEl.replaceChildren(el('div', { class: 'groceries__empty' },
      el('p', { class: 'groceries__empty-title' }, 'The list is empty.'),
      el('p', {}, 'Add something on the right, or tap one of the usual items.')));
    return;
  }

  listEl.replaceChildren(el('div', { class: 'groceries__groups' }, groups.map(({ category, items }) =>
    el('section', { class: 'grocery-group' },
      el('h3', { class: 'grocery-group__title' },
        el('span', { class: 'grocery-group__emoji', 'aria-hidden': 'true' }, category.emoji),
        category.label),
      el('ul', { class: 'ruled-list grocery-list' }, items.map(itemRow)),
    ))));
}

function itemRow(item) {
  return el('li', { class: `grocery${item.done ? ' is-done' : ''}` },
    el('button', { class: 'grocery__button', type: 'button', 'data-id': item.id, 'aria-pressed': String(item.done) },
      el('span', { class: 'grocery__box' }, icon('i-check')),
      el('span', { class: 'grocery__text' }, item.text)));
}

/** Count seal + the Clear/Undo plate. */
function renderHeader() {
  const open = getOpenItems().length;
  const checked = getItems().length - open;
  countEl.textContent = String(open);
  countEl.setAttribute('aria-label', `${open} to buy`);
  countEl.hidden = open === 0;

  if (undo) {
    clearBtn.textContent = `Undo clear (${undo.items.length})`;
    clearBtn.disabled = false;
  } else {
    clearBtn.textContent = checked ? `Clear checked (${checked})` : 'Clear checked';
    clearBtn.disabled = checked === 0;
  }
}


/* ---------- Taps --------------------------------------------------------- */

function onListTap(event) {
  const button = event.target.closest('.grocery__button');
  if (!button) return;
  const row = button.parentElement;
  const done = row.classList.toggle('is-done');   // instant feedback; the ink line draws itself
  button.setAttribute('aria-pressed', String(done));

  selfToggle = true;
  try { toggleItem(button.dataset.id); } finally { selfToggle = false; }
}

function onClear() {
  if (undo) {
    const { items } = undo;
    endUndo();
    putBack(items);
    return;
  }
  const removed = clearChecked();
  if (removed.length === 0) return;
  undo = { items: removed, timer: setTimeout(() => { endUndo(); renderHeader(); }, UNDO_MS) };
  renderHeader();
}

function endUndo() {
  clearTimeout(undo.timer);
  undo = null;
}
