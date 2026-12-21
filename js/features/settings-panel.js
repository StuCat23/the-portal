/* ==========================================================================
   features/settings-panel.js: the Settings screen
   --------------------------------------------------------------------------
   A full-screen panel (a <dialog>), opened by holding the title
   (settings.js):

     ┌─ ⚙ Settings ─────────────────────────────────────────────── (✕) ─┐
     │  General   │  (the chosen section's settings)                    │
     │  Weather   │                                                     │
     │  Calendars │                                                     │
     │  Photos    │                                                     │
     │  Night     │                                                     │
     │  Backup    │  ─────────────────────────────────────────────────  │
     │            │  Reset to defaults              [ Save & restart ]  │
     └───────────────────────────────────────────────────────────────────┘

   Save checks every section, saves the changes (lib/settings.js) and
   restarts the app, so every feature picks them up. Closing without
   saving keeps nothing. "Reset to defaults" (two taps) forgets every
   change and goes back to config.js. The Backup section has its own
   buttons.

   The panel is built fresh each time it opens, from the current settings.

   Reads/writes: portal:settings:v1 (via lib/settings.js).
   Depends on: lib/dom.js, lib/settings.js, features/settings-forms.js,
   features/settings-backup.js.
   ========================================================================== */

import { el, icon } from '../lib/dom.js';
import { saveSettings, resetSettings } from '../lib/settings.js';
import { buildSections } from './settings-forms.js';
import { buildBackupSection } from './settings-backup.js';

const CONFIRM_MS = 3000;
const RESTART_DELAY_MS = 700;   // long enough to read "Saved"

let dialog = null;

export function openSettingsPanel() {
  dialog?.remove();
  dialog = build();
  document.body.append(dialog);
  dialog.showModal();
}

function build() {
  const sections = [...buildSections(), buildBackupSection()];
  const message = el('p', { class: 'form-message', 'aria-live': 'polite' });
  const saveButton = el('button', { type: 'button', class: 'plate' }, 'Save & restart');
  const resetButton = el('button', { type: 'button', class: 'text-button' }, 'Reset to defaults');
  const footer = el('footer', { class: 'settings__footer' }, resetButton, message, saveButton);
  const content = el('div', { class: 'settings__content' }, sections.map((s) => s.node), footer);

  /* ---- Section tabs ---- */
  const tabs = sections.map((s) => {
    const tab = el('button', { type: 'button', class: 'settings__tab' }, s.title);
    tab.addEventListener('click', () => show(s.id));
    return { id: s.id, tab };
  });
  const show = (id) => {
    for (const s of sections) s.node.hidden = s.id !== id;
    for (const t of tabs) {
      t.tab.classList.toggle('is-active', t.id === id);
      t.tab.setAttribute('aria-current', t.id === id ? 'true' : 'false');
    }
    footer.hidden = Boolean(sections.find((s) => s.id === id)?.noSave);
    content.scrollTop = 0;
  };

  /* ---- Save ---- */
  saveButton.addEventListener('click', () => {
    const values = {};
    for (const s of sections) {
      if (!s.read) continue;
      try {
        Object.assign(values, s.read());
      } catch (err) {
        show(s.id);
        say(message, err.message, 'error');
        return;
      }
    }
    if (!saveSettings(values)) {
      say(message, 'Couldn’t save: the tablet’s storage may be full.', 'error');
      return;
    }
    restart(message, 'Saved. Restarting…');
  });

  /* ---- Reset (two taps) ---- */
  let armedTimer = null;
  const disarm = () => {
    clearTimeout(armedTimer);
    resetButton.textContent = 'Reset to defaults';
    resetButton.classList.remove('is-armed');
  };
  resetButton.addEventListener('click', () => {
    if (!resetButton.classList.contains('is-armed')) {
      resetButton.classList.add('is-armed');
      resetButton.textContent = 'Tap again to reset';
      armedTimer = setTimeout(disarm, CONFIRM_MS);
      return;
    }
    disarm();
    resetSettings();
    restart(message, 'Back to the defaults. Restarting…');
  });

  const close = el('button', { type: 'button', class: 'seal panel__close', 'aria-label': 'Close' }, icon('i-close'));
  close.addEventListener('click', () => panel.close());

  const panel = el('dialog', { class: 'panel settings-panel', 'aria-labelledby': 'settings-title' },
    el('div', { class: 'card panel__sheet' },
      el('header', { class: 'panel__header' },
        icon('i-gear', 'panel__icon'),
        // The heading takes focus on opening, so the close seal doesn't start with a focus ring.
        el('h2', { class: 'panel__title', id: 'settings-title', tabindex: '-1', autofocus: true }, 'Settings'),
        close,
      ),
      el('div', { class: 'panel__body settings' },
        el('nav', { class: 'settings__nav', 'aria-label': 'Settings sections' }, tabs.map((t) => t.tab)),
        content,
      ),
    ),
  );
  panel.addEventListener('close', disarm);
  show(sections[0].id);
  return panel;
}

function restart(message, text) {
  say(message, text, 'ok');
  setTimeout(() => location.reload(), RESTART_DELAY_MS);
}

function say(node, text, kind) {
  node.textContent = text;
  node.classList.toggle('is-ok', kind === 'ok');
  node.classList.toggle('is-error', kind === 'error');
}
