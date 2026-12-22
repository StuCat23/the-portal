/* ==========================================================================
   features/todos.js: the To Do screen (#todos)
   --------------------------------------------------------------------------
   Two parchment cards side by side:
     Left:  the list, in two newspaper columns: still to do first (oldest
            first), then done. Tap a task to tick it off (an ink line strikes
            through it); tap again to undo. "Clear done" removes the ticked
            tasks, and turns into "Undo" for a few seconds afterwards.
     Right: the "Add a task" card (built by todos-add.js).

   Ticked tasks stay where they are until the list is next redrawn (an add,
   a clear, or coming back to the screen), so rows don't jump under a finger.

   Reads/writes: through lib/todos-data.js (portal:todos:v1).
   Depends on: lib/todos-data.js, lib/dom.js, features/todos-add.js.
   ========================================================================== */

import { getSortedItems, getOpenItems, getItems, toggleItem, clearDone, putBack } from '../lib/todos-data.js';
import { el, icon } from '../lib/dom.js';
import { buildAddCard, blurAddCard } from './todos-add.js';

const UNDO_MS = 6000;

let listEl = null;     // the scrolling area holding the list
let countEl = null;    // header count seal
let clearBtn = null;
let selfToggle = false;          // true while our own tap is saving (skip the redraw)
let undo = null;                 // { items, timer } after a clear

export function init(root) {
  const listCard = el('article', { class: 'card todos' },
    el('header', { class: 'card__header' },
      icon('i-list', 'card__icon'),
      el('h2', { class: 'card__title' }, 'To Do'),
      countEl = el('span', { class: 'count-seal', 'aria-live': 'polite' }),
      clearBtn = el('button', { class: 'plate todos__clear', type: 'button' }),
    ),
    listEl = el('div', { class: 'card__body todos__body' }),
  );

  root.replaceChildren(listCard, buildAddCard());

  listEl.addEventListener('click', onListTap);
  clearBtn.addEventListener('click', onClear);
  document.addEventListener('portal:todos-updated', () => {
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
  const items = getSortedItems();

  if (items.length === 0) {
    listEl.replaceChildren(el('div', { class: 'todos__empty' },
      el('p', { class: 'todos__empty-title' }, 'Nothing to do.'),
      el('p', {}, 'Add a task on the right, or tap one of the usual ones.')));
    return;
  }

  listEl.replaceChildren(el('ul', { class: 'ruled-list todo-list' }, items.map(itemRow)));
}

function itemRow(item) {
  return el('li', { class: `todo${item.done ? ' is-done' : ''}` },
    el('button', { class: 'todo__button', type: 'button', 'data-id': item.id, 'aria-pressed': String(item.done) },
      el('span', { class: 'todo__box' }, icon('i-check')),
      el('span', { class: 'todo__text' }, item.text)));
}

/** Count seal + the Clear/Undo plate. */
function renderHeader() {
  const open = getOpenItems().length;
  const done = getItems().length - open;
  countEl.textContent = String(open);
  countEl.setAttribute('aria-label', `${open} to do`);
  countEl.hidden = open === 0;

  if (undo) {
    clearBtn.textContent = `Undo clear (${undo.items.length})`;
    clearBtn.disabled = false;
  } else {
    clearBtn.textContent = done ? `Clear done (${done})` : 'Clear done';
    clearBtn.disabled = done === 0;
  }
}


/* ---------- Taps --------------------------------------------------------- */

function onListTap(event) {
  const button = event.target.closest('.todo__button');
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
  const removed = clearDone();
  if (removed.length === 0) return;
  undo = { items: removed, timer: setTimeout(() => { endUndo(); renderHeader(); }, UNDO_MS) };
  renderHeader();
}

function endUndo() {
  clearTimeout(undo.timer);
  undo = null;
}
