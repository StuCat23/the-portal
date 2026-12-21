/* ==========================================================================
   sw.js: the service worker (offline support)
   --------------------------------------------------------------------------
   Registered by js/features/upkeep.js. It keeps a copy of the app so the
   tablet can still open it without Wi-Fi.

   - The app's own files: network first, so every load gets the latest
     version; the saved copy is used only when the network fails or takes
     longer than 4 seconds. Each good response refreshes the copy.
   - Google Fonts: the saved copy first (they never change), refreshed in
     the background.
   - Left alone: /api/ (the calendar keeps its own copy in localStorage),
     the weather (same), and anything that isn't a GET.
   - A page load that Cloudflare Access redirects to its login page is
     passed through, so a family member can sign in again.

   SHELL_FILES is saved when the worker installs. When you add a file to
   the app, add it here too (if you forget, it's still saved the first time
   it loads online). Changing anything in this file makes browsers install
   the new version; bump VERSION to start the saved copy afresh.

   Reads/writes: Cache Storage ("portal-shell-…", "portal-fonts-…").
   ========================================================================== */

const VERSION = 'v1';
const SHELL_CACHE = `portal-shell-${VERSION}`;
const FONT_CACHE = 'portal-fonts-v1';
const NETWORK_TIMEOUT_MS = 4000;
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

const SHELL_FILES = [
  './',
  'manifest.webmanifest',
  'css/theme.css',
  'css/views/calendar.css',
  'css/views/countdowns.css',
  'css/views/groceries.css',
  'css/views/photos.css',
  'css/views/settings.css',
  'css/views/slideshow.css',
  'css/views/timer.css',
  'css/views/today.css',
  'js/app.js',
  'js/config.js',
  'js/router.js',
  'js/lib/backup.js',
  'js/lib/calendar-data.js',
  'js/lib/dates.js',
  'js/lib/dom.js',
  'js/lib/groceries-data.js',
  'js/lib/ics.js',
  'js/lib/idle.js',
  'js/lib/photo-db.js',
  'js/lib/photo-resize.js',
  'js/lib/settings.js',
  'js/lib/store.js',
  'js/features/ambient.js',
  'js/features/calendar-week.js',
  'js/features/calendar.js',
  'js/features/clock.js',
  'js/features/countdowns-panel.js',
  'js/features/countdowns.js',
  'js/features/groceries-add.js',
  'js/features/groceries-card.js',
  'js/features/groceries.js',
  'js/features/night.js',
  'js/features/photos.js',
  'js/features/settings-backup.js',
  'js/features/settings-forms.js',
  'js/features/settings-panel.js',
  'js/features/settings.js',
  'js/features/slideshow.js',
  'js/features/timer-panel.js',
  'js/features/timer.js',
  'js/features/upkeep.js',
  'js/features/weather.js',
  'js/vendor/ical.js',
  'assets/icons/apple-touch-icon.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon.svg',
  'assets/textures/deckle-mask.svg',
  'assets/textures/stone.svg',
  'assets/textures/wax-mask.svg',
  'assets/textures/wax-rim.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // One missing file must not stop the rest from being saved.
    await Promise.all(SHELL_FILES.map((url) =>
      cache.add(new Request(url, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = [SHELL_CACHE, FONT_CACHE];
    for (const name of await caches.keys()) {
      if (name.startsWith('portal-') && !keep.includes(name)) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith(new URL('api/', self.registration.scope).pathname)) return;
    event.respondWith(networkFirst(request));
  } else if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(savedFirst(request, event));
  }
});

async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  const fromNetwork = fetch(request).then((res) => {
    if (res.status === 200 && res.type === 'basic' && !res.redirected) {
      cache.put(request, res.clone()).catch(() => {});
    }
    return res;
  });
  fromNetwork.catch(() => {});        // a late failure after we've answered from the cache is fine

  const saved = async () => (await cache.match(request, { ignoreSearch: true }))
    ?? (request.mode === 'navigate' ? cache.match('./') : undefined);

  try {
    const res = await Promise.race([fromNetwork, timeout(NETWORK_TIMEOUT_MS)]);
    // Pass through good responses, and the Access login redirect for page loads.
    if (res.ok || (request.mode === 'navigate' && res.type === 'opaqueredirect')) return res;
    return (await saved()) ?? res;
  } catch {
    return (await saved()) ?? fromNetwork;   // nothing saved: keep waiting for the network
  }
}

async function savedFirst(request, event) {
  const cache = await caches.open(FONT_CACHE);
  const hit = await cache.match(request);
  const update = fetch(request).then((res) => {
    if (res.ok || res.type === 'opaque') cache.put(request, res.clone()).catch(() => {});
    return res;
  });
  if (hit) {
    event.waitUntil(update.catch(() => {}));
    return hit;
  }
  return update;
}

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}
