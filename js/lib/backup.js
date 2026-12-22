/* ==========================================================================
   lib/backup.js: everything on this tablet, in one file
   --------------------------------------------------------------------------
   createBackup() packs every portal:* localStorage key (settings, the to-do
   list and its memory, countdowns, the timer) plus, if asked, every photo,
   into one JSON file. readBackup() checks a file and summarizes it;
   restoreBackup() replaces this tablet's data with it.

   Left out: the calendar and weather copies (*-cache:*). They refill
   themselves within a minute.

   File format (version 1):
     { format: "the-portal-backup", version: 1, exportedAt: ms,
       data:   { "<key without portal:>": <its JSON value>, … },
       photos: [{ id, width, height, addedAt, blob: "data:image/jpeg;base64,…", thumb: "data:…" }] }
   Photos are written one at a time into the file's parts, so the whole
   backup never has to sit in memory as one giant string.

   Reads/writes: localStorage (portal:*), IndexedDB photos.
   Depends on: lib/store.js, lib/photo-db.js.
   ========================================================================== */

import { listKeys, load, save, remove } from './store.js';
import { listIds, getPhoto, clearPhotos, putPhoto } from './photo-db.js';

const FORMAT = 'the-portal-backup';
const VERSION = 1;
const SKIP_KEY = /-cache:v\d+$/;
const KEY_PATTERN = /^[a-z0-9-]+:v\d+$/;

/** Build the backup file. onProgress(done, total) is called after each photo. */
export async function createBackup({ withPhotos = true, onProgress } = {}) {
  const data = {};
  for (const key of listKeys()) {
    if (!SKIP_KEY.test(key)) data[key] = load(key);
  }
  const head = JSON.stringify({ format: FORMAT, version: VERSION, exportedAt: Date.now(), data });
  const parts = [head.slice(0, -1), ',"photos":['];

  const ids = withPhotos ? await listIds() : [];
  let written = 0;
  for (const [i, id] of ids.entries()) {
    const photo = await getPhoto(id);
    if (photo) {
      parts.push((written++ ? ',' : '') + JSON.stringify({
        id: photo.id, width: photo.width, height: photo.height, addedAt: photo.addedAt,
        blob: await toDataUrl(photo.blob), thumb: await toDataUrl(photo.thumb),
      }));
    }
    onProgress?.(i + 1, ids.length);
  }
  parts.push(']}');
  return new Blob(parts, { type: 'application/json' });
}

/** Read and check a chosen file. Throws an Error with a friendly message if it isn't a backup. */
export async function readBackup(file) {
  let backup;
  try {
    backup = JSON.parse(await file.text());
  } catch {
    throw new Error('That file isn’t a Portal backup.');
  }
  if (backup?.format !== FORMAT || typeof backup.data !== 'object' || !Array.isArray(backup.photos)) {
    throw new Error('That file isn’t a Portal backup.');
  }
  if (backup.version > VERSION) throw new Error('That backup is from a newer version of the app.');
  const badPhoto = backup.photos.some((p) => typeof p?.id !== 'string'
    || !String(p.blob).startsWith('data:image/') || !String(p.thumb).startsWith('data:image/'));
  if (badPhoto) throw new Error('That backup is damaged (a photo can’t be read).');

  const count = (key) => (Array.isArray(backup.data[key]) ? backup.data[key].length : 0);
  return {
    backup,
    exportedAt: backup.exportedAt,
    todos: count('todos:v1') + count('groceries:v1'),   // older backups hold the grocery list, which becomes to-dos
    countdowns: count('countdowns:v1'),
    photos: backup.photos.length,
    hasSettings: Boolean(backup.data['settings:v1']),
  };
}

/** Replace everything on this tablet with the backup. onProgress(done, total) per photo. */
export async function restoreBackup(backup, { onProgress } = {}) {
  for (const key of listKeys()) remove(key);
  let saved = true;
  for (const [key, value] of Object.entries(backup.data)) {
    if (KEY_PATTERN.test(key)) saved = save(key, value) && saved;
  }

  await clearPhotos();
  for (const [i, p] of backup.photos.entries()) {
    await putPhoto({
      id: p.id, width: Number(p.width) || 0, height: Number(p.height) || 0, addedAt: Number(p.addedAt) || Date.now(),
      blob: await toBlob(p.blob), thumb: await toBlob(p.thumb),
    });
    onProgress?.(i + 1, backup.photos.length);
  }
  if (!saved) throw new Error('Some lists couldn’t be saved: the tablet’s storage may be full.');
}

function toDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function toBlob(dataUrl) {
  return (await fetch(dataUrl)).blob();
}
