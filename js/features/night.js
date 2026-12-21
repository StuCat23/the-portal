/* ==========================================================================
   features/night.js: night mode
   --------------------------------------------------------------------------
   Between NIGHT.from and NIGHT.to (config.js) it sets html.is-night, which
   (theme.css 5i) switches to a darker palette, fades in the night veil (a
   dark layer over everything, taps pass through) and stops the dust and
   candle flicker.

   - A tap lifts the veil for NIGHT.wakeMinutes (html.is-night-awake).
   - Inside Fully Kiosk Browser with its JavaScript Interface on, it also
     turns the real screen brightness down (NIGHT.backlight).
   - Other features can ask isNight(); `portal:night-changed` fires on
     document when it starts or ends (the slideshow listens).

   It checks again at the next switch-over time, at least every 15 minutes
   (so clock changes and a sleeping tablet can't leave it stuck) and
   whenever the screen comes back on.

   Reads/writes: nothing.  Depends on: lib/settings.js (NIGHT), lib/dates.js.
   ========================================================================== */

import { NIGHT } from '../lib/settings.js';
import { parseClockTime, msUntilClockTime } from '../lib/dates.js';

const MAX_WAIT_MS = 15 * 60_000;

let night = false;
let checkTimer = null;
let wakeTimer = null;

/** True while night mode is on. */
export function isNight() {
  return night;
}

export function init(veil) {
  veil.style.setProperty('--night-dim', String(NIGHT.dim));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  // Capture phase, passive: sees every tap first and never delays it.
  document.addEventListener('pointerdown', wake, { capture: true, passive: true });
  check();
}

function check() {
  clearTimeout(checkTimer);
  const now = new Date();
  setNight(inNightHours(now));
  const untilSwitch = Math.min(msUntilClockTime(NIGHT.from, now), msUntilClockTime(NIGHT.to, now));
  checkTimer = setTimeout(check, Math.min(untilSwitch + 1000, MAX_WAIT_MS));
}

function inNightHours(now) {
  const minute = now.getHours() * 60 + now.getMinutes();
  const from = parseClockTime(NIGHT.from);
  const to = parseClockTime(NIGHT.to);
  if (!NIGHT.enabled || from === to) return false;     // switched off, or same time = off
  return from < to
    ? minute >= from && minute < to                     // e.g. 01:00–05:00
    : minute >= from || minute < to;                    // e.g. 22:00–06:00 (crosses midnight)
}

function setNight(on) {
  if (on === night) return;
  night = on;
  document.documentElement.classList.toggle('is-night', on);
  endWake();
  document.dispatchEvent(new CustomEvent('portal:night-changed', { detail: { night: on } }));
}

/** A tap at night: brighten for a while. */
function wake() {
  if (!night) return;
  document.documentElement.classList.add('is-night-awake');
  setBacklight(NIGHT.backlight.day);
  clearTimeout(wakeTimer);
  wakeTimer = setTimeout(endWake, NIGHT.wakeMinutes * 60_000);
}

function endWake() {
  clearTimeout(wakeTimer);
  document.documentElement.classList.remove('is-night-awake');
  setBacklight(night ? NIGHT.backlight.night : NIGHT.backlight.day);
}

/** Fully Kiosk Browser's JavaScript Interface, when it's there. */
function setBacklight(level) {
  try {
    window.fully?.setScreenBrightness?.(level);
  } catch { /* not in Fully, or the interface is off: the veil still dims */ }
}
