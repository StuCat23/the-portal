/* ==========================================================================
   features/settings-backup.js: the Backup section of the Settings screen
   --------------------------------------------------------------------------
   Save a backup: packs everything (lib/backup.js) into
   portal-backup-YYYY-MM-DD.json.
     - On a touch screen, it opens the share sheet ("Save to Files", AirDrop,
       Drive…). A download inside an iPad home-screen app can leave it
       stuck on a file preview, which is why the share sheet comes first.
     - Elsewhere, it downloads the file.

   Restore: choose a backup file, check its summary, then tap "Replace
   everything" twice within 3 seconds. The app restarts with the backup's
   data.

   Also shows how much storage the app uses, and when the last backup was saved.

   Reads/writes: portal:backup:v1 { lastExportAt: ms } (+ everything, via lib/backup.js).
   Depends on: lib/dom.js, lib/store.js, lib/backup.js, lib/dates.js, features/settings-forms.js.
   ========================================================================== */

import { el } from '../lib/dom.js';
import { load, save } from '../lib/store.js';
import { createBackup, readBackup, restoreBackup } from '../lib/backup.js';
import { formatShortDate, formatTime, isoDateLocal } from '../lib/dates.js';
import { choiceGroup } from './settings-forms.js';

const LAST_KEY = 'backup:v1';
const CONFIRM_MS = 3000;

export function buildBackupSection() {
  const last = el('p', { class: 'setting__note' });
  const storage = el('p', { class: 'setting__note' });
  const showLast = () => {
    const at = load(LAST_KEY)?.lastExportAt;
    last.textContent = at ? `Last backup saved ${formatShortDate(new Date(at))}.` : 'No backup saved yet.';
  };
  showLast();
  showStorage(storage);

  /* ---- Save ---- */
  const withPhotos = choiceGroup('Include photos', [{ value: true, label: 'Yes' }, { value: false, label: 'No' }], true);
  const saveButton = el('button', { type: 'button', class: 'plate' }, 'Save a backup');
  const saveMessage = el('p', { class: 'form-message', 'aria-live': 'polite' });
  saveButton.addEventListener('click', async () => {
    saveButton.disabled = true;
    say(saveMessage, 'Packing…');
    try {
      const blob = await createBackup({
        withPhotos: withPhotos.value,
        onProgress: (done, total) => say(saveMessage, `Packing photos: ${done} of ${total}…`),
      });
      const file = new File([blob], `portal-backup-${isoDateLocal(new Date())}.json`, { type: 'application/json' });
      if (await deliver(file)) {
        save(LAST_KEY, { lastExportAt: Date.now() });
        showLast();
        say(saveMessage, `Backup ready (${size(file.size)}). Keep it somewhere safe, like iCloud Drive or Google Drive.`, 'ok');
      } else {
        say(saveMessage, 'Not saved.');
      }
    } catch (err) {
      console.error('[portal] backup failed:', err);
      say(saveMessage, 'The backup couldn’t be made. Try again without photos.', 'error');
    } finally {
      saveButton.disabled = false;
    }
  });

  /* ---- Restore ---- */
  const input = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  const chooseButton = el('button', { type: 'button', class: 'plate' }, 'Choose a backup file…');
  const summary = el('p', { class: 'settings__summary', hidden: true });
  const replaceButton = el('button', { type: 'button', class: 'plate plate--danger', hidden: true }, 'Replace everything on this tablet');
  const restoreMessage = el('p', { class: 'form-message', 'aria-live': 'polite' });
  let chosen = null;
  let armedTimer = null;
  const disarm = () => {
    clearTimeout(armedTimer);
    replaceButton.classList.remove('is-armed');
    replaceButton.textContent = 'Replace everything on this tablet';
  };

  chooseButton.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    disarm();
    chosen = null;
    replaceButton.hidden = summary.hidden = true;
    say(restoreMessage, 'Reading…');
    try {
      chosen = await readBackup(file);
      summary.textContent = describe(chosen);
      summary.hidden = replaceButton.hidden = false;
      say(restoreMessage, 'Restoring replaces this tablet’s lists, settings and photos with the backup’s.');
    } catch (err) {
      say(restoreMessage, err.message, 'error');
    }
  });
  replaceButton.addEventListener('click', async () => {
    if (!chosen) return;
    if (!replaceButton.classList.contains('is-armed')) {
      replaceButton.classList.add('is-armed');
      replaceButton.textContent = 'Tap again to replace';
      armedTimer = setTimeout(disarm, CONFIRM_MS);
      return;
    }
    disarm();
    replaceButton.disabled = chooseButton.disabled = true;
    say(restoreMessage, 'Restoring…');
    try {
      await restoreBackup(chosen.backup, {
        onProgress: (done, total) => say(restoreMessage, `Restoring photos: ${done} of ${total}…`),
      });
      say(restoreMessage, 'Restored. Restarting…', 'ok');
    } catch (err) {
      console.error('[portal] restore failed:', err);
      say(restoreMessage, `${err.message || 'Something went wrong.'} Restarting…`, 'error');
    }
    setTimeout(() => location.reload(), 1200);
  });

  const node = el('div', { class: 'settings__section' },
    el('div', { class: 'settings__group' },
      el('h3', { class: 'settings__heading' }, 'Save a backup'),
      el('p', { class: 'setting__note' }, 'Everything kept on this tablet: settings, the grocery list, countdowns and photos. On an iPad, removing the home-screen icon deletes all of it, so save a backup now and then.'),
      withPhotos.node,
      el('div', { class: 'settings__actions' }, saveButton),
      saveMessage, last),
    el('div', { class: 'settings__group' },
      el('h3', { class: 'settings__heading' }, 'Restore from a backup'),
      el('div', { class: 'settings__actions' }, chooseButton, input),
      summary,
      el('div', { class: 'settings__actions' }, replaceButton),
      restoreMessage),
    storage,
  );
  return { id: 'backup', title: 'Backup', node, noSave: true };
}

/** Share sheet on touch screens, a download elsewhere. Resolves false if cancelled. */
async function deliver(file) {
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Portal backup' });
      return true;
    } catch (err) {
      if (err.name === 'AbortError') return false;   // closed the share sheet
    }
  }
  const url = URL.createObjectURL(file);
  const link = el('a', { href: url, download: file.name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}

function describe({ exportedAt, groceries, countdowns, photos, hasSettings }) {
  const when = exportedAt ? `${formatShortDate(new Date(exportedAt))}, ${formatTime(new Date(exportedAt))}` : 'an unknown date';
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const parts = [plural(groceries, 'grocery item'), plural(countdowns, 'countdown'), plural(photos, 'photo')];
  if (hasSettings) parts.push('settings');
  return `Backup from ${when}: ${parts.join(' · ')}.`;
}

async function showStorage(line) {
  try {
    const { usage } = await navigator.storage.estimate();
    const kept = await navigator.storage.persisted?.();
    line.textContent = `The app uses ${size(usage)} on this tablet${kept ? ', protected from automatic clean-up' : ''}.`;
  } catch {
    line.hidden = true;
  }
}

function say(node, text, kind = '') {
  node.textContent = text;
  node.classList.toggle('is-ok', kind === 'ok');
  node.classList.toggle('is-error', kind === 'error');
}

const size = (bytes) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);
