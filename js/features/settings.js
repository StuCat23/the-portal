/* ==========================================================================
   features/settings.js: the way into Settings
   --------------------------------------------------------------------------
   Hold the title in the top bar for HOLD_MS to open the Settings screen.
   It's hidden on purpose, so children don't change things by accident; a
   quick tap does nothing. While held, the title shrinks a little
   (.is-holding in theme.css) to show something is happening.

   The panel's code (settings-panel.js) only loads the first time it's
   opened, so it costs nothing at startup.

   Reads/writes: nothing.  Depends on: features/settings-panel.js (loaded on demand).
   ========================================================================== */

const HOLD_MS = 800;    // keep in step with --dur-hold in theme.css
const MOVE_PX = 12;     // a finger that slides this far is scrolling or swiping, not holding

let holdTimer = null;
let startX = 0;
let startY = 0;

export function init(title) {
  title.setAttribute('title', 'Hold to open Settings');
  title.addEventListener('pointerdown', (e) => {
    startX = e.clientX;
    startY = e.clientY;
    title.classList.add('is-holding');
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => { cancel(); openSettings(); }, HOLD_MS);
  });
  title.addEventListener('pointermove', (e) => {
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > MOVE_PX) cancel();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) title.addEventListener(type, cancel);
  // Android shows a "copy text" menu on long-press; there's nothing to copy here.
  title.addEventListener('contextmenu', (e) => e.preventDefault());

  function cancel() {
    clearTimeout(holdTimer);
    title.classList.remove('is-holding');
  }
}

async function openSettings() {
  try {
    const { openSettingsPanel } = await import('./settings-panel.js');
    openSettingsPanel();
  } catch (err) {
    console.error('[portal] the Settings screen failed to open:', err);
  }
}
