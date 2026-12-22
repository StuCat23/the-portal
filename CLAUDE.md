# The Portal: a kitchen-wall family dashboard

A full-screen web app for a wall-mounted ~10–11" tablet (iPad or Android) in landscape,
in the spirit of a Skylight calendar. Adults only, no logins, touch-first.

## Goals

1. **Today at a glance (home screen)**: a gold top bar (home title, navigation seals, kitchen timer, date and time), today's events, current weather and forecast, and countdowns ("12 days until Grandma visits").
2. **Calendar**: a view-only family calendar read from one or more iCloud public calendar (.ics) feeds.
3. **To-do list**: added to, checked off and cleared by touch on the wall screen. (It replaced a grocery list; old grocery data moves across on first load.)
4. **Photo slideshow**: photos uploaded into the app on the tablet and stored on the tablet.
5. **Runs all day, every day**: stays responsive and stable for days without a reload, uses little battery and CPU, and degrades gracefully when the Wi-Fi drops.

### Non-goals (for now)
- No user accounts, logins or per-person profiles.
- No editing of calendar events (the calendar is read-only).
- No syncing between devices. Data lives on this one tablet.
- No frameworks, no npm dependencies, no bundler or build step.

## Tech constraints

- **Plain HTML, CSS and JavaScript.** Native ES modules (`<script type="module">`), with no transpiling. Every file should be readable and tweakable by hand.
- **Storage on the tablet:**
  - `localStorage` holds small JSON data (to-dos, countdowns, settings, the last calendar fetch).
  - `IndexedDB` holds photos as Blobs.
  - On first run, call `navigator.storage.persist()` so the browser is less likely to evict data.
- **Hosting:** Cloudflare Pages, serving the static files as-is.
- **Calendar proxy:** iCloud .ics feeds don't send CORS headers, so the browser can't fetch them directly. A tiny Cloudflare Pages Function at `functions/api/calendar.js` fetches the feed server-side and returns it.
  - Feed URLs live in a Cloudflare **environment variable** (`ICS_URLS`, comma-separated), not in client code or localStorage.
  - `GET /api/calendar` fetches **every** URL in that list in parallel and returns one JSON response: `{ fetchedAt, calendars: [{ index, ok, ics } | { index, ok: false, error }] }`, in `ICS_URLS` order. The client can't pass a URL, so the function is never an open proxy. Errors never echo a URL.
  - Rewrite `webcal://` to `https://`. Cache each feed for 10 minutes at the edge. `503 { error: "not-configured" }` means `ICS_URLS` is unset.
  - The client parses the ICS (`js/lib/ics.js`) and colors events per calendar from `CALENDAR.feeds` in `config.js`. Local secrets go in `.dev.vars` (gitignored); `.dev.vars.example` is the committed template.
