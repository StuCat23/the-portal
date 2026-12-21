/* ==========================================================================
   features/slideshow.js: the idle photo slideshow
   --------------------------------------------------------------------------
   After PHOTOS.idleMinutes with no touches (or when "Start slideshow" is
   tapped on the Photos screen), the screen fades into a full-screen
   slideshow of the saved photos, in shuffled order:
     - each photo slowly zooms and drifts (a "Ken Burns" effect, CSS only)
     - photos crossfade over PHOTOS.fadeSeconds
     - a small gold-framed clock sits in the bottom-right corner
   Any tap fades it out and returns to the Today screen.

   Built to run for days without growing:
     - Two <img> layers are reused forever. At most two photos are decoded
       at once (the one showing and the one fading in), and each one's
       object URL is revoked as soon as it has faded out.
     - One timer for the next slide, one for the clock. Nothing else.
     - While it runs, the app underneath and the dust motes are hidden
       (visibility: hidden) so the browser stops painting them.
   It won't start while a full-screen editor (<dialog>) is open or the
   kitchen timer is set, and it waits if there are no photos yet.

   Reads/writes: photos through lib/photo-db.js (read only).
   Listens for: "portal:slideshow-start".
   Depends on: lib/photo-db.js, lib/idle.js, lib/dom.js, lib/dates.js, lib/settings.js (PHOTOS),
               features/timer.js (isTimerActive), features/night.js (isNight).
   ========================================================================== */

import { PHOTOS, NIGHT } from '../lib/settings.js';
import { listIds, getPhoto } from '../lib/photo-db.js';
import { onIdle } from '../lib/idle.js';
import { el, icon } from '../lib/dom.js';
import { timeParts, formatLongDate } from '../lib/dates.js';
import { isTimerActive } from './timer.js';
import { isNight } from './night.js';

const FADE_OUT_MS = 400;     // tap → back to the app (a little longer than --dur-med)

let root = null;
let layers = [];             // [{ box, img, url }] ×2, reused forever
let front = 0;               // index of the layer currently showing
let queue = [];              // ids still to show this round
let lastId = null;
let running = false;
let generation = 0;          // bumps on every start/stop, so stale async work gives up
let slideTimer = null;
let clockTimer = null;
let hideTimer = null;
let idle = null;
let clockEls = null;

export function init(rootEl) {
  root = rootEl;
  layers = [0, 1].map(() => {
    const img = el('img', { class: 'slide__img', alt: '', decoding: 'async' });
    return { box: el('div', { class: 'slide' }, img), img, url: null };
  });
  clockEls = { time: el('span'), period: el('span', { class: 'clock__period' }), date: el('div', { class: 'clock__date' }) };
  const corner = (pos) => icon('i-corner', `gold-frame__corner gold-frame__corner--${pos}`);

  root.style.setProperty('--slide-fade', `${PHOTOS.fadeSeconds}s`);
  root.style.setProperty('--slide-move', `${PHOTOS.slideSeconds + 2 * PHOTOS.fadeSeconds}s`);
  root.replaceChildren(
    layers[0].box, layers[1].box,
    el('div', { class: 'gold-frame gold-frame--small slideshow__clock' },
      corner('tl'), corner('tr'), corner('bl'), corner('br'),
      el('div', { class: 'clock__time' }, clockEls.time, clockEls.period),
      clockEls.date),
  );
  root.setAttribute('aria-label', 'Photo slideshow. Tap anywhere to return.');

  // Any tap ends it. preventDefault stops the tap from also "clicking" whatever
  // is underneath; the overlay stays in place (fading) until the tap is over.
  root.addEventListener('pointerdown', (e) => { e.preventDefault(); stop(); });
  document.addEventListener('keydown', () => stop());
  document.addEventListener('portal:slideshow-start', () => start());
  document.addEventListener('visibilitychange', onVisibility);

  // idleMinutes 0 = never start by itself ("Start slideshow" on Photos still works).
  if (PHOTOS.idleMinutes > 0) idle = onIdle(PHOTOS.idleMinutes * 60_000, () => {
    // An editor is open, or a kitchen timer is set (keep its countdown in view): try later.
    if (document.querySelector('dialog[open]') || isTimerActive()) return false;
    if (isNight() && !NIGHT.slideshow) return false;     // no bright photos at night
    start();
  });
  // Night begins mid-slideshow: back to the (dimmed) Today screen.
  document.addEventListener('portal:night-changed', (e) => {
    if (e.detail.night && !NIGHT.slideshow) stop();
  });
}


/* ---------- Start / stop ------------------------------------------------- */

async function start() {
  if (running) return;
  running = true;
  const gen = ++generation;
  clearTimeout(hideTimer);

  const ok = await showFirst(gen);
  if (gen !== generation) return;
  if (!ok) {                                 // no photos (yet): try again after the next quiet spell
    running = false;
    idle?.reset();
    return;
  }

  document.activeElement?.blur?.();          // closes an on-screen keyboard
  root.hidden = false;
  void root.offsetWidth;                     // let the browser see it hidden→shown, so it fades
  root.classList.add('is-visible');
  document.body.classList.add('is-slideshow');
  tickClock();
  scheduleNext();
}

