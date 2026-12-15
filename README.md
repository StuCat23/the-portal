# The Portal

A family dashboard for a wall-mounted tablet in the kitchen, in the spirit of a
Skylight calendar, dressed as an **enchanted castle at night**. Midnight stone
walls, aged parchment cards with torn edges, antique gold, wax-seal buttons and
a little drifting candle-lit dust.

It's a plain HTML, CSS and JavaScript web app: no framework, no build step and no
logins. Everything is meant to be read and tweaked by hand.

**Status:** Phases 1 (app shell) and 2 (weather and countdowns) are complete. The calendar is next.

---

## Features

| Feature | Status |
|---|---|
| **App shell**: gold-framed live clock and date, wax-seal navigation, night-stone background, candle glow, dust motes | ✅ Built |
| **Today at a glance**: Events, Weather, Countdowns and Groceries cards | 🟡 Weather and Countdowns are live; Events and Groceries show sample content |
| **Weather**: current °F and conditions, today's high/low, 3-day forecast, hand-drawn icons, works offline | ✅ Built |
| **Countdowns**: the next 3 on Today ("12 days until 🏖️ Beach Trip"), with a full-screen editor to add, edit and delete them | ✅ Built |
| **Calendar**: view-only iCloud calendar through a small Cloudflare proxy | ⏳ Phase 3 |
| **Grocery list**: add, check off and clear by touch | ⏳ Phase 4 |
| **Photo slideshow**: photos uploaded on the tablet, stored on the tablet | ⏳ Phase 5 |
| **Polish**: settings, night dimming, keep-awake, offline mode, backup/export | ⏳ Phase 6 |

## Designed for

- A **10–11" tablet in landscape** (iPad 1180 × 820, Android 1280 × 800), running
  full-screen from the home screen.
- **Touch first:** every target is at least 64px, nothing depends on hover, and the
  text is big enough to read across the kitchen.
- **Always on:** the clock updates once a minute, animations only move or fade
  things (cheap for the graphics chip), and everything pauses when the screen is off.
  The dust and flicker switch off automatically if the tablet's "reduce motion"
  setting is on.

## Set your location

Open `js/config.js` and change the city name, latitude and longitude:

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

## Deploying (Cloudflare Pages)

*Planned for Phase 3, when the calendar proxy arrives.*

- **Framework preset:** None. **Build command:** none. **Output directory:** `/`.
- **Calendar feeds:** your iCloud calendar's public feed address goes in a Pages
  environment variable called `ICS_URLS` (comma-separated for more than one).
  It is never put in the code.
- **Proxy:** `functions/api/calendar.js` will serve `/api/calendar?feed=N`, and it
  only fetches the addresses in `ICS_URLS`.
- **Public files:** the whole folder is served, including this README and `CLAUDE.md`.
  Neither contains secrets.
- **Locking it down:** consider protecting the site with Cloudflare Access (free),
  because anyone with the URL could otherwise read the calendar.

## Project structure

```
the-portal/
├── index.html              App shell: clock masthead, one view per route, seal nav, icon sprite
├── manifest.webmanifest    Full-screen / home-screen settings
├── dev-server.py           Local no-cache server that prints the tablet URL
├── CLAUDE.md               Project goals, conventions and design system (for AI-assisted work)
├── css/
│   ├── theme.css           The design system: colors, fonts, spacing, cards, seals, nav, ambient effects
│   └── views/
│       ├── today.css       "Today at a glance" grid and its cards
│       └── countdowns.css  The full-screen countdown editor
├── js/
│   ├── app.js              Entry point: loads each feature, then starts the router
│   ├── config.js           Your settings: location, temperature unit, refresh times
│   ├── router.js           Switches views from the URL hash (#today, #groceries, #photos)
│   ├── lib/
│   │   ├── dates.js        Date/time formatting
│   │   ├── dom.js          el() and icon() helpers for building the page safely
│   │   └── store.js        localStorage wrapper (portal:* keys)
│   └── features/
│       ├── clock.js        Live clock and date
│       ├── weather.js      Weather card (Open-Meteo), refresh + offline cache
│       ├── countdowns.js   Countdown data + the Today card
│       ├── countdowns-panel.js  Full-screen add/edit/delete editor
│       └── ambient.js      Drifting dust motes
└── assets/
    ├── icons/              App icon (SVG source + PNGs for home screens)
    └── textures/           stone.svg (wall), deckle-mask.svg (torn parchment edge)
```

Planned additions are listed in `CLAUDE.md`: `js/lib/` helpers, more features,
`functions/api/calendar.js`, and a CSS file per view.

## How it fits together

- **Views.** Each screen is an element with `data-route="name"` in `index.html`.
  `router.js` shows the one named in the URL (`#today`), lights up its wax seal,
  and tells features when their view appears or disappears.
- **Features.** Each feature is one file in `js/features/` that exports
  `init(root)` and, optionally, `onShow()` / `onHide()`. To add one, create the file
  and add a line to the `FEATURES` list in `js/app.js`:
  ```js
  { name: 'groceries', root: '#view-groceries', view: 'groceries' },
  ```
  Each feature starts in isolation: if one throws, the rest keep working.
- **Data** stays on the tablet: small data in `localStorage` (keys like
  `portal:weather-cache:v1`), photos (later) in IndexedDB.
- **Weather** refreshes every 30 minutes, when the screen wakes and when the
  Wi-Fi comes back. If it can't connect, the card keeps showing the last
  forecast with an **Offline** tag. If nothing has been saved yet, it shows a
  friendly message and retries every 5 minutes.
- **Countdowns:**
  - **Opening the editor:** tap the Countdowns card. The left side lists every
    countdown; tap one to edit it, or tap **+ New countdown**.
  - **Fields:** a title, a date (the tablet's own date picker) and an optional
    emoji. Pick one of the quick emoji or type any other in the box.
  - **Deleting:** it takes a second tap within 3 seconds, so a stray touch
    can't remove anything.
  - **Past countdowns:** they disappear from Today the day after, and stay
    (faded) in the editor so you can re-date or delete them.
  - **Day changes:** the card updates itself at midnight.
  - **Quick emoji:** to change the list, edit `QUICK_EMOJI` in
    `js/features/countdowns-panel.js`.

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
