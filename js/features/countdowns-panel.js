/* ==========================================================================
   features/countdowns-panel.js: full-screen countdown editor
   --------------------------------------------------------------------------
   Opened by countdowns.js when the Today card is tapped. A parchment sheet
   over the whole screen:

     ┌─ ⌛ Countdowns ─────────────────────────────────────────── (✕) ─┐
     │  [ + New countdown ]          │  New countdown / Edit countdown  │
     │  🏖️ Beach Trip      in 12 days │  Title  [______________]         │
     │  🎂 Gran's birthday  in 40 days│  Date   [__________]             │
     │  (passed ones, faded)          │  Emoji  🏖️ ✈️ 🎂 … None [__]     │
     │                                │  [ Save ]  [ Delete ]            │
     └───────────────────────────────────────────────────────────────────┘

   Tap a row on the left to edit it. Delete needs a second tap within 3
   seconds, so a stray touch can't remove anything.

   Holds no data of its own: it works on a copy of the list and calls
   onChange(newList) after every save or delete. countdowns.js stores it.

   Reads/writes: nothing directly.  Depends on: lib/dom.js, lib/dates.js.
   ========================================================================== */

import { el, icon } from '../lib/dom.js';
import { daysUntil, formatShortDate, isoDateLocal, parseIsoDate } from '../lib/dates.js';

/** Quick-pick emoji. Change freely; any emoji can also be typed in the box. */
const QUICK_EMOJI = ['🏖️', '✈️', '🎂', '🎄', '🎃', '🎉', '🏕️', '⚽', '🎓', '💍', '👵', '🐶'];
const TITLE_MAX = 40;
const DELETE_CONFIRM_MS = 3000;

let dialog = null;
let ui = {};              // references to the elements we update
let countdowns = [];      // working copy of the list
let onChange = () => {};
let editingId = null;     // null = adding a new countdown
let chosenEmoji = '';
let deleteArmedTimer = null;


/* ---------- Public ------------------------------------------------------- */

export function openCountdownsPanel({ countdowns: list, onChange: callback }) {
  if (!dialog) build();
  countdowns = list.map((c) => ({ ...c }));
  onChange = callback;
  startNew();
  renderList();
  dialog.showModal();
}


/* ---------- Building the panel (once) ----------------------------------- */

function build() {
  ui.list = el('ul', { class: 'cd-rows' });
  ui.list.addEventListener('click', (e) => {
    const row = e.target.closest('[data-id]');
    if (row) startEdit(row.dataset.id);
  });

  const newButton = el('button', { type: 'button', class: 'plate cd-new' }, '+ New countdown');
  newButton.addEventListener('click', () => { startNew(); renderList(); });

  ui.heading = el('h3', { class: 'cd-form__heading' });
  ui.title = el('input', {
    class: 'field__input', name: 'title', type: 'text', maxlength: TITLE_MAX,
    placeholder: 'Beach Trip', autocomplete: 'off', enterkeyhint: 'done',
  });
  ui.date = el('input', { class: 'field__input', name: 'date', type: 'date' });

  // Emoji: quick picks + "None" + a box for typing any other emoji.
  ui.emojiButtons = QUICK_EMOJI.map((emoji) =>
    el('button', { type: 'button', class: 'emoji-pick', 'data-emoji': emoji, 'aria-label': `Use ${emoji}` }, emoji));
  ui.noEmoji = el('button', { type: 'button', class: 'emoji-pick emoji-pick--none', 'data-emoji': '' }, 'None');
  ui.customEmoji = el('input', {
    class: 'field__input emoji-custom', type: 'text', maxlength: 8,
    placeholder: 'Other', 'aria-label': 'Type any emoji', autocomplete: 'off',
  });
  const picks = el('div', { class: 'emoji-picks' }, ui.emojiButtons, ui.noEmoji, ui.customEmoji);
  picks.addEventListener('click', (e) => {
    const button = e.target.closest('[data-emoji]');
    if (!button) return;
    chosenEmoji = button.dataset.emoji;
    ui.customEmoji.value = '';
    updateEmojiButtons();
  });
  ui.customEmoji.addEventListener('input', () => {
    chosenEmoji = firstCharacter(ui.customEmoji.value);
    updateEmojiButtons();
  });

  ui.message = el('p', { class: 'form-message', role: 'status' });
  ui.save = el('button', { type: 'submit', class: 'plate' }, 'Save');
  ui.delete = el('button', { type: 'button', class: 'plate plate--danger' }, 'Delete');
  ui.delete.addEventListener('click', onDeleteTap);

  ui.form = el('form', { class: 'cd-form', novalidate: true },
    ui.heading,
    el('label', { class: 'field' }, el('span', { class: 'field__label' }, 'What are we counting down to?'), ui.title),
    el('label', { class: 'field' }, el('span', { class: 'field__label' }, 'Date'), ui.date),
    el('fieldset', { class: 'field' },
      el('legend', { class: 'field__label' }, 'Emoji ', el('i', {}, '(optional)')),
      picks,
    ),
    ui.message,
    el('div', { class: 'cd-form__actions' }, ui.save, ui.delete),
  );
  ui.form.addEventListener('submit', (e) => { e.preventDefault(); onSave(); });

  const close = el('button', { type: 'button', class: 'seal panel__close', 'aria-label': 'Close' }, icon('i-close'));
  close.addEventListener('click', () => dialog.close());

  dialog = el('dialog', { class: 'panel', 'aria-labelledby': 'cd-panel-title' },
    el('div', { class: 'card panel__sheet' },
      el('header', { class: 'panel__header' },
        icon('i-hourglass', 'panel__icon'),
        el('h2', { class: 'panel__title', id: 'cd-panel-title' }, 'Countdowns'),
        close,
      ),
      el('div', { class: 'panel__body cd-editor' },
        el('section', { class: 'cd-editor__list', 'aria-label': 'Your countdowns' }, newButton, ui.list),
        ui.form,
      ),
    ),
  );
  dialog.addEventListener('close', disarmDelete);
  document.body.append(dialog);
}


