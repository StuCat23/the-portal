# The Portal

A family dashboard for a wall-mounted tablet in the kitchen, in the spirit of a
Skylight calendar, dressed as an **enchanted castle at night**. Midnight stone
walls, aged parchment cards with torn edges, antique gold, wax-seal buttons and
a little drifting candle-lit dust.

It's a plain HTML, CSS and JavaScript web app: no framework, no build step and no
logins. Everything is meant to be read and tweaked by hand.

**Status:** Complete: the app shell, weather and countdowns, calendar, a to-do list, photos, a Settings screen with backup and restore, and everything for running on the wall. It installs to the home screen, opens offline, dims at night and reloads itself nightly.

---

## Features

| Feature | Status |
|---|---|
| **App shell**: a slim gold-framed top bar (your home's title, wax-seal buttons for Today, Photos and a kitchen timer, the date and time), night-stone background, candle glow, dust motes | ✅ Built |
| **Today at a glance**: Events, The Skies (weather), Days Until (countdowns) and To Do cards | ✅ Built |
| **Weather**: current °F and conditions, today's high/low, 3-day forecast, hand-drawn icons, works offline | ✅ Built |
| **Countdowns**: up to 3 in the next 30 days on Today's "Days Until" card ("12 │ 🏖️ Beach Trip"), mixing your own (a full-screen editor adds, edits and deletes them) with yearly holidays that appear on their own | ✅ Built |
| **Calendar**: one or more iCloud calendars, color-coded. Today's events on the Today screen; tap for a 7-day **This Week** view. Repeating events, all-day events and time zones handled; works offline | ✅ Built |
| **To-do list**: tap to tick off (an ink line strikes it through), Clear done with Undo, quick-add chips for frequent tasks, task count on Today. It replaced the grocery list; old grocery items move across as to-dos | ✅ Built |
| **Photo slideshow**: add photos from the tablet's library (shrunk to screen size and stored on the tablet), delete them from a thumbnail grid; after 3 idle minutes a full-screen slideshow with slow crossfades, a gentle zoom and a gold-framed corner clock | ✅ Built |
| **Wall-ready**: home-screen install, offline mode, night mode, keep-awake, nightly reload, "Sign-in expired" notice | ✅ Built |
| **Settings** (hold the title): title, town and °F/°C, calendar names and colors, slideshow timing, night mode, background effects. **Backup and restore** of everything, photos included | ✅ Built |

## Designed for

- A **10–11" tablet in landscape** (iPad 1180 × 820, Android 1280 × 800), running
  full-screen from the home screen.
- **Touch first:** every target is at least 64px, nothing depends on hover, and the
  text is big enough to read across the kitchen.
- **Always on:** the clock updates once a minute, animations only move or fade
  things (cheap for the graphics chip), and everything pauses when the screen is off.
  The dust and flicker switch off automatically if the tablet's "reduce motion"
  setting is on.

## Settings

**Hold the title** in the top bar for a second to open Settings. It's hidden
on purpose, so children don't change things by accident.

| Section | What you can change |
|---|---|
| **General** | The title in the top bar; the drifting dust and candle flicker |
| **Weather** | Your town (type its name and tap **Search**, or enter the latitude and longitude), °F or °C |
| **Calendars** | A name and color for each calendar |
| **Photos** | How long until the slideshow starts (or never), and how long each photo shows |
| **Night** | Night mode on or off, its hours, how dark, and whether the slideshow runs at night |
| **Backup** | Save everything to one file, or restore from one (below) |

**Save & restart** saves the changes and restarts the app with them. Closing
without saving changes nothing. **Reset to defaults** (tap twice) goes back to
the values in `js/config.js`.

`js/config.js` holds the **defaults**. The Settings screen saves only what you
changed, on the tablet, and those changes win over the file. Other values (the
timer presets, refresh times, the 3:00 reload) are in `config.js` only.

### Backup and restore

All the app's data lives on the tablet, and on an iPad **removing the
home-screen icon deletes it**. Save a backup now and then:

1. **Settings → Backup → Save a backup.** With **Include photos** on, the file
   holds everything: settings, the to-do list and its quick-add memory,
   countdowns, the timer and every photo.
2. On a tablet, the share sheet opens: choose **Save to Files** (iCloud Drive
   or Google Drive is a good place), or AirDrop or email it to yourself. On a
   computer, it downloads.

To restore, for example on a new tablet: **Settings → Backup → Choose a
backup file…** and pick the file. It shows what's inside. Tap **Replace
everything on this tablet** twice and the app restarts with the backup's data.
The calendar and weather aren't in the backup; they refill themselves.

The file is plain JSON (`portal-backup-YYYY-MM-DD.json`), with the photos as
base64 text. Expect about 1.3× the photos' size.

## Set your location

Easiest: **Settings → Weather** (above). Or set the default in `js/config.js`,
changing the city name, latitude and longitude:

```js
export const LOCATION = {
  city: 'New York',
  latitude: 40.71,
  longitude: -74.01,
};
```

To find your coordinates, drop a pin on your home in Apple Maps and swipe up,
or right-click it in Google Maps. Two decimal places is plenty. The same file
sets °F or °C and how often the weather refreshes.

## Run it locally

You need Python 3, which macOS already has. Nothing to install.

```sh
cd the-portal
python3 dev-server.py          # or: python3 dev-server.py 8080
```

It prints two addresses:

```
  On this computer:  http://localhost:8000
  On the tablet:     http://192.168.x.x:8000   (same Wi-Fi)
```

The dev server turns caching off, so a refresh always shows your latest edits.
Stop it with **Ctrl+C**.

> Opening `index.html` directly (`file://…`) won't work, because browsers only load
> JavaScript modules from a server.

### Viewing it on the tablet

1. Connect the tablet to the **same Wi-Fi** as your computer.
2. Open the "On the tablet" address in Safari (iPad) or Chrome (Android).
3. Optional, for a full-screen preview: on iPad, tap **Share → Add to Home Screen**;
   on Android, tap **⋮ → Add to Home screen**.

**If it doesn't load:**
- **macOS firewall:** allow Python to accept incoming connections when macOS asks.
- **Guest Wi-Fi:** guest networks often block devices from seeing each other.
- **Changed address:** your computer's address can change after a restart. Check
  what the server prints.

The local home-screen icon is only a preview. Keeping the screen awake, offline
mode and long-term storage need HTTPS, so the real install comes from the Cloudflare
Pages address.

## Calendar setup

The calendar shows **public iCloud calendar links**. They're read by a small
Cloudflare function (`functions/api/calendar.js`), because iCloud doesn't let
web pages fetch them directly. Each link is stored as a secret setting called
`ICS_URLS` and never appears in the code.

> **Treat the link like a password.** Anyone who has it can read that calendar.
> That's why it lives only in `.dev.vars` (ignored by git) and in Cloudflare's
> encrypted settings.

### 1. Get the public link from iCloud

Only calendars stored **in iCloud** can be shared this way: not "On My iPhone"
calendars and not calendars you subscribe to. For a calendar someone else shared
with you, the owner has to make it public.

**On an iPhone or iPad**
1. Open **Calendar** and tap **Calendars** at the bottom.
2. Tap the **ⓘ** next to the calendar you want.
3. Scroll down and turn on **Public Calendar**.
4. Tap **Share Link…**, then **Copy**.

**Or on iCloud.com** (any computer)
1. Go to [icloud.com/calendar](https://www.icloud.com/calendar) and sign in.
2. In the calendar list, click the **share icon** next to the calendar.
3. Tick **Public Calendar** and click **Copy Link**.

The link looks like `webcal://p52-caldav.icloud.com/published/2/MTIz…`.
Paste it as-is; the function changes `webcal://` to `https://` itself.
Repeat for each calendar you want on the wall. Menu wording can vary slightly
between iOS and macOS versions.

### 2. Choose names and colors (optional)

In `js/config.js`, `CALENDAR.feeds` gives each link a label and a color, **in the
same order as the links**. Leave `label: ''` to use the calendar's own iCloud
name. Colors: `burgundy`, `forest`, `gold`, `sapphire`, `plum`, `copper`.

### 3. Test it on your computer with Wrangler

Wrangler is Cloudflare's tool for running Pages Functions locally. It runs
through `npx`, so nothing is added to the project.

1. **Install Node.js** (the LTS version from [nodejs.org](https://nodejs.org)) if
   `node --version` doesn't print a version.
2. **Add your links:** copy the template and paste your link(s) into it:
   ```sh
   cp .dev.vars.example .dev.vars
   open -e .dev.vars          # or any text editor
   ```
   ```
   ICS_URLS="webcal://p52-caldav.icloud.com/published/2/AAAA…,webcal://p52-caldav.icloud.com/published/2/BBBB…"
   ```
   `.dev.vars` is in `.gitignore`, so your links can't be committed by accident.
3. **Start the app and the function together:**
   ```sh
   npx wrangler pages dev . --compatibility-date=2026-12-01
   ```
   The first run downloads Wrangler (answer **y** if asked). When it says
   `Ready on http://localhost:8788`, open that address.
4. **Check the function on its own:** open http://localhost:8788/api/calendar.
   Each calendar should show `"ok": true` and a long `"ics"` text.
5. **On the tablet:** start it with `--ip 0.0.0.0` added, then open
   `http://<your computer's address>:8788` (the same address `dev-server.py`
   prints, with port 8788).

Stop it with **Ctrl+C**. If you change `.dev.vars`, restart Wrangler.

**If something's wrong**

| You see | Meaning |
|---|---|
| "The calendar needs its Cloudflare helper." | The page is being served by `dev-server.py`, which can't run the function. Use Wrangler. |
| "No calendar connected yet." | `ICS_URLS` is empty: `.dev.vars` is missing or not in the folder you ran Wrangler from. |
| `"ok": false, "error": "HTTP 404"` | That link is wrong, or the calendar is no longer public. Copy it again. |
| "Sign-in expired" | The Cloudflare Access sign-in ran out. Tap the Events card to sign in again. |
| A burgundy "1 calendar offline" tag | One link failed; the others still show, along with that calendar's last good copy. |

New events show up after iCloud publishes them (this can take a while),
plus up to 10 minutes of Cloudflare caching and the app's 15-minute refresh.

### 4. Deploy to Cloudflare Pages

Step by step, including the `ICS_URLS` secret and a Cloudflare Access sign-in:
**[docs/deploy.md](docs/deploy.md)**.

## Running it on the wall

**[docs/tablet-setup.md](docs/tablet-setup.md)** walks through:
- **iPad:** Add to Home Screen, Auto-Lock off, Guided Access
- **Android:** Fully Kiosk Browser
- wall mounting and charging

Built in, for a screen that never turns off:

- **Installs full-screen** from the home screen (`manifest.webmanifest`), and
  **opens offline**: a service worker (`sw.js`) keeps a copy of the app. It
  always fetches the latest files first and uses the copy only when the network
  fails.
- **Night mode** (`NIGHT` in `js/config.js`, default 22:00–06:00):
  - a darker palette, and a dark layer that dims the screen
  - a tap brightens it for a minute
  - no slideshow at night
  - in Fully Kiosk Browser it can also lower the real screen brightness
- **Keeps the screen awake** (Screen Wake Lock) where the browser allows it.
- **Reloads itself at 03:00** (`UPKEEP`) to clear any slow memory build-up. It
  waits while a timer is running or an editor is open, and skips the reload if
  the site can't be reached or the sign-in has expired.
- **Light on the tablet:**
  - only cheap animations (moving and fading), paused when the screen is off
    and stopped at night
  - timers aligned to the minute
  - photos released from memory as soon as they're off screen

  Measured in Chrome: about 0.1 s of work per minute on the Today screen (0.02 s
  at night), and no growth in memory, page elements or listeners after
  hundreds of screen changes.

## Project structure

```
the-portal/
├── index.html              App shell: gold top bar with the seal buttons, one view per route, icon sprite
├── manifest.webmanifest    Full-screen / home-screen settings
├── sw.js                   Service worker: keeps a copy of the app so it opens offline
├── _headers                Cloudflare Pages response headers (no caching for sw.js, security headers)
├── docs/
│   ├── deploy.md           Deploying to Cloudflare Pages, step by step
│   └── tablet-setup.md     iPad and Android setup, wall mounting, charging
├── dev-server.py           Local no-cache server that prints the tablet URL
├── CLAUDE.md               Project goals, conventions and design system (for AI-assisted work)
├── css/
│   ├── theme.css           The design system: colors, fonts, spacing, cards, seals, nav, ambient effects
│   └── views/
│       ├── today.css       "Today at a glance" grid and its cards
│       ├── countdowns.css  The full-screen countdown editor
│       ├── calendar.css    The This Week view
│       ├── photos.css      The Photos screen
│       ├── slideshow.css   The idle slideshow
│       ├── timer.css       The kitchen timer
│       └── todos.css       The To Do screen
├── js/
│   ├── app.js              Entry point: loads each feature, then starts the router
│   ├── config.js           The defaults: location, temperature unit, refresh times, night hours, reload time (the Settings screen overrides some)
│   ├── router.js           Switches views from the URL hash (#today, #calendar, #todos, #photos)
│   ├── lib/
│   │   ├── calendar-data.js  Fetches, caches and serves calendar events (no UI)
│   │   ├── photo-db.js     Photos stored on the tablet (IndexedDB)
│   │   ├── photo-resize.js Shrinks photos to screen size when they're added
│   │   ├── idle.js         Notices when nobody has touched the screen for a while
│   │   ├── ics.js          Reads .ics files: time zones, repeats, edits, all-day
│   │   ├── holidays.js     Works out the next date of each holiday in config.js
│   │   ├── dates.js        Date/time formatting
│   │   ├── settings.js     config.js defaults + Settings-screen changes (features read settings here)
│   │   ├── backup.js       Packs and restores everything in one backup file
│   │   ├── dom.js          el() and icon() helpers for building the page safely
│   │   ├── store.js        localStorage wrapper (portal:* keys)
│   │   └── todos-data.js   The to-do list and its quick-add memory (no UI)
│   ├── vendor/
│   │   └── ical.js         Mozilla's iCalendar library, v2.2.1 (MPL-2.0, unmodified)
│   └── features/
│       ├── clock.js        Title, date and time in the top bar
│       ├── timer.js        Kitchen timer (button, countdown, "Time's up" + chime)
│       ├── timer-panel.js  Its panel for setting the time
│       ├── weather.js      Weather card (Open-Meteo), refresh + offline cache
│       ├── countdowns.js   Countdown data + the Today card
│       ├── countdowns-panel.js  Full-screen add/edit/delete editor
│       ├── calendar.js     Today's events card
│       ├── calendar-week.js  The 7-day This Week view
│       ├── todos.js        The To Do screen (list, tick off, Clear done)
│       ├── todos-add.js    Its "Add a task" card (quick-add chips)
│       ├── todos-card.js   The To Do card on Today
│       ├── photos.js       The Photos screen (add, thumbnails, delete)
│       ├── slideshow.js    The idle slideshow
│       ├── night.js        Night mode (darker colors, dimming, tap to brighten)
│       ├── settings.js     Hold the title to open Settings
│       ├── settings-panel.js  The Settings screen (tabs, Save & restart, Reset)
│       ├── settings-forms.js  Its sections: General, Weather, Calendars, Photos, Night
│       ├── settings-backup.js Its Backup section (save, restore)
│       ├── upkeep.js       Offline support, keep-awake, nightly reload
│       └── ambient.js      Drifting dust motes
├── functions/
│   └── api/calendar.js     Cloudflare Pages Function: GET /api/calendar
├── .dev.vars.example       Template for your local calendar links (copy to .dev.vars)
└── assets/
    ├── icons/              App icon (SVG source + PNGs for home screens)
    └── textures/           stone.svg (wall), deckle-mask.svg (torn parchment edge), wax-*.svg (rough seal edge)
```

Planned additions are listed in `CLAUDE.md`.

## How it fits together

- **Views.** Each screen is an element with `data-route="name"` in `index.html`.
  `router.js` shows the one named in the URL (`#today`), lights up its wax seal,
  and tells features when their view appears or disappears.
- **Features.** Each feature is one file in `js/features/` that exports
  `init(root)` and, optionally, `onShow()` / `onHide()`. To add one, create the file
  and add a line to the `FEATURES` list in `js/app.js`:
  ```js
  { name: 'todos', root: '#view-todos', view: 'todos' },
  ```
  Each feature starts in isolation: if one throws, the rest keep working.
- **Data** stays on the tablet: small data in `localStorage` (keys like
  `portal:weather-cache:v1`), photos in IndexedDB.
- **Weather** refreshes every 30 minutes, when the screen wakes and when the
  Wi-Fi comes back. If it can't connect, the card keeps showing the last
  forecast with an **Offline** tag. If nothing has been saved yet, it shows a
  friendly message and retries every 5 minutes.
- **Countdowns:**
  - **Opening the editor:** tap the Days Until card. The left side lists every
    countdown; tap one to edit it, or tap **+ New countdown**.
  - **Fields:** a title, a date (the tablet's own date picker) and an optional
    emoji. Pick one of the quick emoji or type any other in the box.
  - **Deleting:** it takes a second tap within 3 seconds, so a stray touch
    can't remove anything.
  - **What the card shows:** your countdowns and the holidays together,
    soonest first, only those within the next 30 days, and at most 3. Change
    these in `COUNTDOWNS` (`withinDays`, `max`) in `js/config.js`. A countdown
    further away still waits in the editor and appears once it's in range.
  - **Holidays:** New Year's, Valentine's, St. Patrick's, Easter, Mother's
    and Father's Day, Memorial Day, Independence Day, Labor Day, Halloween,
    Thanksgiving, Christmas and New Year's Eve appear by themselves each year.
    They aren't in the editor: add, remove or change them in
    `COUNTDOWNS.holidays` in `js/config.js` (a fixed date, "the 4th Thursday
    of November" style, or days from Easter). If you add your own countdown
    with the same name on the same day, the holiday isn't shown twice.
  - **Past countdowns:** they disappear from Today the day after, and stay
    (faded) in the editor so you can re-date or delete them.
  - **Day changes:** the card updates itself at midnight.
  - **Quick emoji:** to change the list, edit `QUICK_EMOJI` in
    `js/features/countdowns-panel.js`.
- **Calendar:**
  - **Today card:** today's events, all-day first, then by time, each with a dot
    in its calendar's color. Finished events fade. If they don't all fit, the
    last line says "+ N more today".
  - **This Week:** tap the card. It shows seven columns starting today; all-day
    events are solid colored bars. A busy day scrolls, with a "more ▾" hint.
    Go back with **‹ Today** or the Today seal.
  - **Refreshing:** every 15 minutes, when the screen wakes and when the Wi-Fi
    comes back. Two weeks of events are kept for offline use. If a calendar
    can't be reached, its last good copy stays up with a burgundy tag.
  - **Reading .ics files:** `js/lib/ics.js` uses Mozilla's ical.js for the tricky
    parts: repeating events, skipped dates, edited single occurrences, all-day
    and multi-day events, and time zones.
- **To Do:**
  - **Opening it:** tap the To Do card on Today. Go back with the Today seal.
  - **Adding:** type in the box at the top right and press Enter (or the green
    seal). The keyboard stays up for the next task, and the top bar folds
    away while typing so nothing hides behind the keyboard. Enter on an empty
    box closes the keyboard.
  - **Quick add:** everything you add is remembered with a count; the most
    frequent tasks not already on the list appear as one-tap chips. While
    typing, they narrow to matches. **Edit** lets you forget one.
  - **Ticking off:** tap a task and an ink line strikes it through; tap
    again to undo. Done tasks stay in place until you leave the screen,
    so the list doesn't jump under your finger.
  - **Clear done:** removes the ticked tasks, then turns into **Undo
    clear** for 6 seconds.
  - **Duplicates:** adding something that's already on the list does nothing
    (and says so); adding something that was ticked off un-ticks it.
  - **On Today:** the card shows how many tasks are left and the first few;
    tap it to open the list.
  - **From groceries:** this list replaced a grocery list. Grocery items (and
    older backups) move across as to-dos automatically; categories are dropped.
- **Top bar and kitchen timer:**
  - **Title:** change `HOME.title` in `js/config.js` (it shows on every screen).
  - **Timer:** tap the stopwatch seal in the top bar, pick a preset or adjust with
    −1 / +1 / +5 min, and tap **Start**. The countdown shows beside the seal; tap it to pause,
    add time or stop (Stop takes two taps). When it reaches zero, a full-screen
    "Time's up" appears with a repeating chime (for `TIMER.alarmSeconds`); tap
    anywhere to stop it. A running timer survives a reload, and the photo
    slideshow waits while a timer is set. Presets are in `TIMER.presets`.
  - **Sound on an iPad:** the chime is a browser sound, so silent mode can mute
    it; the "Time's up" screen shows either way.
- **Photos and the slideshow:**
  - **Adding:** on the Photos screen tap **Add photos** and pick as many as you
    like from the photo library. Each is shrunk to at most 1920px on its long
    side (a 4 MB phone photo becomes roughly 300–500 KB) with a small
    thumbnail, and stored on the tablet. Photos are turned the right way up
    using the camera's rotation info.
  - **Deleting:** tap the burgundy × on a photo, then tap it again within
    3 seconds.
  - **Slideshow:** starts after 3 minutes without a touch (or tap **Start
    slideshow**). Photos play in shuffled order, each for 12 seconds with a
    slow zoom and a 3-second crossfade; tall photos are shown whole. A small
    gold-framed clock sits in the corner. Any tap returns to Today. It waits
    if the countdown editor is open.
  - **Settings:** the idle time and seconds per photo are on the Settings
    screen. `PHOTOS` in `js/config.js` holds their defaults, the fade length,
    and the resize size and quality.
  - **Running for days:** only two photos are ever held in memory (the one
    showing and the one fading in), and each is released after it fades out.
    While the slideshow covers the screen, the app underneath stops drawing.
  - **Backups:** photos live only on this tablet. On an iPad, removing the
    home-screen icon deletes them (and the lists). Keep the originals in
    your photo library; an export/backup is planned for Phase 6.

## Customizing the look

All colors, fonts, sizes and shadows are CSS variables at the top of
`css/theme.css`. Change them there and the whole app follows.

| Token family | Used for |
|---|---|
| `--night-*` | Stone background, masthead |
| `--parchment-*`, `--ink-*` | Cards and their text |
| `--gold-*` | Borders, clock, icons, active states |
| `--burgundy-*`, `--forest-*` | Wax seals, tags, accents, "done" states |
| `--candle-*`, `--mote-color` | Glow and dust |
| `--fs-*`, `--space-*`, `--tap-min`, `--seal-size` | Type scale, spacing, touch sizes |

Common tweaks:

- **Bigger clock:** `--fs-clock`.
- **More or less dust:** `MOTE_COUNT` in `js/features/ambient.js`.
- **Turn the dust and flicker off:** add `class="is-ambient-off"` to `<body>`.
- **Torn-edge shape:** replace `assets/textures/deckle-mask.svg`. It's a 96 × 96
  image cut into 9 pieces at 24px; keep the edge depth equal at the cut lines
  (24px and 72px) so the repeated pieces join up.
- **Icons:** each is a `<symbol>` in the sprite at the top of `index.html` (24 × 24,
  stroked with `currentColor`). Weather icons are the `i-wx-*` symbols; their
  clouds share one outline (`#wx-cloud-shape`).

Fonts: [Cinzel](https://fonts.google.com/specimen/Cinzel) for headings and
[Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) for
body text, both from Google Fonts and both open-licensed (OFL). The theme is
original: no names, crests, logos or fonts from any existing franchise.

## Conventions

See [`CLAUDE.md`](CLAUDE.md) for the full rules. In short:

- One small, commented file per feature, each starting with a header comment.
- No raw colors or sizes outside `theme.css`.
- Only `transform` and `opacity` are animated.
- User-entered text is never inserted as HTML.
- Network calls always fall back gracefully to the last saved data.
