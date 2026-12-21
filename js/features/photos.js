/* ==========================================================================
   features/photos.js: the Photos screen (#photos)
   --------------------------------------------------------------------------
   One parchment card:
     header: "24 photos · 38 MB", [Start slideshow], [Add photos]
     body:   a grid of thumbnails, each with a delete seal.
   "Add photos" opens the tablet's photo picker (several at once). Each
   photo is shrunk (lib/photo-resize.js) and saved on the tablet
   (lib/photo-db.js), one at a time, with progress shown in the header.
   Deleting takes two taps: the first arms it ("Tap again to delete"),
   and it disarms itself after 3 seconds.

   Memory: thumbnails are shown through object URLs, which are all revoked
   when the grid is redrawn and when the screen is left, so the grid holds
   nothing while it's hidden.

   Reads/writes: IndexedDB "portal-photos" through lib/photo-db.js.
   Fires: "portal:slideshow-start" (features/slideshow.js listens).
   Depends on: lib/photo-db.js, lib/photo-resize.js, lib/dom.js, lib/settings.js (PHOTOS).
   ========================================================================== */

import { listThumbs, addPhoto, deletePhoto } from '../lib/photo-db.js';
import { resizePhoto } from '../lib/photo-resize.js';
import { el, icon } from '../lib/dom.js';
import { PHOTOS } from '../lib/settings.js';

const ARM_MS = 3000;

let grid = null;
let meta = null;
let statusEl = null;
let startBtn = null;
let fileInput = null;
let visible = false;
let busy = false;            // adding photos: redraw once at the end, not per photo
let thumbUrls = [];          // object URLs currently in the grid
let armed = null;            // { tile, timer } awaiting the second delete tap

export function init(root) {
  fileInput = el('input', { class: 'photos__input', type: 'file', accept: 'image/*', multiple: true, tabindex: '-1' });
  startBtn = el('button', { class: 'plate', type: 'button' }, 'Start slideshow');

  const card = el('article', { class: 'card photos' },
    el('header', { class: 'card__header photos__header' },
      icon('i-frame', 'card__icon'),
      el('div', { class: 'photos__heading' },
        el('h2', { class: 'card__title' }, 'Photos'),
        meta = el('p', { class: 'photos__meta' })),
      statusEl = el('p', { class: 'photos__status form-message', 'aria-live': 'polite' }),
      startBtn,
      // A <label> opens the file picker reliably on iOS; the input itself is hidden.
      el('label', { class: 'plate photos__add' }, icon('i-plus'), 'Add photos', fileInput)),
    grid = el('div', { class: 'card__body photos__grid' }),
  );
  root.replaceChildren(card);

  fileInput.addEventListener('change', () => {
    const files = [...fileInput.files];
    fileInput.value = '';                     // so choosing the same photos again still fires
    if (files.length) addFiles(files);
  });
  startBtn.addEventListener('click', () => document.dispatchEvent(new CustomEvent('portal:slideshow-start')));
  grid.addEventListener('click', onGridTap);
  document.addEventListener('portal:photos-updated', () => { if (visible && !busy) render(); });
}

export function onShow() {
  visible = true;
  render();
}

export function onHide() {
  visible = false;
  disarm();
  clearGrid();
}


/* ---------- Grid --------------------------------------------------------- */

async function render() {
  let photos;
  try {
    photos = await listThumbs();
  } catch (err) {
    console.error('[photos] could not read the photo store:', err);
    clearGrid();
    grid.append(empty('The photos couldn’t be opened.', 'Try reloading the app.'));
    return;
  }
  if (!visible) return;

  const bytes = photos.reduce((sum, p) => sum + p.size, 0);
  meta.textContent = photos.length
    ? `${photos.length} ${photos.length === 1 ? 'photo' : 'photos'} · ${formatSize(bytes)}`
    : '';
  startBtn.disabled = photos.length === 0;

  const scroll = grid.scrollTop;
  clearGrid();
  if (photos.length === 0) {
    grid.append(empty('No photos yet.',
      PHOTOS.idleMinutes > 0
        ? `Tap “Add photos” to choose some from this tablet. They play as a slideshow after ${PHOTOS.idleMinutes} ${PHOTOS.idleMinutes === 1 ? 'minute' : 'minutes'} without a touch.`
        : 'Tap “Add photos” to choose some from this tablet. Tap “Start slideshow” to play them.'));
    return;
  }
  grid.append(...photos.map(tile));
  grid.scrollTop = scroll;
}