- **Weather:** [Open-Meteo](https://open-meteo.com/). It needs no API key and allows CORS, so the browser calls it directly.
- **Local dev:** ES modules don't work from `file://`, so serve the folder.
  - `python3 dev-server.py` serves the static site on port 8000 with caching off, so the tablet always gets fresh files. It prints the LAN address for the tablet.
  - `npx wrangler pages dev . --compatibility-date=2026-12-01` runs the static site and the Pages Function together on port 8788. It reads `.dev.vars`, and `--ip 0.0.0.0` makes it reachable from the tablet. For tests without real links, `--binding "ICS_URLS=http://127.0.0.1:8001/test.ics"` with a local test server works.
  - Nothing is installed into the repo. There is no `package.json`.

## Target device

- Design for a landscape viewport of **1180 × 820 CSS px** (iPad 10th gen / Air). Also check 1280 × 800 (typical 11" Android).
- Runs as a home-screen web app: `manifest.webmanifest` with `display: fullscreen` and `orientation: landscape`, plus the Apple meta tags and `apple-touch-icon`. Use `viewport-fit=cover` and respect `env(safe-area-inset-*)`.
- The screen is read from across the kitchen. Text is large, contrast is high, and glanceable information comes first.
- **Touch-first:**
  - Every tap target is at least `--tap-min` (64px). Nothing depends on hover.
  - Use `touch-action: manipulation`.
  - Disable text selection and the iOS long-press callout everywhere except inputs.
- **Keep the screen awake** with the Screen Wake Lock API where it's supported, and re-request the lock on `visibilitychange`. Document the device-level fallback: iPad Auto-Lock set to "Never" or Guided Access; on Android, a kiosk browser or "stay awake" setting.
- Home-screen web app data on iOS is separate from Safari's, and **removing the icon deletes the data**. Settings → Backup exports and imports everything (photos included) as one JSON file.

## Folder structure

```
the-portal/
├── CLAUDE.md                 ← this file
├── README.md                 setup, local dev, deploy and tablet-install steps (for humans)
├── index.html                app shell: gold top bar (title, seal nav, timer, date, time) + one view per route; inline SVG icon sprite
├── styleguide.html           (planned) dev-only page showing every component and token
├── manifest.webmanifest      home-screen / fullscreen config (linked with crossorigin="use-credentials" so it loads behind Cloudflare Access)
├── sw.js                     service worker: network-first app files with a saved copy for offline; fonts saved-first; never /api/. SHELL_FILES lists every app file
├── docs/
│   ├── deploy.md             Cloudflare Pages deploy, ICS_URLS secret, Cloudflare Access, custom domain
│   └── tablet-setup.md       iPad (Home Screen, Auto-Lock, Guided Access), Android (Fully Kiosk Browser), mounting, charging
├── dev-server.py             local no-cache dev server (prints the tablet URL)
├── .dev.vars.example         template for local secrets (ICS_URLS); copy to .dev.vars, which is gitignored
├── _headers                  Cloudflare Pages response headers: no-cache for sw.js and the manifest, basic security headers (not applied to Functions)
├── css/
│   ├── theme.css             THE design system: tokens, base, ambient layers, app frame and shared
│   │                         components, in numbered sections. The ONLY place raw colors or sizes live.
│   │                         (The one allowed exception to the ~250-line rule; split by section if it gets unwieldy.)
│   └── views/                one file per view
│       ├── today.css
│       ├── countdowns.css    the full-screen countdown editor
│       ├── calendar.css      the This Week view
│       ├── photos.css        the Photos screen (header plates, thumbnail grid, two-tap delete)
│       ├── slideshow.css     the idle slideshow overlay (crossfade layers, Ken Burns keyframes, corner clock)
│       ├── timer.css         the kitchen timer: top-bar button, setting panel, "Time's up" alert
│       ├── todos.css         the To Do screen (list + add card, ink strike, typing mode)
│       └── settings.css      the Settings screen (tabs, sections, sticky Save footer)
├── js/
│   ├── app.js                entry point: FEATURES list → loads each module (isolated), starts the router
│   ├── config.js             hand-edited DEFAULTS (the Settings screen overrides some; features never import it directly): LOCATION, WEATHER, CALENDAR (feed labels/colors, refresh, daysAhead), PHOTOS (idle minutes, slide/fade seconds, resize), HOME (title), TIMER (presets, alarmSeconds), COUNTDOWNS (withinDays, max, yearly holiday rules), NIGHT (enabled, hours, dim, wake minutes, slideshow, Fully backlight), AMBIENT (enabled), UPKEEP (reloadAt)
│   ├── router.js             hash routing (#today, #calendar, #todos, #photos; Settings is a dialog, not a route). A view's data-nav picks which seal lights up
│   ├── lib/                  shared helpers with no UI of their own
│   │   ├── dom.js            el() element builder, icon() sprite helper
│   │   ├── store.js          localStorage wrapper: namespaced, versioned JSON; remove(), listKeys()
│   │   ├── settings.js       config.js merged with portal:settings:v1 (only EDITABLE keys, same types); exports HOME, LOCATION… for features; saveSettings() stores only differences
│   │   ├── backup.js         createBackup() / readBackup() / restoreBackup(): every portal:* key (not *-cache:*) + photos as data URLs
│   │   ├── photo-db.js       IndexedDB wrapper: listIds(), listThumbs(), getPhoto(), addPhoto(), deletePhoto(); fires portal:photos-updated
│   │   ├── photo-resize.js   File → screen-sized JPEG + thumbnail via <img> (EXIF rotation) and canvas, one at a time
│   │   ├── ics.js            wraps vendor/ical.js: VTIMEZONEs, RRULE/EXDATE/RECURRENCE-ID expansion, all-day → plain events in a date range
│   │   ├── calendar-data.js  fetches /api/calendar, caches, refreshes; getEventsForDay(), getCalendars(), getStatus(); fires portal:calendar-updated
│   │   ├── holidays.js       upcomingHolidays(rules): each COUNTDOWNS.holidays rule ('MM-DD', nth weekday, Easter ± days) on its next date
│   │   ├── dates.js          Intl-based formatting (time, long date, weekday) + local YYYY-MM-DD helpers + "HH:MM" clock times (msUntilClockTime)
│   │   └── idle.js           onIdle(ms, cb): fires after ms with no touch/key; cb returning false means "ask again later"
│   ├── vendor/               third-party code, unmodified: ical.js (+ ical.js.LICENSE)
│   └── features/             one file per feature; each owns its own DOM and data
│       ├── ambient.js        spawns dust motes, toggles flicker
│       ├── clock.js          top bar: title (HOME.title) + date + time
│       ├── timer.js          kitchen timer seal in the top bar; state, ticking, "Time's up" alert + Web Audio chime; isTimerActive()
│       ├── timer-panel.js    its setting panel (presets, ±min, Start / Pause / Stop), built by timer.js
│       ├── weather.js        "The Skies" card, from Open-Meteo: current temp/conditions, today's high/low, 3-day forecast; cached for offline
│       ├── countdowns.js     countdown data + Today "Days Until" card (own countdowns + config holidays, within COUNTDOWNS.withinDays (30), at most COUNTDOWNS.max (3); past ones hidden)
│       ├── countdowns-panel.js  full-screen add/edit/delete editor (a <dialog>), opened from the card
│       ├── today.js          composes the home screen ("today at a glance")
│       ├── calendar.js       Today's events card (rows fit to the available height; tap → #calendar)
│       ├── calendar-week.js  "This Week": 7 rolling day columns, all-day bars + timed chips
│       ├── todos.js          To Do screen: two columns of tasks, tap to tick off, Clear done (+ Undo)
│       ├── todos-add.js      its "Add a task" card: field, quick-add chips (built by todos.js)
│       ├── todos-card.js     Today card: count seal + the tasks to do (tap → #todos)
│       ├── photos.js         Photos screen: Add photos (multi-select), thumbnail grid, two-tap delete, Start slideshow
│       ├── slideshow.js      idle slideshow: two reused <img> layers, crossfade + Ken Burns, corner clock; tap → #today; not at night
│       ├── night.js          night mode: html.is-night between NIGHT.from/to, tap to brighten, Fully backlight; isNight(), portal:night-changed
│       ├── upkeep.js         registers sw.js, Screen Wake Lock, nightly reload (waits while busy; only if the site answers)
│       ├── settings.js       hold the title (800ms) → loads settings-panel.js on demand
│       ├── settings-panel.js the Settings dialog: section tabs, Save & restart, Reset to defaults (two taps)
│       ├── settings-forms.js its sections (General, Weather + Open-Meteo place search, Calendars, Photos, Night) + choiceGroup()
│       └── settings-backup.js its Backup section: save (share sheet on touch, else download), restore (two taps), storage use
├── functions/
│   └── api/
│       └── calendar.js       Pages Function: GET /api/calendar → JSON with every feed's ICS text
└── assets/
    ├── icons/                app icon (icon.svg) + PNGs rendered from it (apple-touch-icon, 192, 512)
    └── textures/             static textures: stone.svg (wall tile), deckle-mask.svg (card edge), wax-mask.svg + wax-rim.svg (seal edge)
```

## Coding conventions

### General
- **One file per feature.** Keep modules small and clearly commented; if a file passes about 250 lines, split it.
- **Every file starts with a header comment** stating what it does, what data it reads or writes (storage keys), and what it depends on.
- Comments explain *why*, not *what*. Write for an owner who has some coding experience and will tweak things by hand.
- Prefer clear, boring code over clever code. Don't add a helper or abstraction until it's needed twice.
- Don't add libraries without the owner's OK. The one approved so far is **ical.js 2.2.1** (Mozilla, MPL-2.0) for .ics parsing. It's vendored unmodified as `js/vendor/ical.js` with its license beside it, and only `js/lib/ics.js` imports it. Vendored files are never edited; to update one, replace the file and note the version.

### JavaScript
- Use ES modules with named exports. Avoid default exports and globals; `app.js` is the only entry point.
- Feature module contract:
  ```js
  // Called once at startup with the feature's root element.
  export function init(root) {}
  // Optional: called by the router when the view is shown or hidden,
  // so a hidden view can pause timers and animations.
  export function onShow() {}
  export function onHide() {}
  ```
- Features talk to each other through small exported functions (for example, `calendar.getEventsForDay(date)`) or `CustomEvent`s on `document` (for example, `portal:calendar-updated`). They never reach into another feature's DOM.
- Naming: files are `kebab-case.js`, variables and functions are `camelCase`, constants are `UPPER_SNAKE`.
- Build DOM with `el()` and `textContent`. **Never put user-entered text in `innerHTML`.**
- Use `async`/`await` with `try`/`catch` around every network call. **A failing feature must never break the others.** Show a friendly parchment notice and fall back to the last cached data.
- Use local time everywhere, and do all formatting through `Intl.DateTimeFormat` in `dates.js`.
- Values specific to this home live in `js/config.js` as defaults. Features import them from `lib/settings.js`, never from `config.js`, so Settings-screen changes apply. A new user-facing setting needs its key in `EDITABLE` (lib/settings.js) and a control in settings-forms.js. Don't hard-code such values in features.
- Settings changes apply by restarting the app (`location.reload()` after saving), so features read settings once at startup.

### Storage
- localStorage keys are namespaced and versioned as `portal:<feature>:v<N>`, for example `portal:todos:v1`.
- All access goes through `store.js` (`load(key, fallback)` and `save(key, value)`). Never call `localStorage` directly from features.
- Document each key's data shape in its feature's header comment.
- Resize photos on upload (canvas, longest edge ≤ 1920px, JPEG about 0.85) before saving them to IndexedDB.

### CSS
- **No raw colors, font names or magic spacing outside `theme.css`.** Everything uses `var(--…)`.
- Class names follow BEM-lite: `.card`, `.card__title`, `.card--wide`. State uses `.is-active` and `.is-done` classes or `[data-state]`.
- Each view's styles live in `css/views/<view>.css`, scoped under that view's section id (for example, `#view-todos …`).
- Lay out with Grid and Flexbox. Don't use inline `style=""` except to set a custom property from JS.

### Performance (the screen never sleeps)
- **Only animate `transform` and `opacity`.**
  - No `backdrop-filter`.
  - No animated `box-shadow`, `filter` or SVG filters.
  - No `requestAnimationFrame` loops for decoration.
- Ambient effects are pure CSS keyframes on about a dozen small elements. They are disabled by `prefers-reduced-motion`, by the Settings toggle (`AMBIENT.enabled`), at night and during the slideshow.
- Pause timers and animations in hidden views and when `document.hidden` is true.
- **Timers:**
  - The clock ticks once per minute, aligned to the minute boundary.
  - Calendar feeds refresh every 15 minutes.
  - Weather refreshes every 30 minutes.
- Revoke object URLs, and decode at most two slideshow images at a time. The Photos grid frees every thumbnail URL when it's hidden. The slideshow hides `.app` and the ambient layers (`visibility: hidden`) while it covers the screen.
- Reload the page once a night (`UPKEEP.reloadAt`, 03:00) to clear any slow memory growth (`upkeep.js`). Never reload while a timer is set, a dialog is open or someone is typing, and only after a HEAD request to the page answers 200 (not offline, not a Cloudflare Access redirect).
- **Offline:** `sw.js` serves app files network-first (4s timeout, then the saved copy). When adding an app file, add it to `SHELL_FILES`. Data features keep their own caches (localStorage), so the worker never touches `/api/` or Open-Meteo.
- **Cloudflare Access:** same-origin fetches use `redirect: 'manual'`; an `opaqueredirect` (or 401/403) means the sign-in expired. Show "Sign-in expired", not "Offline", and let a tap reload into the sign-in page.

### Accessibility and touch
- Text contrast is at least 4.5:1, or 3:1 for large display text such as the clock and headings.
- Icon-only buttons get an `aria-label`.
- Every tap gives visible feedback within 100ms (a pressed state).
- Destructive actions (clear list, delete photo) ask for confirmation, or offer "Undo" in a toast.

### Theme rules
- The look is original: an **enchanted castle at night**. Use **no Harry Potter names, places, houses, crests, logos, spells, or trademarked or "inspired" fonts.** Generic fantasy vocabulary is fine (candle, scroll, quill, keep, tower, seal).
- Fonts are **Cinzel** for headings and **Cormorant Garamond** for body text, both from Google Fonts and both OFL-licensed.
- UI icons are simple, hand-made SVG `<symbol>`s in the sprite at the top of `index.html` (24×24, stroked with `currentColor`), used as `<svg><use href="#i-name"/></svg>`. No icon fonts.

### Workflow
- **Git only after the owner's review.** Never commit, push or otherwise change the repository until the owner has reviewed the changes and approved the commit plan. Read-only commands (`git status`, `git diff`, `git log`) are fine at any time.
- Work one phase at a time, and summarize which files changed at the end of each task.
- **At the end of every phase, give a commit breakdown:**
  - Group the changed files by how they relate, and order the groups so each commit builds on the ones before it.
  - Give each group a short conventional-commit message (`feat:`, `style:`, `docs:`, `chore:`, `fix:`).
  - Show it as a table (files → message). Merge commits where it's reasonable (for example, helpers and styles that only exist for one feature go in with that feature).
  - Mention any files that should be ignored instead of committed.
  - Then **stop and wait for the owner to review**. Once they approve, make the commits exactly as planned (ending each message with the `Co-Authored-By` trailer), push to `origin main`, and report the commit hashes and the push result.
  - If they ask for changes to the plan, update it and wait for approval again.
- **Don't start the next phase until the owner says so.**
- Check new UI at 1180 × 820 and 1280 × 800 before calling it done (headless Chrome screenshots work well for this).

## Design system

All tokens live in section 1 of `css/theme.css`. The copy below is for reference; **if they differ, `theme.css` wins**, so update this copy when you change a token.

```css
:root {
  /* Night stone (backgrounds) */
  --night-950: #070b16;
  --night-900: #0b1020;
  --night-800: #121a33;
  --night-700: #1b2547;
  --night-600: #2a3558;

  /* Parchment (cards) */
  --parchment-50:  #faf3e1;
  --parchment-100: #f4e9d0;
  --parchment-200: #eadbb8;
  --parchment-300: #dcc697;
  --parchment-400: #b8975e;

  /* Ink (text on parchment) */
  --ink-900: #2b1d12;
  --ink-700: #4a3520;
  --ink-500: #6e5538;

  /* Moonlit text (text on night) */
  --moon-100: #efe3c6;
  --moon-300: #b9ad90;

  /* Antique gold */
  --gold-200: #f6e2a8;
  --gold-300: #f0d48a;
  --gold-400: #d9b25f;
  --gold-500: #c2953e;
  --gold-600: #9c742a;
  --gold-700: #6f5119;

  /* Secondary colors */
  --burgundy-400: #9a2b3a;
  --burgundy-500: #7a1f2b;
  --burgundy-700: #42101a;
  --forest-400: #3d7350;
  --forest-500: #2f5a3e;
  --forest-700: #17301f;

  /* Candlelight */
  --candle-core: #ffcf7a;
  --candle-glow: rgb(255 190 110 / 0.35);
  --candle-haze: rgb(255 170 80 / 0.12);
  --gold-wash:   rgb(194 149 62 / 0.18);   /* selected rows on parchment */
  --engrave-light: rgb(255 240 200 / 0.5); /* highlight under engraved brass text */
  --mote-color:  rgb(255 236 200 / 0.9);

  /* Calendar colors (one per calendar; chosen in js/config.js → CALENDAR.feeds).
     All dark enough to carry parchment-colored text on the all-day bars. */
  --cal-burgundy: var(--burgundy-500);
  --cal-forest:   var(--forest-500);
  --cal-gold:     #84601f;
  --cal-sapphire: #2f4f86;
  --cal-plum:     #5e3566;
  --cal-copper:   #94522a;

  /* Semantic aliases: features should prefer these */
  --color-bg: var(--night-900);
  --color-surface: var(--parchment-100);
  --color-text: var(--ink-900);
  --color-text-muted: var(--ink-500);
  --color-text-on-dark: var(--moon-100);
  --color-accent: var(--gold-500);
  --color-danger: var(--burgundy-500);
  --color-success: var(--forest-500);
  --color-focus: var(--gold-300);

  /* Fonts (loaded from Google Fonts in index.html) */
  --font-display: "Cinzel", "Trajan Pro", Georgia, serif;
  --font-body: "Cormorant Garamond", Garamond, Georgia, serif;

  /* Type scale. Cormorant runs small, so body text stays >= 24px */
  --fs-xs:    0.875rem;  /* 14px: tiny tags only */
  --fs-sm:    1.125rem;  /* 18px: meta, captions */
  --fs-body:  1.5rem;    /* 24px: list items, event titles */
  --fs-lg:    1.875rem;  /* 30px: card titles */
  --fs-xl:    2.5rem;    /* 40px: view headings, weather temp */
  --fs-2xl:   3.5rem;    /* 56px */
  --fs-clock: 3.25rem;   /* 52px: the time in the top bar */
  --lh-tight: 1.1;
  --lh-body:  1.35;
  --tracking-display: 0.06em;

  /* Spacing (4px base) */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --space-7: 48px;
  --space-8: 64px;
  --gutter: var(--space-5);

  /* Sizes */
  --tap-min: 64px;
  --seal-size: 72px;

  /* Radii */
  --radius-sm: 6px;
  --radius-md: 12px;
  --radius-lg: 20px;
  --radius-seal: 48% 52% 50% 50% / 52% 48% 52% 48%;

  /* Borders & shadows */
  --border-gold: 2px solid var(--gold-500);
  --border-gold-thin: 1px solid rgb(194 149 62 / 0.45);
  --shadow-card: 0 10px 28px rgb(0 0 0 / 0.55), 0 2px 6px rgb(0 0 0 / 0.4);
  --shadow-burn: inset 0 0 40px rgb(110 70 25 / 0.35), inset 0 0 8px rgb(80 45 15 / 0.4);
  --shadow-seal: inset 0 -4px 8px rgb(0 0 0 / 0.45), inset 0 3px 6px rgb(255 255 255 / 0.15), 0 4px 10px rgb(0 0 0 / 0.5);
  --drop-seal: drop-shadow(0 3px 4px rgb(0 0 0 / 0.5));   /* filter: follows the seal's rough edge */
  --drop-seal-lit: drop-shadow(0 0 1px var(--gold-300)) drop-shadow(0 0 1px var(--gold-400)) drop-shadow(0 0 7px var(--candle-glow));
  --shadow-brass: inset 0 1px 0 var(--gold-200), inset 0 -2px 0 var(--gold-700), 0 3px 8px rgb(0 0 0 / 0.5);
  --glow-candle: 0 0 24px var(--candle-glow);
  --shadow-chip: 0 1px 2px rgb(110 70 25 / 0.18);      /* small chips on parchment */
  --shadow-bar:  inset 0 -2px 0 rgb(0 0 0 / 0.2);      /* solid colored bars */
  --shadow-photo: 0 1px 2px rgb(110 70 25 / 0.18), 0 4px 10px rgb(110 70 25 / 0.25);  /* photos mounted on parchment */

  /* Motion */
  --dur-press: 100ms;
  --dur-fast: 180ms;
  --dur-med: 320ms;
  --dur-slide: 1200ms;
  --dur-dim: 3s;           /* night veil fading in or out */
  --dur-hold: 800ms;       /* holding the title to open Settings (HOLD_MS in settings.js) */
  --ease-out: cubic-bezier(0.2, 0.7, 0.2, 1);

  /* Layers */
  --z-ambient: 0;
  --z-content: 10;
  --z-motes: 15;      /* dust drifts over the cards, but never blocks taps */
  --z-dialog: 50;
  --z-screensaver: 90;
  --z-night-veil: 95;  /* above the slideshow, below the timer alert (top layer) */
  --z-toast: 100;
}
```

### Surfaces and components

- **Background (night stone):** `--night-900` under a faint stone-block tile (`assets/textures/stone.svg`), with a radial vignette to `--night-950` at the edges and two fixed, warm `--candle-haze` glows, as if candles are just off-screen.
- **Parchment card (`.card`):**
  - **Fill:** layered radial gradients from `--parchment-50` at the center to `--parchment-300` near the edges.
  - **Aged edges:** `--shadow-burn` gives the darkened, burnt look.
  - **Deckled edge:** the parchment is painted on `.card::before`, which is masked by the 9-slice `assets/textures/deckle-mask.svg` (`-webkit-mask-box-image` / `mask-border`, 24px slice). A mask clips shadows, so the drop shadow is a static blurred `::after` behind it. Card content sits on top, unmasked.
  - **Fallback:** if the mask doesn't look good on the device, use burnt edges plus `--radius-sm`.
  - **Static only:** never animate the mask or use live SVG filters.
  - **Text and accents:** `--ink-900` text, `--font-body`. Card titles use `--font-display` in `--ink-700` with a thin gold rule underneath.
  - **Modifiers:** named per card for grid placement (`.card--events`, `.card--weather`…). Add `.card--quiet` (lower contrast) when it's needed.
  - **`.tag`:** a small burgundy label pinned over the card's top edge (for example, "Sample" or "Offline"). `.tag--quiet` (gold on night stone) is for normal status, such as the calendar's last update. The Skies (weather) card shows a tag only when offline.
  - **`.ruled-list`:** rows of at least 52px separated by dashed ink rules, used for events, countdowns and to-dos.
  - **`.card__more`:** a right-aligned Cinzel "This week ›" line at the bottom of a tappable card.
- **Calendar colors:** `--cal-burgundy|forest|gold|sapphire|plum|copper`, picked per feed in `config.js`. JS sets `--event-color` on an event, and `.cal-dot` (a small wax drop), chip edges and all-day bars read it. All are dark enough to carry parchment-colored text.
- **Wax-seal button (`.seal`):**
  - **Shape:** `--seal-size` across, with an uneven poured-wax edge. `::before` paints the wax, cut out by `assets/textures/wax-mask.svg`, with `wax-rim.svg` (translucent lumps and creases) on top. `::after` is the pressed inner ring.
  - **Color:** a radial gradient of `--wax-light|mid|dark` (burgundy by default; `.seal--forest` for "add" or "done"), with a gold SVG icon in the center.
  - **Shadow and lit state:** a mask clips box-shadows, so these are static `filter`s that follow the edge: `--drop-seal`, and `--drop-seal-lit` (gold outline and glow) for the active view, a set timer or an armed delete. Never animate them.
  - **States:** pressed is `scale(0.94)`. Used for primary round actions (nav, timer, add, close, delete photo).
- **Brass plate button (`.plate`):** a rectangle at least `--tap-min` tall. Fill it with a `--gold-300` → `--gold-600` linear gradient and give it `--shadow-brass`. Label it in Cinzel in `--gold-700`, with a 1px light `text-shadow` so it looks engraved. Used for text actions (Clear checked, Save, Cancel) and setting toggles.
  - `.plate--danger` is burgundy with parchment text, for destructive actions. Use a two-tap confirm: the first tap adds `.is-armed` (a gold ring) and changes the label to "Tap again to delete", and the confirm expires after 3s.
- **Seal nav (`.nav`):** icon-only wax seals in the top bar (Today, Photos), 64px each with an `aria-label`. The active view's seal is lit. There is no bottom bar.
- **Gold-framed top bar (`.masthead`):** one full-width night-blue plaque (`.gold-frame`) with a double gold rule (border plus inset shadow ring) and filigree corners (`#i-corner`, mirrored per corner), about 100px tall. Left: the home title (`HOME.title`, gilded Cinzel `--fs-xl`), then the Today, Photos and timer seals. Right: the italic date, a short gold rule, then the gilded time (`--fs-clock`, tabular numerals, smaller AM/PM). While a timer is set, the date shortens ("Thu, Dec 17") to make room for the countdown. It is visible on every view.
- **Kitchen timer:** `.timer-button` in the bar, a stopwatch seal (`[data-state]` idle | running | paused | done; when set, the seal is lit and the countdown shows beside it at `--fs-lg`). It opens a compact `.panel` (`.timer-panel`). When it ends, `.timer-alert` (a full-screen `<dialog>`, above the slideshow) shows "Time's up" while a Web Audio chime repeats for `TIMER.alarmSeconds`; any tap stops it. The slideshow won't start while a timer is set.
- **Inputs (`.field` > `.field__label` + `.field__input`):** a parchment fill with a gold underline (like ink on a ledger line), at least `--tap-min` tall, in `--fs-body` text (24px, which also stops iOS zooming on focus). Focus gets a `--color-focus` ring. Use native `type="date"` for dates. `.form-message` (`.is-error` burgundy, `.is-ok` forest) gives one line of feedback.
- **Full-screen panel (`<dialog class="panel">` > `.card.panel__sheet`):** an editor opened with `showModal()`. It sits above everything, and Escape closes it. A header holds the icon, a Cinzel title and a close seal (`i-close`). Build it once in JS and reuse it.
- **Chip (`.chip`):** a parchment pill button, `--tap-min` tall; `.is-selected` gets a gold ring and wash. Used for quick-add tasks, timer presets and place search results.
- **Count seal (`.count-seal`):** a small burgundy wax drop holding a number, beside a card title (tasks to do).
- **Text button (`.text-button`):** an underlined Cinzel action ("Edit") that's still `--tap-min` tall.
- **Typing mode (`body.is-typing`):** while a list-style field has focus on a touch screen, the top bar folds away so the field and its controls stay above the on-screen keyboard. The viewport meta has `interactive-widget=resizes-content` so Android resizes the page for the keyboard; iOS doesn't, which is why the field sits at the top.
- **Small gold frame (`.gold-frame--small`):** the masthead plaque scaled down, for the slideshow's corner clock.
- **Slideshow (`#slideshow`):** a fixed overlay at `--z-screensaver`, outside `.app`. Two `.slide` layers: `.is-top` fades in over `--slide-fade` while the old one stays visible underneath; `.is-moving` runs the `ken-burns` keyframes (scale + drift only). Photos much taller than the screen get `.is-contained` (whole photo on `--night-950`). A tap fades it out (`--dur-med`) and goes to `#today`; the overlay stays in place during the fade so the tap can't click through.
- **Night mode (`html.is-night`, theme.css 5i):** set by `night.js` on `<html>` (so the section-1 aliases recompute). It redefines the night, parchment, ink, moon, gold and candle tokens to a darker palette (text still ≥ 4.5:1) and stops the ambient effects. `.night-veil` (fixed, `--z-night-veil`, `pointer-events: none`) fades to `--night-dim` opacity over `--dur-dim`; `html.is-night-awake` (a tap) lifts it for `NIGHT.wakeMinutes`. By day the veil is `visibility: hidden`, so it costs nothing.
- **Toast (planned):** a slim brass plate that slides up from the bottom.
- **Gold flourishes:** use thin rules, the `#i-corner` filigree (masthead, and featured cards if wanted), and `--gold-400` headings on the dark background.

### Ambient effects (light enough to run all day)
- **Dust motes:**
  - About 12 tiny (2–5px) warm-white dots made with `radial-gradient`.
  - Each drifts slowly upward and sideways with `transform` keyframes over 25–45s, with randomized negative delays so they never sync.
  - Opacity stays at 0.15–0.5.
  - `ambient.js` creates them once.
- **Candle flicker:** one or two fixed glow layers animate `opacity` only. Use an irregular keyframe pattern of about 5–7s with small amplitude (0.85 ↔ 1.0), so it reads as warmth rather than strobing.
- **Off switches:** `prefers-reduced-motion`, the Settings toggle (`AMBIENT.enabled` → `body.is-ambient-off`), the slideshow and night mode (`html.is-night`) all switch every ambient effect off.

### Layout (1180 × 820 landscape)
- Two rows: the gold-framed top bar (every view; it holds the seal nav) and the active view.
- **Today** (`css/views/today.css`): a 3-column grid (`1.45fr 1fr 1fr`, always `minmax(0, …)`) with 2 rows. The first row is `auto` (the height The Skies needs) and the second gets the rest:
  - **Left:** Events (tall; the whole card opens This Week, and "This week ›" sits at the bottom).
  - **Top right:** The Skies (weather, titled like the other cards) beside Days Until (the countdowns plus yearly holidays from config.js, only within 30 days: up to 3 one-line rows, number then title; the whole card is a button that opens the editor).
  - **Bottom right:** To Do, a wide card across both columns (a count seal by the title, the tasks to do in two columns, "+ N more"; it re-counts what fits when its size changes; the whole card opens #todos).
- **Other views** fill the middle row with parchment cards.
- **Photos** (`#photos`): one card. Header: title + "N photos · size", a status line, "Start slideshow" and "+ Add photos" plates. Body: a scrolling grid of 4:3 thumbnails (`minmax(200px, 1fr)`), each with a 64px delete seal in its corner.
- **To Do** (`#todos`) has no seal: tap the To Do card on Today to open it, and the Today seal (lit via `data-nav="today"`) to go back. It's the list card (`1.55fr`: two newspaper columns of tasks, to do first then done, 64px rows) beside the "Add a task" card (`1fr`: field + add seal, quick-add chips).
- **This Week** (`#calendar`) has no seal: tap the Events card to open it, and use the "‹ Today" plate or the Today seal (lit via `data-nav="today"`) to go back. It's one card: a header (title, range, legend, back plate) over 7 rolling day columns.
- **Settings** (`.settings-panel`, a full-screen panel): hold the title in the top bar for `--dur-hold` (it shrinks while held; a quick tap does nothing). Left: section tabs (General, Weather, Calendars, Photos, Night, Backup). Right: the section, with a sticky footer (Reset to defaults · message · Save & restart); Backup has its own buttons.

## Data (localStorage keys, to be finalized per feature)

| Key | Shape (sketch) |
|---|---|
| `portal:settings:v1` | Only what differs from `config.js`, every part optional: `{ home: {title}, location: {city, latitude, longitude}, weather: {temperatureUnit}, calendar: {feeds: [{label, color}]}, photos: {idleMinutes, slideSeconds}, night: {enabled, from, to, dim, slideshow}, ambient: {enabled} }`. `idleMinutes: 0` = no automatic slideshow. |
| `portal:backup:v1` | `{ lastExportAt: ms }`: when a backup was last saved. |
| `portal:todos:v1` | `[{ id, text, done, addedAt: ms, doneAt: ms\|null }]`. |
| `portal:todo-history:v1` | `{ "<lowercase text>": { text, count, lastAdded: ms } }`. Every add, for quick-add chips. Capped at 80 tasks; the least recently added are forgotten. |
| `portal:groceries:v1`, `portal:grocery-history:v1` | Retired. `lib/todos-data.js` moves them into the to-do keys (dropping `category`) and deletes them, on first load and after restoring an older backup. |
| `portal:timer:v1` | `{ status: "idle"\|"running"\|"paused"\|"done", lastMs, durationMs, endsAt: ms\|null, remainingMs: ms\|null }`. Saved as the end time, so a running timer survives a reload. |
| `portal:countdowns:v1` | `[{ id, title, date: "YYYY-MM-DD", emoji }]`. `emoji` is `""` for none. Past dates are hidden from Today but kept, so they can be re-dated or deleted. |
| `portal:calendar-cache:v1` | `{ fetchedAt, calendars: [{ index, sourceName }], events: [{ key, calendar, title, location, allDay, start: ms, end: ms }] }`. Parsed events from yesterday to `daysAhead` (14) days out, not raw ICS (which can be megabytes). |
| `portal:weather-cache:v1` | `{ fetchedAt, latitude, longitude, data: <Open-Meteo response> }`. It's only used if it matches `config.js` and covers today. |

IndexedDB database `portal-photos` (v1), store `photos` (keyPath `id`): `{ id, blob, thumb, width, height, addedAt: ms }`. `blob` is a JPEG with longest edge ≤ `PHOTOS.maxEdge` (1920); `thumb` is a 480px JPEG for the grid. Ids start with the time added (base 36), so they sort in upload order. `app.js` calls `navigator.storage.persist()` at startup.

**Backup file** (`lib/backup.js`, version 1): `{ format: "the-portal-backup", version: 1, exportedAt, data: { "<key without portal:>": value }, photos: [{ id, width, height, addedAt, blob: "data:image/jpeg;base64,…", thumb }] }`. Restore validates first, then clears every `portal:*` key and the photo store before writing.