/** Ends the slideshow and goes back to Today. Safe to call when not running. */
function stop() {
  if (!running) return;
  running = false;
  generation++;
  clearTimeout(slideTimer);
  clearTimeout(clockTimer);

  root.classList.remove('is-visible');
  document.body.classList.remove('is-slideshow');
  location.hash = '#today';
  idle?.reset();

  hideTimer = setTimeout(() => {
    root.hidden = true;
    layers.forEach((_, i) => release(i));
  }, FADE_OUT_MS);
}

function onVisibility() {
  if (!running) return;
  clearTimeout(slideTimer);
  clearTimeout(clockTimer);
  if (!document.hidden) {                    // screen back on: catch the clock up, carry on
    tickClock();
    scheduleNext();
  }
}


/* ---------- Slides ------------------------------------------------------- */

async function showFirst(gen) {
  queue = [];
  front = 0;
  for (let tries = 0; tries < 5; tries++) {
    const id = await nextId();
    if (!id || gen !== generation) return false;
    if (await load(front, id, gen)) {
      reveal(front);
      return true;
    }
  }
  return false;
}

function scheduleNext() {
  clearTimeout(slideTimer);
  slideTimer = setTimeout(advance, PHOTOS.slideSeconds * 1000);
}

async function advance() {
  const gen = generation;
  const back = 1 - front;
  const id = await nextId();
  if (gen !== generation) return;
  if (!id) { stop(); return; }               // every photo was deleted

  if (!(await load(back, id, gen))) {        // unreadable or just deleted: try another soon
    if (gen === generation) slideTimer = setTimeout(advance, 1000);
    return;
  }

  // Crossfade: the new photo fades in on top; the old one stays fully visible
  // underneath until it's covered, then is hidden and released.
  const old = front;
  layers[old].box.classList.remove('is-top');
  reveal(back);
  front = back;
  slideTimer = setTimeout(() => {
    if (gen !== generation) return;
    layers[old].box.classList.remove('is-shown');
    release(old);
    scheduleNext();
  }, PHOTOS.fadeSeconds * 1000);
}

/** Put photo `id` into layer i, decoded and ready. Returns false if it couldn't. */
async function load(i, id, gen) {
  release(i);
  let record;
  try { record = await getPhoto(id); } catch { return false; }
  if (!record || gen !== generation) return false;

  const layer = layers[i];
  layer.url = URL.createObjectURL(record.blob);
  layer.img.src = layer.url;
  try {
    await layer.img.decode();
  } catch {
    release(i);
    return false;
  }
  if (gen !== generation) { release(i); return false; }

  // Fill the screen, unless that would crop away too much (portrait photos):
  // then show the whole photo on the dark background.
  const screenRatio = innerWidth / innerHeight;
  const photoRatio = record.width / record.height;
  layer.box.classList.toggle('is-contained', photoRatio < screenRatio * 0.75);
  lastId = id;
  return true;
}

/** Show layer i on top and start its slow zoom (direction varies per photo). */
function reveal(i) {
  const { box } = layers[i];
  const zoomIn = Math.random() < 0.6;
  box.style.setProperty('--kb-from', zoomIn ? '1' : '1.12');
  box.style.setProperty('--kb-to', zoomIn ? '1.12' : '1');
  box.style.setProperty('--kb-x', `${(Math.random() * 6 - 3).toFixed(2)}%`);
  box.style.setProperty('--kb-y', `${(Math.random() * 4 - 2).toFixed(2)}%`);

  box.classList.remove('is-moving', 'is-shown');
  box.classList.add('is-top');
  void box.offsetWidth;                      // restart the zoom and the fade from the beginning
  box.classList.add('is-moving', 'is-shown');
}

/** Forget layer i's photo: drops the decoded image and frees the object URL. */
function release(i) {
  const layer = layers[i];
  layer.img.removeAttribute('src');
  if (layer.url) URL.revokeObjectURL(layer.url);
  layer.url = null;
  layer.box.classList.remove('is-moving');
}

/** The next id in shuffled order; reshuffles (picking up new photos) each round. */
async function nextId() {
  if (queue.length === 0) {
    try { queue = shuffle(await listIds()); } catch { queue = []; }
    // Don't show the same photo twice in a row across rounds.
    if (queue.length > 1 && queue[queue.length - 1] === lastId) queue.unshift(queue.pop());
  }
  return queue.pop() ?? null;
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}


/* ---------- Corner clock ------------------------------------------------- */

function tickClock() {
  clearTimeout(clockTimer);
  const now = new Date();
  const { time, period } = timeParts(now);
  clockEls.time.textContent = time;
  clockEls.period.textContent = period;
  clockEls.period.hidden = !period;
  clockEls.date.textContent = formatLongDate(now);
  clockTimer = setTimeout(tickClock, 60_000 - (Date.now() % 60_000) + 50);
}
