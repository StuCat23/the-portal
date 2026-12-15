/* ==========================================================================
   features/groceries-add.js: the "Add item" card on the Groceries screen
   --------------------------------------------------------------------------
   Built by features/groceries.js (not listed in app.js on its own).

     [ Add item…                ] (+)     ← Enter or the green seal adds
     🥕 Produce  🥛 Dairy  🍗 Meat …       ← category (guessed while typing)
     Often added                 Edit
     [Milk] [Eggs] [Bananas] …            ← one tap adds; matches while typing

   On-screen keyboards: while the field has focus on a touch screen,
   body.is-typing folds away the clock and the nav (theme.css 5h), so the
   field, categories and suggestions stay above the keyboard. Buttons in
   this card don't take focus, so tapping them keeps the keyboard up for
   the next item. Enter on an empty field closes the keyboard.

   Reads/writes: through lib/groceries-data.js.
   Depends on: lib/groceries-data.js, lib/dom.js.
   ========================================================================== */

import {
  CATEGORIES, TEXT_MAX, addItem, guessCategory, getQuickAdds, forgetQuickAdd,
} from '../lib/groceries-data.js';
import { el, icon } from '../lib/dom.js';

const QUICK_LIMIT = 14;
const MESSAGE_MS = 4000;
const TOUCH = window.matchMedia('(pointer: coarse)');

let input = null;
let message = null;
let catButtons = [];
let quickTitle = null;
let quickEditBtn = null;
let quickEl = null;
let category = null;        // selected category id, or null for "guess"
let pickedByHand = false;   // a tapped category sticks until the item is added
let editingQuick = false;
let messageTimer = null;

export function buildAddCard() {
  input = el('input', {
    class: 'field__input grocery-add__input', type: 'text', maxlength: TEXT_MAX,
    placeholder: 'Add an item…', 'aria-label': 'Item to add',
    autocomplete: 'off', autocapitalize: 'sentences', spellcheck: 'true', enterkeyhint: 'enter',
  });

  const form = el('form', { class: 'grocery-add__form' },
    input,
    el('button', { class: 'seal seal--forest grocery-add__submit', type: 'submit', 'aria-label': 'Add item' }, icon('i-plus')));

  const cats = el('div', { class: 'grocery-add__cats', role: 'radiogroup', 'aria-label': 'Category' },
    catButtons = CATEGORIES.map((c) => el('button', {
      class: 'chip grocery-add__cat', type: 'button', role: 'radio', 'aria-checked': 'false', 'data-cat': c.id,
    }, el('span', { class: 'grocery-add__cat-emoji', 'aria-hidden': 'true' }, c.emoji), c.label)));

  const card = el('article', { class: 'card grocery-add' },
    el('header', { class: 'card__header' },
      icon('i-plus', 'card__icon'),
      el('h2', { class: 'card__title' }, 'Add item')),
    el('div', { class: 'card__body grocery-add__body' },
      form,
      message = el('p', { class: 'form-message', 'aria-live': 'polite' }),
      cats,
      quickTitle = el('h3', { class: 'grocery-add__quick-title' }),
      quickEl = el('div', { class: 'grocery-add__quick' })));
  // "Edit" rides at the end of the chip row (re-appended on every render).
  quickEditBtn = el('button', { class: 'text-button grocery-add__edit', type: 'button' }, 'Edit');

  // Keep focus (and the keyboard) in the field when tapping this card's buttons.
  card.addEventListener('mousedown', (e) => {
    if (e.target.closest('button') && document.activeElement === input) e.preventDefault();
  });

  form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  input.addEventListener('input', onType);
  input.addEventListener('focus', () => document.body.classList.toggle('is-typing', TOUCH.matches));
  input.addEventListener('blur', () => document.body.classList.remove('is-typing'));
  cats.addEventListener('click', onCategoryTap);
  quickEl.addEventListener('click', onQuickTap);   // (the Edit button inside has no data-key)
  quickEditBtn.addEventListener('click', () => { editingQuick = !editingQuick; renderQuick(); });
  document.addEventListener('portal:groceries-updated', renderQuick);

  renderCategory();
  renderQuick();
  return card;
}

/** Called when the Groceries view hides: drop the keyboard and reset. */
export function blurAddCard() {
  input?.blur();
  editingQuick = false;
}


/* ---------- Adding ------------------------------------------------------- */

function submit() {
  const text = input.value.trim();
  if (!text) { input.blur(); return; }      // Enter on an empty field = done typing
  add(text, category);
  input.value = '';
  pickedByHand = false;
  category = null;
  renderCategory();
  renderQuick();
}

function add(text, cat) {
  const { result, item } = addItem(text, cat);
  if (result === 'added') say(`Added ${item.text} to ${labelOf(item.category)}.`, 'is-ok');
  if (result === 'restored') say(`${item.text} is back on the list.`, 'is-ok');
  if (result === 'duplicate') say(`${item.text} is already on the list.`, 'is-error');
}

function onType() {
  if (!pickedByHand) {
    category = input.value.trim() ? guessCategory(input.value) : null;
    renderCategory();
  }
  renderQuick();
}

function onCategoryTap(event) {
  const button = event.target.closest('[data-cat]');
  if (!button) return;
  category = button.dataset.cat;
  pickedByHand = true;
  renderCategory();
}

function onQuickTap(event) {
  const chip = event.target.closest('[data-key]');
  if (!chip) return;
  const entry = getQuickAdds(Infinity).find((q) => q.key === chip.dataset.key);
  if (!entry) return;

  if (editingQuick) {
    forgetQuickAdd(entry.key);                // fires groceries-updated → renderQuick
    return;
  }
  add(entry.text, entry.category);
  if (input.value) {                          // it was a suggestion for what's being typed
    input.value = '';
    pickedByHand = false;
    category = null;
    renderCategory();
  }
  renderQuick();
}


/* ---------- Rendering ---------------------------------------------------- */

function renderCategory() {
  for (const button of catButtons) {
    const on = button.dataset.cat === category;
    button.classList.toggle('is-selected', on);
    button.setAttribute('aria-checked', String(on));
  }
}

function renderQuick() {
  const typed = input.value.trim();
  const quick = getQuickAdds(QUICK_LIMIT, typed);
  quickTitle.textContent = editingQuick ? 'Tap to forget' : typed ? 'Matches' : 'Often added';
  quickEditBtn.textContent = editingQuick ? 'Done' : 'Edit';
  quickEditBtn.hidden = !editingQuick && (typed || quick.length === 0);
  quickEl.classList.toggle('is-editing', editingQuick);

  if (quick.length === 0) {
    quickEl.replaceChildren(el('p', { class: 'grocery-add__hint' }, typed
      ? 'Press Enter to add it.'
      : 'Things you add often will appear here for one-tap adding.'));
    if (editingQuick) quickEl.append(quickEditBtn);   // nothing left to forget: let them leave edit mode
    return;
  }
  quickEl.replaceChildren(...quick.map((q) => el('button', {
    class: 'chip grocery-add__quick-chip', type: 'button', 'data-key': q.key,
    'aria-label': editingQuick ? `Forget ${q.text}` : `Add ${q.text}`,
  }, editingQuick ? el('span', { class: 'grocery-add__forget', 'aria-hidden': 'true' }, '×') : null, q.text)),
  quickEditBtn);
}

function say(text, kind) {
  message.textContent = text;
  message.className = `form-message ${kind}`;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { message.textContent = ''; }, MESSAGE_MS);
}

function labelOf(id) {
  return CATEGORIES.find((c) => c.id === id)?.label ?? 'Other';
}
