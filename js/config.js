/* ==========================================================================
   config.js: settings you edit by hand
   --------------------------------------------------------------------------
   The one place for values that are specific to your home. Change them,
   save, and refresh the tablet.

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