/* ---------- Form modes --------------------------------------------------- */

function startNew() {
  editingId = null;
  fillForm({ title: '', date: '', emoji: '' });
  ui.heading.textContent = 'New countdown';
  ui.delete.hidden = true;
}

function startEdit(id) {
  const countdown = countdowns.find((c) => c.id === id);
  if (!countdown) return;
  editingId = id;
  fillForm(countdown);
  ui.heading.textContent = 'Edit countdown';
  ui.delete.hidden = false;
  renderList();
}

function fillForm({ title, date, emoji }) {
  ui.title.value = title;
  ui.date.value = date;
  ui.date.min = isoDateLocal(new Date());
  chosenEmoji = emoji ?? '';
  ui.customEmoji.value = QUICK_EMOJI.includes(chosenEmoji) ? '' : chosenEmoji;
  updateEmojiButtons();
  showMessage('');
  disarmDelete();
}

function updateEmojiButtons() {
  for (const button of [...ui.emojiButtons, ui.noEmoji]) {
    const selected = button.dataset.emoji === chosenEmoji && !(chosenEmoji && ui.customEmoji.value);
    button.classList.toggle('is-selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
}


/* ---------- Save & delete ------------------------------------------------ */

function onSave() {
  const title = ui.title.value.trim().replace(/\s+/g, ' ').slice(0, TITLE_MAX);
  const date = ui.date.value;

  if (!title) return showMessage('Give it a name, like “Beach Trip”.', 'error');
  if (!date) return showMessage('Pick a date.', 'error');
  if (daysUntil(date) < 0) return showMessage('That date has already passed. Pick today or later.', 'error');

  const fields = { title, date, emoji: chosenEmoji };
  if (editingId) {
    countdowns = countdowns.map((c) => (c.id === editingId ? { ...c, ...fields } : c));
  } else {
    countdowns.push({ id: newId(), ...fields });
  }
  commit();
  document.activeElement?.blur();   // tuck the on-screen keyboard away

  if (editingId) {
    showMessage('Saved.', 'ok');
  } else {
    startNew();                       // ready for the next one
    showMessage(`Added “${title}”.`, 'ok');
  }
  renderList();
}

function onDeleteTap() {
  // First tap arms the button; a second tap within a few seconds deletes.
  if (!ui.delete.classList.contains('is-armed')) {
    ui.delete.classList.add('is-armed');
    ui.delete.textContent = 'Tap again to delete';
    deleteArmedTimer = setTimeout(disarmDelete, DELETE_CONFIRM_MS);
    return;
  }
  const removed = countdowns.find((c) => c.id === editingId);
  countdowns = countdowns.filter((c) => c.id !== editingId);
  commit();
  startNew();
  showMessage(removed ? `Deleted “${removed.title}”.` : 'Deleted.', 'ok');
  renderList();
}

function disarmDelete() {
  clearTimeout(deleteArmedTimer);
  ui.delete.classList.remove('is-armed');
  ui.delete.textContent = 'Delete';
}

function commit() {
  countdowns.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  onChange(countdowns.map((c) => ({ ...c })));
}

function showMessage(text, kind = '') {
  ui.message.textContent = text;
  ui.message.className = `form-message${kind ? ` is-${kind}` : ''}`;
}


/* ---------- List --------------------------------------------------------- */

function renderList() {
  if (countdowns.length === 0) {
    ui.list.replaceChildren(el('li', { class: 'cd-rows__empty' },
      'No countdowns yet. Fill in the form to add your first.'));
    return;
  }

  ui.list.replaceChildren(...countdowns.map((c) => {
    const days = daysUntil(c.date);
    const classes = ['cd-row', c.id === editingId && 'is-selected', days < 0 && 'is-past'].filter(Boolean).join(' ');
    return el('li', {},
      el('button', { type: 'button', class: classes, 'data-id': c.id },
        el('span', { class: 'cd-row__emoji' }, c.emoji || '⌛'),
        el('span', { class: 'cd-row__text' },
          el('span', { class: 'cd-row__title' }, c.title),
          el('span', { class: 'cd-row__date' }, formatShortDate(parseIsoDate(c.date))),
        ),
        el('span', { class: 'cd-row__days' }, describeDays(days)),
      ),
    );
  }));
}

function describeDays(days) {
  if (days < 0) return 'Passed';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `in ${days} days`;
}


/* ---------- Helpers ------------------------------------------------------ */

/** A unique id. crypto.randomUUID only exists on HTTPS, so fall back on plain HTTP (local dev). */
function newId() {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** The first visible character, keeping multi-part emoji (👩‍👧, 🏖️) whole. */
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
function firstCharacter(text) {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (segmenter) return segmenter.segment(trimmed)[Symbol.iterator]().next().value.segment;
  return Array.from(trimmed)[0];
}
