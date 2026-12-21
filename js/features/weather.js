/* ==========================================================================
   features/weather.js: current weather + 3-day forecast (Open-Meteo)
   --------------------------------------------------------------------------
   Shows the current temperature and conditions, today's high/low and a
   3-day forecast for the LOCATION in js/config.js. Open-Meteo is free,
   needs no API key and allows browser requests, so there's no proxy.

   Refresh: every WEATHER.refreshMinutes (30). After a failure, retries
   every WEATHER.retryMinutes (5). Also refreshes when the network comes
   back, and when the screen wakes with data older than the refresh time.

   Offline / failures: the last good forecast is cached in localStorage
   and shown with an "Offline" tag. It only counts as usable if it covers
   today and was fetched for the current location. With no usable cache,
   the card shows a friendly message instead of numbers.

   Reads/writes: localStorage "portal:weather-cache:v1"
     { fetchedAt: ms, latitude, longitude, data: <Open-Meteo response> }
   Depends on: lib/settings.js, lib/store.js, lib/dom.js, lib/dates.js.
   Icons: the i-wx-* symbols in the sprite in index.html.
   ========================================================================== */

import { LOCATION, WEATHER } from '../lib/settings.js';
import { load, save } from '../lib/store.js';
import { el, icon } from '../lib/dom.js';
import { formatTime, formatWeekdayShort, isoDateLocal, parseIsoDate } from '../lib/dates.js';

const CACHE_KEY = 'weather-cache:v1';
const REFRESH_MS = WEATHER.refreshMinutes * 60_000;
const RETRY_MS = WEATHER.retryMinutes * 60_000;
const FETCH_TIMEOUT_MS = 15_000;
const UNIT = WEATHER.temperatureUnit === 'celsius' ? '°C' : '°F';

let root = null;      // the weather card
let body = null;      // its .card__body, which we redraw
let status = null;    // the tag pinned to the card's top edge
let timer = null;
let inFlight = null;  // the running refresh, so two can't overlap


/* ---------- WMO weather codes → label + icon ---------------------------- */
// https://open-meteo.com/en/docs (the "WMO Weather interpretation codes" table)

const CONDITIONS = {
  0:  ['Clear', 'clear'],
  1:  ['Mostly clear', 'clear'],
  2:  ['Partly cloudy', 'partly'],
  3:  ['Overcast', 'cloud'],
  45: ['Fog', 'fog'],
  48: ['Freezing fog', 'fog'],
  51: ['Light drizzle', 'drizzle'],
  53: ['Drizzle', 'drizzle'],
  55: ['Heavy drizzle', 'drizzle'],
  56: ['Freezing drizzle', 'drizzle'],
  57: ['Freezing drizzle', 'drizzle'],
  61: ['Light rain', 'rain'],
  63: ['Rain', 'rain'],
  65: ['Heavy rain', 'rain'],
  66: ['Freezing rain', 'rain'],
  67: ['Freezing rain', 'rain'],
  71: ['Light snow', 'snow'],
  73: ['Snow', 'snow'],
  75: ['Heavy snow', 'snow'],
  77: ['Snow grains', 'snow'],
  80: ['Light showers', 'rain'],
  81: ['Showers', 'rain'],
  82: ['Heavy showers', 'rain'],
  85: ['Snow showers', 'snow'],
  86: ['Heavy snow showers', 'snow'],
  95: ['Thunderstorms', 'storm'],
  96: ['Storms & hail', 'storm'],
  99: ['Storms & hail', 'storm'],
};

/** → { label, iconId }. Clear and partly-cloudy skies get a moon at night. */
function describe(code, isDay = true) {
  const [label, kind] = CONDITIONS[code] ?? ['Unsettled', 'cloud'];
  let iconKind = kind;
  if (!isDay && kind === 'clear') iconKind = 'clear-night';
  if (!isDay && kind === 'partly') iconKind = 'partly-night';
  return { label, iconId: `i-wx-${iconKind}` };
}


/* ---------- Lifecycle ---------------------------------------------------- */

export function init(cardEl) {
  root = cardEl;
  body = root.querySelector('.card__body');
  status = el('span', { class: 'tag tag--quiet' });
  status.hidden = true;
  root.append(status);

  // Show the cached forecast right away (if any), then fetch a fresh one.
  const cache = usableCache();
  if (cache) render(cache, { offline: false });
  refresh();

  window.addEventListener('online', refresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshIfOld();
  });
}

/** Called by the router whenever the Today view appears. */
export function onShow() {
  refreshIfOld();
}

function refreshIfOld() {
  const cache = load(CACHE_KEY);
  if (!cache || Date.now() - cache.fetchedAt >= REFRESH_MS) refresh();
}

