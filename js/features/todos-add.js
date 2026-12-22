/* ==========================================================================
   features/todos-add.js: the "Add a task" card on the To Do screen
   --------------------------------------------------------------------------
   Built by features/todos.js (not listed in app.js on its own).

     [ Add a task…              ] (+)     ← Enter or the green seal adds
     Often added                 Edit
     [Take out bins] [Water plants] …     ← one tap adds; matches while typing

   On-screen keyboards: while the field has focus on a touch screen,
   body.is-typing folds away the top bar (theme.css 5h), so the field and
   suggestions stay above the keyboard. Buttons in this card don't take
   focus, so tapping them keeps the keyboard up for the next task. Enter on
   an empty field closes the keyboard.

   Reads/writes: through lib/todos-data.js.
   Depends on: lib/todos-data.js, lib/dom.js.
   ========================================================================== */

import { TEXT_MAX, addItem, getQuickAdds, forgetQuickAdd } from '../lib/todos-data.js';
import { el, icon } from '../lib/dom.js';

const QUICK_LIMIT = 18;
const MESSAGE_MS = 4000;
const TOUCH = window.matchMedia('(pointer: coarse)');

let input = null;
let message = null;
let quickTitle = null;
let quickEditBtn = null;
let quickEl = null;
let editingQuick = false;
let messageTimer = null;

export function buildAddCard() {
  input = el('input', {
    class: 'field__input todo-add__input', type: 'text', maxlength: TEXT_MAX,
    placeholder: 'Add a task…', 'aria-label': 'Task to add',
    autocomplete: 'off', autocapitalize: 'sentences', spellcheck: 'true', enterkeyhint: 'enter',
  });

  const form = el('form', { class: 'todo-add__form' },
    input,
    el('button', { class: 'seal seal--forest todo-add__submit', type: 'submit', 'aria-label': 'Add task' }, icon('i-plus')));

  const card = el('article', { class: 'card todo-add' },
    el('header', { class: 'card__header' },
      icon('i-plus', 'card__icon'),
      el('h2', { class: 'card__title' }, 'Add a task')),
    el('div', { class: 'card__body todo-add__body' },
      form,
      message = el('p', { class: 'form-message', 'aria-live': 'polite' }),
      quickTitle = el('h3', { class: 'todo-add__quick-title' }),
      quickEl = el('div', { class: 'todo-add__quick' })));
  // "Edit" rides at the end of the chip row (re-appended on every render).
  quickEditBtn = el('button', { class: 'text-button todo-add__edit', type: 'button' }, 'Edit');

  // Keep focus (and the keyboard) in the field when tapping this card's buttons.
  card.addEventListener('mousedown', (e) => {
    if (e.target.closest('button') && document.activeElement === input) e.preventDefault();
  });

  form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  input.addEventListener('input', renderQuick);
  input.addEventListener('focus', () => document.body.classList.toggle('is-typing', TOUCH.matches));
  input.addEventListener('blur', () => document.body.classList.remove('is-typing'));
  quickEl.addEventListener('click', onQuickTap);   // (the Edit button inside has no data-key)
  quickEditBtn.addEventListener('click', () => { editingQuick = !editingQuick; renderQuick(); });
  document.addEventListener('portal:todos-updated', renderQuick);

  renderQuick();
  return card;
}

/** Called when the To Do view hides: drop the keyboard and reset. */
export function blurAddCard() {
  input?.blur();
  editingQuick = false;
}


/* ---------- Adding ------------------------------------------------------- */

function submit() {
  const text = input.value.trim();
  if (!text) { input.blur(); return; }      // Enter on an empty field = done typing
  add(text);
  input.value = '';
  renderQuick();
}

function add(text) {
  const { result, item } = addItem(text);
  if (result === 'added') say(`Added “${item.text}”.`, 'is-ok');
  if (result === 'restored') say(`“${item.text}” is back on the list.`, 'is-ok');
  if (result === 'duplicate') say(`“${item.text}” is already on the list.`, 'is-error');
}

function onQuickTap(event) {
  const chip = event.target.closest('[data-key]');
  if (!chip) return;
  const entry = getQuickAdds(Infinity).find((q) => q.key === chip.dataset.key);
  if (!entry) return;

  if (editingQuick) {
    forgetQuickAdd(entry.key);                // fires todos-updated → renderQuick
    return;
  }
  add(entry.text);
  input.value = '';                           // it may have been a suggestion for what's being typed
  renderQuick();
}


/* ---------- Rendering ---------------------------------------------------- */

function renderQuick() {
  const typed = input.value.trim();
  const quick = getQuickAdds(QUICK_LIMIT, typed);
  quickTitle.textContent = editingQuick ? 'Tap to forget' : typed ? 'Matches' : 'Often added';
  quickEditBtn.textContent = editingQuick ? 'Done' : 'Edit';
  quickEditBtn.hidden = !editingQuick && (typed || quick.length === 0);
  quickEl.classList.toggle('is-editing', editingQuick);

  if (quick.length === 0) {
    quickEl.replaceChildren(el('p', { class: 'todo-add__hint' }, typed
      ? 'Press Enter to add it.'
      : 'Tasks you add often will appear here for one-tap adding.'));
    if (editingQuick) quickEl.append(quickEditBtn);   // nothing left to forget: let them leave edit mode
    return;
  }
  quickEl.replaceChildren(...quick.map((q) => el('button', {
    class: 'chip todo-add__quick-chip', type: 'button', 'data-key': q.key,
    'aria-label': editingQuick ? `Forget ${q.text}` : `Add ${q.text}`,
  }, editingQuick ? el('span', { class: 'todo-add__forget', 'aria-hidden': 'true' }, '×') : null, q.text)),
  quickEditBtn);
}

function say(text, kind) {
  message.textContent = text;
  message.className = `form-message ${kind}`;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { message.textContent = ''; }, MESSAGE_MS);
}
