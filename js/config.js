/* ==========================================================================
   config.js: settings you edit by hand
   --------------------------------------------------------------------------
   The one place for values that are specific to your home. Change them,
   save, and refresh the tablet.

   These are the DEFAULTS. Anything changed on the Settings screen (hold
   the title in the top bar) is saved on the tablet and wins over this
   file; "Reset to defaults" there brings these values back.

   To find your latitude and longitude: in Apple Maps, drop a pin on your
   home and swipe up; in Google Maps, right-click your home. Two decimal
   places (about 1 km) is plenty for weather.

   Reads/writes: nothing.  Depends on: nothing.
   ========================================================================== */

/** The title on the left of the gold bar at the top of every screen. */
export const HOME = {
  title: 'The Portal',
};

/** Where the weather is for. CHANGE THESE to your town. */
export const LOCATION = {
  city: 'Wilmington, NC',      // shown on the weather card
  latitude: 34.2,
  longitude: -77.9,
};

export const WEATHER = {
  temperatureUnit: 'fahrenheit',   // 'fahrenheit' (°F) or 'celsius' (°C)
  refreshMinutes: 30,              // how often to fetch a new forecast
  retryMinutes: 5,                 // how soon to try again after a failure
};

/** The family calendar(s). The calendar LINKS are not here: they're secret,
    so they live in Cloudflare as the ICS_URLS setting (see README →
    "Calendar setup"). This list only gives each one a label and a color,
    in the same order as the links in ICS_URLS. Leave label '' to use the
    calendar's own name from iCloud.
    Colors: 'burgundy', 'forest', 'gold', 'sapphire', 'plum', 'copper'. */
export const CALENDAR = {
  feeds: [
    { label: '', color: 'burgundy' },   // 1st link in ICS_URLS
    { label: '', color: 'forest' },     // 2nd
    { label: '', color: 'sapphire' },   // 3rd
  ],
  refreshMinutes: 15,   // how often to fetch the calendars
  retryMinutes: 5,      // how soon to try again after a failure
  daysAhead: 14,        // how far ahead to read (and keep for offline use)
};


/* The "Days Until" card on Today: your own countdowns (added on the card)
   plus the holidays below, which appear on their own every year.
   withinDays: only show what's this many days away or sooner.
   max:        show at most this many (soonest first).
   holidays:   delete a line to drop a holiday, or add your own. A date is
     one of:  date: 'MM-DD'                      the same day every year
              month, weekday, nth                e.g. 4th Thursday of November
                (weekday 0 = Sunday … 6 = Saturday; nth: -1 = the last one)
              easter: 0                          Easter Sunday (+/- days, e.g. -2 = Good Friday)
     If you add your own countdown with the same name on the same day, the
     holiday steps aside so it isn't shown twice. */
export const COUNTDOWNS = {
  withinDays: 30,
  max: 3,
  holidays: [
    { title: 'New Year\'s Day',   emoji: '🎆', date: '01-01' },
    { title: 'Valentine\'s Day',  emoji: '❤️', date: '02-14' },
    { title: 'St. Patrick\'s Day', emoji: '☘️', date: '03-17' },
    { title: 'Easter',            emoji: '🐣', easter: 0 },
    { title: 'Mother\'s Day',     emoji: '💐', month: 5, weekday: 0, nth: 2 },
    { title: 'Memorial Day',      emoji: '🎖️', month: 5, weekday: 1, nth: -1 },
    { title: 'Father\'s Day',     emoji: '👔', month: 6, weekday: 0, nth: 3 },
    { title: 'Independence Day',  emoji: '🇺🇸', date: '07-04' },
    { title: 'Labor Day',         emoji: '🛠️', month: 9, weekday: 1, nth: 1 },
    { title: 'Halloween',         emoji: '🎃', date: '10-31' },
    { title: 'Thanksgiving',      emoji: '🦃', month: 11, weekday: 4, nth: 4 },
    { title: 'Christmas',         emoji: '🎄', date: '12-25' },
    { title: 'New Year\'s Eve',   emoji: '🥂', date: '12-31' },
  ],
};


/* Photos and the idle slideshow.
   idleMinutes:  start the slideshow after this long with no touches.
   slideSeconds: how long each photo stays up (the zoom runs over this time).
   fadeSeconds:  length of the crossfade between photos.
   maxEdge / quality: photos are shrunk to this size (px, longest edge) and
     JPEG quality when added. 1920 is plenty for a 10–11" screen. */
export const PHOTOS = {
  idleMinutes: 3,
  slideSeconds: 12,
  fadeSeconds: 3,
  maxEdge: 1920,
  quality: 0.85,
};


/* Kitchen timer (the stopwatch seal in the top bar).
   presets:      quick choices in minutes, shown in the timer panel.
   alarmSeconds: how long the chime keeps ringing if nobody taps "Stop". */
export const TIMER = {
  presets: [1, 3, 5, 10, 15, 20, 30, 45, 60],
  alarmSeconds: 60,
};


/* Night mode (enabled: false turns it off): between these hours the screen dims and the colors darken.
   from / to:    24-hour "HH:MM", local time. The window may cross midnight.
   dim:          how much darker: 0 = not at all, 0.8 = very dark.
   wakeMinutes:  a tap brightens the screen for this long, then it dims again.
   slideshow:    false = no idle photo slideshow at night.
   backlight:    only inside Fully Kiosk Browser (Android) with its
                 "JavaScript Interface" on: the screen's real brightness,
                 0–255, at night and by day (-1 = the tablet's own setting).
                 Ignored everywhere else. */
export const NIGHT = {
  enabled: true,
  from: '22:00',
  to: '06:00',
  dim: 0.45,
  wakeMinutes: 1,
  slideshow: false,
  backlight: { night: 20, day: -1 },
};


/* Staying healthy on a screen that never turns off.
   reloadAt: reload the app once a day at this time ("HH:MM") to clear any
     slow memory build-up. It waits while a timer is set or an editor is
     open, and skips the day if the site can't be reached (no Wi-Fi, or the
     Cloudflare Access sign-in has expired), so the screen is never left on
     an error or login page overnight. */
export const UPKEEP = {
  reloadAt: '03:00',
};


/* Background effects: the drifting dust and the candle flicker.
   They switch off by themselves at night, during the slideshow and when
   the tablet's "Reduce Motion" setting is on. */
export const AMBIENT = {
  enabled: true,
};