function refresh() {
  if (inFlight) return inFlight;
  clearTimeout(timer);

  inFlight = fetchForecast()
    .then((data) => {
      const cache = {
        fetchedAt: Date.now(),
        latitude: LOCATION.latitude,
        longitude: LOCATION.longitude,
        data,
      };
      save(CACHE_KEY, cache);
      render(cache, { offline: false });
      schedule(REFRESH_MS);
    })
    .catch((err) => {
      console.warn('[portal] weather refresh failed:', err);
      const cache = usableCache();
      if (cache) render(cache, { offline: true });
      else renderUnavailable();
      schedule(RETRY_MS);
    })
    .finally(() => { inFlight = null; });

  return inFlight;
}

function schedule(ms) {
  clearTimeout(timer);
  timer = setTimeout(refresh, ms);
}


/* ---------- Data --------------------------------------------------------- */

async function fetchForecast() {
  const params = new URLSearchParams({
    latitude: LOCATION.latitude,
    longitude: LOCATION.longitude,
    current: 'temperature_2m,weather_code,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min',
    temperature_unit: WEATHER.temperatureUnit,
    timezone: 'auto',          // daily dates in the location's own time zone
    forecast_days: '4',        // today + 3
  });

  // Give up after FETCH_TIMEOUT_MS instead of hanging on a bad connection.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: controller.signal });
    if (!res.ok) throw new Error(`Open-Meteo responded ${res.status}`);
    const data = await res.json();
    if (!data?.current || !Array.isArray(data?.daily?.time)) throw new Error('unexpected response shape');
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

/** The cached forecast, if it's for this location and still includes today. */
function usableCache() {
  const cache = load(CACHE_KEY);
  if (!cache?.data?.daily?.time) return null;
  if (cache.latitude !== LOCATION.latitude || cache.longitude !== LOCATION.longitude) return null;
  if (cache.data.current_units?.temperature_2m && cache.data.current_units.temperature_2m !== UNIT) return null;   // °F/°C changed
  if (!cache.data.daily.time.includes(isoDateLocal(new Date()))) return null;
  return cache;
}


/* ---------- Rendering ---------------------------------------------------- */

const deg = (n) => `${Math.round(n)}°`;

function render(cache, { offline }) {
  const { current, daily } = cache.data;
  // Find today's row; fall back to the first day if the tablet's date doesn't match.
  const today = Math.max(0, daily.time.indexOf(isoDateLocal(new Date())));
  const now = describe(current.weather_code, current.is_day === 1);

  const forecastDays = [1, 2, 3]
    .map((offset) => today + offset)
    .filter((i) => i < daily.time.length)
    .map((i) => {
      const day = describe(daily.weather_code[i]);
      return el('li', { class: 'weather__day' },
        el('span', { class: 'weather__day-name' }, formatWeekdayShort(parseIsoDate(daily.time[i]))),
        icon(day.iconId, 'weather__day-icon'),
        el('span', { class: 'weather__day-temps' },
          el('b', {}, deg(daily.temperature_2m_max[i])),
          ' ',
          el('span', { class: 'weather__low' }, deg(daily.temperature_2m_min[i])),
        ),
      );
    });

  body.replaceChildren(
    el('div', { class: 'weather__now' },
      icon(now.iconId, 'weather__icon'),
      el('div', { class: 'weather__temp' },
        String(Math.round(current.temperature_2m)),
        el('span', { class: 'weather__unit' }, UNIT),
      ),
      el('div', { class: 'weather__range' },
        el('span', {}, `H ${deg(daily.temperature_2m_max[today])}`),
        el('span', {}, `L ${deg(daily.temperature_2m_min[today])}`),
      ),
      el('div', { class: 'weather__desc' }, now.label),
    ),
    el('ul', { class: 'weather__forecast', 'aria-label': '3-day forecast' }, forecastDays),
  );

  const updated = formatTime(new Date(cache.fetchedAt));
  setStatus(offline ? `Offline · ${updated}` : `${LOCATION.city} · ${updated}`, offline);
}

function renderUnavailable() {
  body.replaceChildren(
    el('div', { class: 'weather__empty' },
      icon('i-wx-cloud', 'weather__icon'),
      el('p', {}, 'The skies are hidden for now.'),
      el('p', { class: 'card__note' }, 'Couldn\'t reach the weather service. Trying again shortly.'),
    ),
  );
  setStatus('Offline', true);
}

function setStatus(text, offline) {
  status.textContent = text;
  status.classList.toggle('tag--quiet', !offline);
  status.hidden = false;
}
