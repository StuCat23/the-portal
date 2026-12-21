/* ==========================================================================
   features/ambient.js: drifting dust motes
   --------------------------------------------------------------------------
   Creates MOTE_COUNT small glowing dots once. Everything after that is
   CSS (see "Dust motes" in theme.css): each mote gets randomized
   custom properties, so no two drift in step and no JavaScript runs while
   they move.

   Off switches live in CSS: prefers-reduced-motion, body.is-ambient-off
   (set here when AMBIENT.enabled is off on the Settings screen), and
   body.is-paused (page hidden).

   Reads/writes: nothing.  Depends on: lib/settings.js (AMBIENT).
   ========================================================================== */

import { AMBIENT } from '../lib/settings.js';

const MOTE_COUNT = 12;   // keep this low: each mote is its own GPU layer

const rand = (min, max) => min + Math.random() * (max - min);

export function init(root) {
  // Switched off on the Settings screen: no motes, no flicker (theme.css).
  if (!AMBIENT.enabled) {
    document.body.classList.add('is-ambient-off');
    return;
  }

  const frag = document.createDocumentFragment();

  for (let i = 0; i < MOTE_COUNT; i++) {
    const mote = document.createElement('span');
    mote.className = 'mote';

    const duration = rand(25, 45);
    mote.style.setProperty('--x', `${rand(2, 98).toFixed(1)}%`);
    mote.style.setProperty('--size', `${rand(2, 5).toFixed(1)}px`);
    mote.style.setProperty('--dur', `${duration.toFixed(1)}s`);
    // A negative delay starts each mote partway through its journey, so the
    // screen isn't empty on load.
    mote.style.setProperty('--delay', `${(-rand(0, duration)).toFixed(1)}s`);
    mote.style.setProperty('--sway', `${rand(-40, 40).toFixed(0)}px`);
    mote.style.setProperty('--drift', `${rand(-80, 80).toFixed(0)}px`);
    mote.style.setProperty('--peak', rand(0.15, 0.5).toFixed(2));

    frag.append(mote);
  }

  root.append(frag);
}
