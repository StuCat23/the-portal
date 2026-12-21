/* ==========================================================================
   features/timer.js: the kitchen timer seal in the top bar
   --------------------------------------------------------------------------
   A wax seal with a stopwatch; while running, the countdown ("4:32")
   shows beside it. Tapping it opens the timer panel (timer-panel.js) to pick a
   time, start, pause, add minutes or stop.

   When it reaches zero, a full-screen "Time's up" appears over everything
   (even the slideshow) and a chime repeats for TIMER.alarmSeconds. Any
   tap stops it. The slideshow won't start while a timer is set.

   The timer survives a page reload: it's saved as the time it ends, not
   as a running count. Sound: browsers only allow sound after a tap, so
   the chime is unlocked when Start is tapped. (On an iPad, the side
   switch/silent mode can mute it, and after a reload it may stay silent
   until the next tap. The "Time's up" screen still appears.)

   Reads/writes: localStorage "portal:timer:v1"
     { status: "idle"|"running"|"paused"|"done", lastMs, durationMs,
       endsAt: ms|null, remainingMs: ms|null }
   Exports: isTimerActive() (used by slideshow.js).
   Depends on: lib/store.js, lib/dom.js, lib/dates.js, lib/settings.js (TIMER), features/timer-panel.js.
   ========================================================================== */

import { TIMER } from '../lib/settings.js';
import { load, save } from '../lib/store.js';
import { el, icon } from '../lib/dom.js';
import { buildTimerPanel, formatDuration } from './timer-panel.js';

const KEY = 'timer:v1';
const CHIME_EVERY_MS = 2500;
const IDLE = { status: 'idle', lastMs: 5 * 60_000, durationMs: 0, endsAt: null, remainingMs: null };

let state = { ...IDLE, ...load(KEY, {}) };
let button = null;
let seal = null;
let label = null;
let panel = null;
let alert = null;
let tickTimer = null;
let chimeTimer = null;
let chimeUntil = 0;
let audio = null;

export function init(root) {
  label = el('span', { class: 'timer-button__label' });
  seal = el('span', { class: 'seal' }, icon('i-timer'));
  button = el('button', { class: 'timer-button', type: 'button' }, seal, label);
  root.replaceChildren(button);

  panel = buildTimerPanel({
    getState: () => state,
    remaining,
    start, pause, resume, addTime, stop,
  });
  button.addEventListener('click', () => (state.status === 'done' ? dismiss() : panel.open()));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

  // Picking up after a reload: a timer that ended meanwhile shows "Time's up",
  // ringing only if it ended moments ago.
  if (state.status === 'running' && remaining() <= 0) finish(Date.now() - state.endsAt < TIMER.alarmSeconds * 1000);
  else if (state.status === 'done') showAlert(false);
  tick();
}

/** True while a timer is set, paused or ringing (the slideshow waits). */
export function isTimerActive() {
  return state.status !== 'idle';
}


/* ---------- State changes (called from the panel) ------------------------ */

function remaining() {
  if (state.status === 'running') return Math.max(0, state.endsAt - Date.now());
  if (state.status === 'paused') return state.remainingMs;
  return 0;
}

function start(ms) {
  unlockSound();                           // this runs inside the Start tap
  set({ status: 'running', lastMs: ms, durationMs: ms, endsAt: Date.now() + ms, remainingMs: null });
}

function pause() {
  if (state.status !== 'running') return;
  set({ status: 'paused', remainingMs: remaining(), endsAt: null });
}

function resume() {
  if (state.status !== 'paused') return;
  unlockSound();
  set({ status: 'running', endsAt: Date.now() + state.remainingMs, remainingMs: null });
}

function addTime(ms) {
  if (state.status === 'running') set({ endsAt: state.endsAt + ms, durationMs: state.durationMs + ms });
  if (state.status === 'paused') set({ remainingMs: state.remainingMs + ms, durationMs: state.durationMs + ms });
}

function stop() {
  set({ ...IDLE, lastMs: state.lastMs });
}

function set(changes) {
  state = { ...state, ...changes };
  save(KEY, state);
  tick();
}


/* ---------- Ticking and display ------------------------------------------ */

/** Redraw, and while running, wake again just as the next second ticks over. */
function tick() {
  clearTimeout(tickTimer);
  if (state.status === 'running' && remaining() <= 0) { finish(true); return; }

  const { status } = state;
  button.dataset.state = status;
  seal.classList.toggle('is-lit', status !== 'idle');
  label.textContent = status === 'idle' ? ''
    : status === 'done' ? 'Time’s up'
      : formatDuration(remaining());
  button.setAttribute('aria-label', status === 'idle' ? 'Kitchen timer'
    : status === 'done' ? 'Timer finished. Tap to stop.'
      : `Timer: ${formatDuration(remaining())} left${status === 'paused' ? ', paused' : ''}`);
  panel.refresh();

  if (status === 'running') tickTimer = setTimeout(tick, (remaining() % 1000) + 20);
}

function finish(ring) {
  set({ status: 'done', endsAt: null, remainingMs: null });
  showAlert(ring);
}


/* ---------- "Time's up" ---------------------------------------------------- */

function showAlert(ring) {
  panel.close();
  if (!alert) {
    alert = el('dialog', { class: 'timer-alert', 'aria-labelledby': 'timer-alert-title' },
      el('div', { class: 'gold-frame timer-alert__box' },
        icon('i-timer', 'timer-alert__icon'),
        el('h2', { class: 'timer-alert__title', id: 'timer-alert-title' }, 'Time’s up'),
        el('p', { class: 'timer-alert__what' }),
        el('p', { class: 'timer-alert__hint' }, 'Tap anywhere to stop')));
    alert.addEventListener('click', dismiss);
    alert.addEventListener('cancel', (e) => { e.preventDefault(); dismiss(); });   // Escape key
    document.body.append(alert);
  }
  alert.querySelector('.timer-alert__what').textContent = state.durationMs
    ? `${formatDuration(state.durationMs, true)} timer` : '';
  if (!alert.open) alert.showModal();

  clearInterval(chimeTimer);
  if (ring) {
    chimeUntil = Date.now() + TIMER.alarmSeconds * 1000;
    chime();
    chimeTimer = setInterval(() => (Date.now() < chimeUntil ? chime() : clearInterval(chimeTimer)), CHIME_EVERY_MS);
  }
}

function dismiss() {
  clearInterval(chimeTimer);
  if (alert?.open) alert.close();
  stop();
}


/* ---------- Chime (Web Audio: no sound files) ----------------------------- */

function unlockSound() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { /* no Web Audio: the alert still shows */ }
}

/** Three soft bell notes, rising. */
function chime() {
  if (!audio) return;
  const t0 = audio.currentTime + 0.05;
  [[880, 0], [1108.7, 0.22], [1318.5, 0.44]].forEach(([freq, delay]) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0 + delay);
    gain.gain.exponentialRampToValueAtTime(0.3, t0 + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + 1.4);
    osc.connect(gain).connect(audio.destination);
    osc.start(t0 + delay);
    osc.stop(t0 + delay + 1.5);              // stopped nodes are released automatically
  });
}
