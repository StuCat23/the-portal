/* ==========================================================================
   features/upkeep.js: keeping an always-on screen healthy
   --------------------------------------------------------------------------
   1. Offline support: registers the service worker (/sw.js), which keeps a
      copy of the app so it still opens without Wi-Fi. Only on https or
      localhost; browsers don't allow it on a plain-http LAN address.
   2. Keep awake: holds a Screen Wake Lock while the app is visible, and
      takes it again when the screen comes back (the browser drops it when
      the app is hidden). Where that isn't supported, the tablet's own
      setting does the job (README → tablet setup).
   3. Nightly reload at UPKEEP.reloadAt (config.js), to clear any slow memory
      build-up. It waits while a timer is set, an editor is open or someone
      is typing, and only reloads if the site answers: with no Wi-Fi, or an
      expired Cloudflare Access sign-in, a reload would leave the screen on
      an error or login page. More than 3 hours late (the tablet slept
      through it), it waits for the next night.

   Reads/writes: nothing.  Depends on: lib/settings.js (UPKEEP), lib/dates.js,
   features/timer.js (isTimerActive).
   ========================================================================== */

import { UPKEEP } from '../lib/settings.js';
import { msUntilClockTime } from '../lib/dates.js';
import { isTimerActive } from './timer.js';

const RETRY_MS = 10 * 60_000;            // busy or unreachable: try again in 10 minutes
const TOO_LATE_MS = 3 * 60 * 60_000;     // give up for the night after 3 hours
const CHECK_TIMEOUT_MS = 10_000;

let lock = null;
let asking = false;
let reloadDue = 0;

export function init() {
  registerServiceWorker();
  keepAwake();
  scheduleReload();
}


/* ---------- 1. Offline support ------------------------------------------- */

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  navigator.serviceWorker.register('sw.js')
    .catch((err) => console.warn('[portal] offline support unavailable:', err));
}


/* ---------- 2. Keep the screen awake ------------------------------------- */

function keepAwake() {
  if (!('wakeLock' in navigator)) return;
  requestLock();
  document.addEventListener('visibilitychange', requestLock);
  // Some browsers only grant the lock after a tap. Cheap: returns at once while it's held.
  document.addEventListener('pointerdown', requestLock, { passive: true });
}

async function requestLock() {
  if (lock || asking || document.hidden) return;
  asking = true;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; });
  } catch {
    // Not allowed yet (no tap so far) or not supported: the device setting covers it.
  } finally {
    asking = false;
  }
}


/* ---------- 3. Nightly reload -------------------------------------------- */

function scheduleReload() {
  const wait = msUntilClockTime(UPKEEP.reloadAt);
  reloadDue = Date.now() + wait;
  setTimeout(tryReload, wait);
}

async function tryReload() {
  if (Date.now() - reloadDue > TOO_LATE_MS) return scheduleReload();
  if (isBusy() || !(await siteAnswers())) {
    setTimeout(tryReload, RETRY_MS);
    return;
  }
  location.reload();
}

function isBusy() {
  return isTimerActive()
    || Boolean(document.querySelector('dialog[open]'))
    || document.body.classList.contains('is-typing');
}

/** Does the site answer with the real page? (A redirect = sign-in expired.) */
async function siteAnswers() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  try {
    const res = await fetch(location.pathname, {
      method: 'HEAD', cache: 'no-store', redirect: 'manual', signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
