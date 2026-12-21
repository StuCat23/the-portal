/* ==========================================================================
   features/timer-panel.js: the panel for setting the kitchen timer
   --------------------------------------------------------------------------
   Built by features/timer.js (not listed in app.js on its own). A compact
   parchment sheet in a <dialog class="panel">:

     Not running:  big readout ("5:00"), preset chips (1 min … 1 hr),
                   −1 / +1 / +5 min chips, and Start.
     Running:      the live countdown, "Ends at 2:45 PM", Pause/Resume,
                   +1 / +5 min, and Stop (two taps, like other deletes).

   Start closes the panel so the countdown shows in the top bar.

   Reads/writes: nothing (timer.js owns the state).
   Depends on: lib/dom.js, lib/dates.js, lib/settings.js (TIMER).
   ========================================================================== */

import { TIMER } from '../lib/settings.js';
import { el, icon } from '../lib/dom.js';
import { formatTime } from '../lib/dates.js';

const MIN = 60_000;
const MAX_MS = 12 * 60 * MIN;
const ARM_MS = 3000;

/** "4:32", "1:05:00"; with words=true, "10 minute" / "1 hr 30 min" (for "… timer"). */
export function formatDuration(ms, words = false) {
  if (words) {
    const mins = Math.round(ms / MIN);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (!h) return `${m} minute`;
    return m ? `${h} hr ${m} min` : `${h} hour`;
  }
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** api: { getState, remaining, start(ms), pause, resume, addTime(ms), stop } */
export function buildTimerPanel(api) {
  let dialog = null;
  let readout, status, setArea, runArea, presetChips, pauseBtn, stopBtn;
  let chosen = 5 * MIN;
  let armTimer = null;

  function build() {
    const chip = (text, attrs) => el('button', { class: 'chip', type: 'button', ...attrs }, text);
    presetChips = TIMER.presets.map((m) => chip(m % 60 === 0 ? `${m / 60} hr` : `${m} min`, { 'data-ms': m * MIN }));

    const close = el('button', { type: 'button', class: 'seal panel__close', 'aria-label': 'Close' }, icon('i-close'));
    close.addEventListener('click', () => dialog.close());

    dialog = el('dialog', { class: 'panel timer-panel', 'aria-labelledby': 'timer-panel-title' },
      el('div', { class: 'card panel__sheet' },
        el('header', { class: 'panel__header' },
          icon('i-timer', 'panel__icon'),
          el('h2', { class: 'panel__title', id: 'timer-panel-title' }, 'Timer'),
          close),
        el('div', { class: 'panel__body timer-panel__body' },
          readout = el('p', { class: 'timer-panel__readout', 'aria-live': 'off' }),
          status = el('p', { class: 'timer-panel__status' }),
          setArea = el('div', { class: 'timer-panel__set' },
            el('div', { class: 'timer-panel__presets' }, presetChips),
            el('div', { class: 'timer-panel__row' },
              chip('− 1 min', { 'data-add': -MIN }), chip('+ 1 min', { 'data-add': MIN }), chip('+ 5 min', { 'data-add': 5 * MIN }),
              el('button', { class: 'plate timer-panel__start', type: 'button', 'data-do': 'start' }, 'Start'))),
          runArea = el('div', { class: 'timer-panel__row timer-panel__run' },
            pauseBtn = el('button', { class: 'plate', type: 'button', 'data-do': 'pause' }),
            chip('+ 1 min', { 'data-add': MIN }), chip('+ 5 min', { 'data-add': 5 * MIN }),
            stopBtn = el('button', { class: 'plate plate--danger', type: 'button', 'data-do': 'stop' }, 'Stop')))));

    dialog.addEventListener('click', onTap);
    dialog.addEventListener('close', disarm);
    document.body.append(dialog);
  }

  function onTap(event) {
    const target = event.target.closest('button');
    if (!target) return;
    const running = ['running', 'paused'].includes(api.getState().status);
    if (target !== stopBtn) disarm();

    if (target.dataset.ms) chosen = Number(target.dataset.ms);
    if (target.dataset.add) {
      const add = Number(target.dataset.add);
      if (running) api.addTime(add);
      else chosen = Math.min(MAX_MS, Math.max(MIN, chosen + add));
    }
    if (target.dataset.do === 'start') { api.start(chosen); dialog.close(); return; }
    if (target.dataset.do === 'pause') (api.getState().status === 'paused' ? api.resume() : api.pause());
    if (target.dataset.do === 'stop') {
      if (!stopBtn.classList.contains('is-armed')) {          // first tap: arm
        stopBtn.classList.add('is-armed');
        stopBtn.textContent = 'Tap again to stop';
        armTimer = setTimeout(disarm, ARM_MS);
        return;
      }
      disarm();
      api.stop();
    }
    refresh();
  }

  function disarm() {
    clearTimeout(armTimer);
    stopBtn?.classList.remove('is-armed');
    if (stopBtn) stopBtn.textContent = 'Stop';
  }

  function refresh() {
    if (!dialog?.open) return;
    const { status: s } = api.getState();
    const running = s === 'running' || s === 'paused';
    setArea.hidden = running;
    runArea.hidden = !running;

    if (running) {
      const left = api.remaining();
      readout.textContent = formatDuration(left);
      status.textContent = s === 'paused' ? 'Paused' : `Ends at ${formatTime(new Date(Date.now() + left))}`;
      pauseBtn.textContent = s === 'paused' ? 'Resume' : 'Pause';
    } else {
      readout.textContent = formatDuration(chosen);
      status.textContent = 'Pick a time, then Start.';
      presetChips.forEach((c) => c.classList.toggle('is-selected', Number(c.dataset.ms) === chosen));
    }
    readout.classList.toggle('is-paused', s === 'paused');
  }

  return {
    open() {
      if (!dialog) build();
      chosen = api.getState().lastMs || chosen;
      dialog.showModal();
      refresh();
    },
    close() { if (dialog?.open) dialog.close(); },
    refresh,
  };
}
