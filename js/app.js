/* ==========================================================================
   app.js: entry point
   --------------------------------------------------------------------------
   Loads each feature module listed in FEATURES, calls its init(root), then
   starts the router.

   Each feature loads in its own try/catch, so a broken feature logs an
   error and the rest of the app keeps working.

   To add a feature: create js/features/NAME.js exporting init(root)
   (and optionally onShow/onHide), then add a line to FEATURES:
     name: file name in js/features/ (without .js)
     root: CSS selector for the element the feature controls
     view: (optional) route name; the router calls the feature's
           onShow/onHide when that view appears or disappears

   Reads/writes: nothing.  Depends on: router.js, js/features/*.
   ========================================================================== */

import { registerView, startRouter } from './router.js';

const FEATURES = [
  { name: 'ambient', root: '.ambient__motes' },
  { name: 'clock',   root: '#clock' },
  { name: 'settings', root: '.masthead__title' },   // hold the title to open Settings
  { name: 'timer',   root: '#timer' },
  { name: 'weather', root: '.card--weather', view: 'today' },
  { name: 'countdowns', root: '.card--countdowns', view: 'today' },
  { name: 'calendar', root: '.card--events', view: 'today' },
  { name: 'calendar-week', root: '#view-calendar', view: 'calendar' },
  { name: 'groceries-card', root: '.card--groceries', view: 'today' },
  { name: 'groceries', root: '#view-groceries', view: 'groceries' },
  { name: 'photos', root: '#view-photos', view: 'photos' },
  { name: 'slideshow', root: '#slideshow' },
  { name: 'night',   root: '.night-veil' },
  { name: 'upkeep',  root: 'body' },        // offline support, keep-awake, nightly reload
];

async function loadFeature({ name, root, view }) {
  try {
    const el = document.querySelector(root);
    if (!el) throw new Error(`root element "${root}" not found`);

    const mod = await import(`./features/${name}.js`);
    mod.init(el);
    if (view) registerView(view, mod);
  } catch (err) {
    console.error(`[portal] feature "${name}" failed to start:`, err);
  }
}

// Pause CSS animations while the page is hidden (screen off, app in background).
function watchVisibility() {
  const update = () => document.body.classList.toggle('is-paused', document.hidden);
  document.addEventListener('visibilitychange', update);
  update();
}

async function boot() {
  watchVisibility();
  // Ask the browser not to clear this app's data (photos, lists) when space runs low.
  navigator.storage?.persist?.().catch(() => {});
  await Promise.all(FEATURES.map(loadFeature));
  startRouter();
}

boot();
