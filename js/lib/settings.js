/* ==========================================================================
   lib/settings.js: the settings every feature uses
   --------------------------------------------------------------------------
   config.js holds the defaults (edited by hand). The Settings screen saves
   only what differs from them, on the tablet. This module merges the two
   once, when the app starts, and exports the same names as config.js:
   features import from here, not from config.js. Saving on the Settings
   screen restarts the app, so every feature starts with the new values.

   Only the keys listed in EDITABLE can be changed, and only with a value
   of the same type as the default, so a damaged or hand-made backup can't
   break a feature.

   Reads/writes: portal:settings:v1, every part optional:
     { home: { title }, location: { city, latitude, longitude },
       weather: { temperatureUnit }, calendar: { feeds: [{ label, color }] },
       photos: { idleMinutes, slideSeconds }, ambient: { enabled },
       night: { enabled, from, to, dim, slideshow } }
   Depends on: config.js, lib/store.js.
   ========================================================================== */

import * as DEFAULTS from '../config.js';
import { load, save, remove } from './store.js';

export const SETTINGS_KEY = 'settings:v1';

/** Settings-screen section → [config.js name, keys it may change] */
const EDITABLE = {
  home:     ['HOME', ['title']],
  location: ['LOCATION', ['city', 'latitude', 'longitude']],
  weather:  ['WEATHER', ['temperatureUnit']],
  calendar: ['CALENDAR', ['feeds']],
  photos:   ['PHOTOS', ['idleMinutes', 'slideSeconds']],
  night:    ['NIGHT', ['enabled', 'from', 'to', 'dim', 'slideshow']],
  ambient:  ['AMBIENT', ['enabled']],
};

const saved = load(SETTINGS_KEY, {}) ?? {};

export const HOME = merged('home');
export const LOCATION = merged('location');
export const WEATHER = merged('weather');
export const CALENDAR = merged('calendar');
export const PHOTOS = merged('photos');
export const NIGHT = merged('night');
export const AMBIENT = merged('ambient');
export const { TIMER, UPKEEP, COUNTDOWNS } = DEFAULTS;    // not on the Settings screen (yet)

/** Save the Settings screen's values ({ home: {...}, night: {...}, … }); keeps only what differs from config.js. */
export function saveSettings(values) {
  const changes = {};
  for (const [section, [name, keys]] of Object.entries(EDITABLE)) {
    for (const key of keys) {
      const value = values[section]?.[key];
      if (value === undefined || same(value, DEFAULTS[name][key])) continue;
      (changes[section] ??= {})[key] = value;
    }
  }
  if (Object.keys(changes).length === 0) { remove(SETTINGS_KEY); return true; }
  return save(SETTINGS_KEY, changes);
}

/** Forget every Settings-screen change: back to config.js. */
export function resetSettings() {
  remove(SETTINGS_KEY);
}


/* ---------- Merging ------------------------------------------------------ */

function merged(section) {
  const [name, keys] = EDITABLE[section];
  const result = structuredClone(DEFAULTS[name]);
  const changes = saved?.[section] ?? {};
  for (const key of keys) {
    const value = changes[key];
    if (value === undefined) continue;
    if (key === 'feeds') result.feeds = mergeFeeds(result.feeds, value);
    else if (typeof value === typeof result[key]) result[key] = value;
  }
  return result;
}

/** Calendar labels and colors, one per link in ICS_URLS (there may be more than config.js lists). */
function mergeFeeds(defaults, feeds) {
  if (!Array.isArray(feeds)) return defaults;
  return feeds.map((feed, i) => ({
    label: typeof feed?.label === 'string' ? feed.label : (defaults[i]?.label ?? ''),
    color: typeof feed?.color === 'string' ? feed.color : (defaults[i]?.color ?? 'burgundy'),
  }));
}

function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