function tile(photo) {
  const url = URL.createObjectURL(photo.thumb);
  thumbUrls.push(url);
  return el('figure', { class: 'photo-tile', 'data-id': photo.id },
    el('img', { class: 'photo-tile__img', src: url, alt: '', loading: 'lazy', decoding: 'async' }),
    el('figcaption', { class: 'photo-tile__confirm' }, 'Tap again to delete'),
    el('button', { class: 'photo-tile__delete', type: 'button', 'aria-label': 'Delete photo' },
      el('span', { class: 'seal photo-tile__seal' }, icon('i-close'))));
}

/** Empty the grid and free every thumbnail. */
function clearGrid() {
  armed = null;
  grid.replaceChildren();
  thumbUrls.forEach((url) => URL.revokeObjectURL(url));
  thumbUrls = [];
}

function empty(title, text) {
  return el('div', { class: 'photos__empty' },
    el('p', { class: 'photos__empty-title' }, title),
    el('p', {}, text));
}


/* ---------- Deleting (two taps) ------------------------------------------ */

async function onGridTap(event) {
  const button = event.target.closest('.photo-tile__delete');
  if (!button) { disarm(); return; }
  const tileEl = button.closest('.photo-tile');

  if (armed?.tile !== tileEl) {               // first tap: arm this one
    disarm();
    tileEl.classList.add('is-armed');
    armed = { tile: tileEl, timer: setTimeout(disarm, ARM_MS) };
    return;
  }
  disarm();                                   // second tap: delete
  tileEl.classList.add('is-deleting');
  try {
    await deletePhoto(tileEl.dataset.id);     // fires photos-updated → redraw
  } catch (err) {
    console.error('[photos] delete failed:', err);
    tileEl.classList.remove('is-deleting');
    say('That photo couldn’t be deleted.', 'is-error');
  }
}

function disarm() {
  if (!armed) return;
  clearTimeout(armed.timer);
  armed.tile.classList.remove('is-armed');
  armed = null;
}


/* ---------- Adding ------------------------------------------------------- */

async function addFiles(files) {
  if (busy) return;
  busy = true;
  navigator.storage?.persist?.().catch(() => {});   // ask the browser not to evict the photos

  const images = files.filter((f) => !f.type || f.type.startsWith('image/'));
  let added = 0;
  let failed = files.length - images.length;
  let full = false;

  for (const [i, file] of images.entries()) {
    say(`Adding ${i + 1} of ${images.length}…`);
    try {
      await addPhoto(await resizePhoto(file));
      added++;
    } catch (err) {
      if (err?.name === 'QuotaExceededError') { full = true; break; }
      console.warn('[photos] skipped a file:', file.name, err);
      failed++;
    }
  }

  busy = false;
  if (visible) await render();
  const parts = [];
  if (added) parts.push(`Added ${added} ${added === 1 ? 'photo' : 'photos'}.`);
  if (failed) parts.push(`${failed} couldn’t be read.`);
  if (full) parts.push('The tablet is out of room for more photos.');
  say(parts.join(' ') || 'Nothing was added.', failed || full ? 'is-error' : 'is-ok');
}

let sayTimer = null;
function say(text, kind = '') {
  statusEl.textContent = text;
  statusEl.className = `photos__status form-message ${kind}`;
  clearTimeout(sayTimer);
  if (kind) sayTimer = setTimeout(() => { statusEl.textContent = ''; }, 6000);
}

function formatSize(bytes) {
  return bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB`
    : bytes >= 1e6 ? `${Math.round(bytes / 1e6)} MB`
      : `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}
