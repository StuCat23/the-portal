/* ==========================================================================
   lib/idle.js: notice when nobody has touched the screen for a while
   --------------------------------------------------------------------------
   onIdle(ms, callback) calls back once the screen has gone `ms` without a
   touch, tap, key press or scroll. It calls back again only after the next
   touch followed by another quiet spell. If the callback returns false
   ("not now"), it's asked again after another `ms`.

   Cheap enough to run all day: a touch only records the time (no timer
   is reset on every event); one timer checks when the quiet spell could
   have ended and, if there was a touch since, sleeps again.

   Reads/writes: nothing.  Depends on: nothing.
   ========================================================================== */

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'];

/** Start watching. Returns { reset() } to count as activity (e.g. after a slideshow ends). */
export function onIdle(ms, callback) {
  let lastActivity = Date.now();
  let fired = false;
  let timer = null;

  const schedule = (delay) => {
    clearTimeout(timer);
    timer = setTimeout(check, Math.max(delay, 1000));
  };

  const check = () => {
    const quietFor = Date.now() - lastActivity;
    if (quietFor < ms) { schedule(ms - quietFor); return; }
    if (fired) return;
    fired = callback() !== false;
    if (!fired) schedule(ms);
  };

  const activity = () => {
    lastActivity = Date.now();
    if (fired) { fired = false; schedule(ms); }
  };

  for (const type of ACTIVITY_EVENTS) {
    document.addEventListener(type, activity, { capture: true, passive: true });
  }
  schedule(ms);

  return { reset: activity };
}
