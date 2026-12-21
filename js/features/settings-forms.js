/* ==========================================================================
   features/settings-forms.js: the sections of the Settings screen
   --------------------------------------------------------------------------
   Each section is { id, title, node, read() }. read() returns that
   section's values in lib/settings.js shape (e.g. { night: { from, … } })
   or throws an Error with a message to show when something is invalid.

     General    title, dust & candle flicker
     Weather    find your town (Open-Meteo place search), name, lat/lon, °F/°C
     Calendars  a label and color per calendar (the links live in Cloudflare)
     Photos     slideshow start time, seconds per photo
     Night      on/off, hours, how dark, slideshow at night

   Also exports the small form helpers settings-backup.js uses.

   Reads/writes: nothing (settings-panel.js saves).
   Depends on: lib/dom.js, lib/settings.js, lib/calendar-data.js.
   ========================================================================== */

import { el } from '../lib/dom.js';
import { HOME, LOCATION, WEATHER, CALENDAR, PHOTOS, NIGHT, AMBIENT } from '../lib/settings.js';
import { getCalendars } from '../lib/calendar-data.js';

const COLORS = ['burgundy', 'forest', 'gold', 'sapphire', 'plum', 'copper'];
const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function buildSections() {
  return [general(), weather(), calendars(), photos(), night()];
}


/* ---------- Helpers ------------------------------------------------------ */

/** A labelled row of chips, one chosen. Returns { node, value }. */
export function choiceGroup(label, options, current, extraLabel = String) {
  if (!options.some((o) => o.value === current)) options = [...options, { value: current, label: extraLabel(current) }];
  const group = { value: current };
  const chips = options.map((o) => {
    const chip = el('button', { type: 'button', class: `chip ${o.className ?? ''}`, role: 'radio', 'aria-label': o.aria ?? null }, o.label);
    if (o.color) chip.style.setProperty('--event-color', `var(--cal-${o.color})`);
    chip.addEventListener('click', () => { group.value = o.value; mark(); });
    return { chip, value: o.value };
  });
  const mark = () => chips.forEach(({ chip, value }) => {
    chip.classList.toggle('is-selected', value === group.value);
    chip.setAttribute('aria-checked', String(value === group.value));
  });
  mark();
  group.node = el('div', { class: 'setting' },
    el('p', { class: 'setting__label' }, label),
    el('div', { class: 'choice', role: 'radiogroup', 'aria-label': label }, chips.map((c) => c.chip)));
  return group;
}

const onOff = (label, current) => choiceGroup(label, [{ value: true, label: 'On' }, { value: false, label: 'Off' }], current);

/** A labelled text input. Returns the <input>; wrap with .field. */
function field(label, attrs, value) {
  const input = el('input', { class: 'field__input', autocomplete: 'off', ...attrs });
  input.value = value ?? '';
  return { input, node: el('label', { class: 'field' }, el('span', { class: 'field__label' }, label), input) };
}

function section(id, title, ...children) {
  return { id, title, node: el('div', { class: 'settings__section' }, children) };
}

const note = (text) => el('p', { class: 'setting__note' }, text);


/* ---------- General ------------------------------------------------------ */

function general() {
  const title = field('Title in the top bar', { type: 'text', maxlength: 30, enterkeyhint: 'done' }, HOME.title);
  const ambient = onOff('Drifting dust and candle flicker', AMBIENT.enabled);
  const s = section('general', 'General', title.node, ambient.node,
    note('Settings open when someone holds the title for a second.'));
  s.read = () => ({
    home: { title: title.input.value.trim() || 'The Portal' },
    ambient: { enabled: ambient.value },
  });
  return s;
}


/* ---------- Weather ------------------------------------------------------ */

function weather() {
  const search = field('Find your town', { type: 'search', placeholder: 'e.g. Wilmington', enterkeyhint: 'search' }, '');
  const find = el('button', { type: 'button', class: 'plate' }, 'Search');
  const results = el('div', { class: 'choice settings__places', 'aria-live': 'polite' });
  const city = field('Name on the weather card', { type: 'text', maxlength: 40 }, LOCATION.city);
  const lat = field('Latitude', { type: 'text', inputmode: 'decimal' }, String(LOCATION.latitude));
  const lon = field('Longitude', { type: 'text', inputmode: 'decimal' }, String(LOCATION.longitude));
  const unit = choiceGroup('Temperature', [{ value: 'fahrenheit', label: '°F' }, { value: 'celsius', label: '°C' }], WEATHER.temperatureUnit);

  const runSearch = async () => {
    const name = search.input.value.trim();
    if (!name) return;
    results.replaceChildren(note('Searching…'));
    try {
      const url = `${GEOCODE_URL}?name=${encodeURIComponent(name)}&count=5&language=en&format=json`;
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const places = (await res.json()).results ?? [];
      results.replaceChildren(...(places.length ? places.map(placeChip) : [note('No places found. Check the spelling.')]));
    } catch {
      results.replaceChildren(note('The search isn’t working right now. Type the latitude and longitude instead.'));
    }
  };
  const placeChip = (p) => {
    const chip = el('button', { type: 'button', class: 'chip' }, [p.name, p.admin1, p.country_code].filter(Boolean).join(', '));
    chip.addEventListener('click', () => {
      city.input.value = p.admin1 && p.country_code === 'US' ? `${p.name}, ${stateCode(p.admin1)}` : p.name;
      lat.input.value = p.latitude.toFixed(2);
      lon.input.value = p.longitude.toFixed(2);
      results.replaceChildren(note(`Chosen: ${chip.textContent}. Save to use it.`));
    });
    return chip;
  };
  find.addEventListener('click', runSearch);
  search.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runSearch(); } });

  const s = section('weather', 'Weather',
    el('div', { class: 'settings__search' }, search.node, find), results,
    city.node, el('div', { class: 'settings__pair' }, lat.node, lon.node), unit.node);
  s.read = () => {
    const latitude = Number(lat.input.value.replace(',', '.'));
    const longitude = Number(lon.input.value.replace(',', '.'));
    if (!lat.input.value.trim() || !(Math.abs(latitude) <= 90)) throw new Error('Latitude should be a number between -90 and 90.');
    if (!lon.input.value.trim() || !(Math.abs(longitude) <= 180)) throw new Error('Longitude should be a number between -180 and 180.');
    return {
      location: { city: city.input.value.trim() || LOCATION.city, latitude, longitude },
      weather: { temperatureUnit: unit.value },
    };
  };
  return s;
}

/** "North Carolina" → "NC" for US towns, as on the weather card; other places keep the name. */
function stateCode(state) {
  const codes = { Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO', Connecticut: 'CT', Delaware: 'DE', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD', Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY', 'District of Columbia': 'DC' };
  return codes[state] ?? state;
}


/* ---------- Calendars ---------------------------------------------------- */

function calendars() {
  const known = getCalendars();
  const count = Math.max(CALENDAR.feeds.length, ...known.map((c) => c.index + 1), 1);
  const rows = Array.from({ length: count }, (_, i) => {
    const feed = CALENDAR.feeds[i] ?? { label: '', color: COLORS[i % COLORS.length] };
    const icloudName = known.find((c) => c.index === i)?.sourceName;
    const label = field(`Calendar ${i + 1}${icloudName ? ` (iCloud: ${icloudName})` : ''}`,
      { type: 'text', maxlength: 30, placeholder: icloudName || 'Its name from iCloud' }, feed.label);
    const color = choiceGroup('Color', COLORS.map((c) => ({ value: c, label: '', aria: c, color: c, className: 'color-chip' })), feed.color);
    return { label, color, node: el('div', { class: 'settings__calendar' }, label.node, color.node) };
  });
  const s = section('calendars', 'Calendars', ...rows.map((r) => r.node),
    note('In the same order as the links in ICS_URLS. Leave a name empty to use the calendar’s own name. The links themselves are set in Cloudflare (docs/deploy.md).'));
  s.read = () => ({ calendar: { feeds: rows.map((r) => ({ label: r.label.input.value.trim(), color: r.color.value })) } });
  return s;
}


/* ---------- Photos ------------------------------------------------------- */

function photos() {
  const idle = choiceGroup('Start the slideshow after nobody touches the screen for',
    [1, 3, 5, 10, 15, 30].map((m) => ({ value: m, label: `${m} min` })).concat({ value: 0, label: 'Never' }),
    PHOTOS.idleMinutes, (m) => `${m} min`);
  const slide = choiceGroup('Each photo shows for', [8, 12, 20, 30].map((sec) => ({ value: sec, label: `${sec} s` })),
    PHOTOS.slideSeconds, (sec) => `${sec} s`);
  const s = section('photos', 'Photos', idle.node, slide.node,
    note('Photos are added and removed on the Photos screen.'));
  s.read = () => ({ photos: { idleMinutes: idle.value, slideSeconds: slide.value } });
  return s;
}


/* ---------- Night -------------------------------------------------------- */

function night() {
  const enabled = onOff('Night mode', NIGHT.enabled);
  const from = field('Dim from', { type: 'time' }, NIGHT.from);
  const to = field('Until', { type: 'time' }, NIGHT.to);
  const dim = choiceGroup('How dark', [
    { value: 0.3, label: 'A little' }, { value: 0.45, label: 'Medium' }, { value: 0.6, label: 'Dark' }, { value: 0.75, label: 'Very dark' },
  ], NIGHT.dim, (d) => `${Math.round(d * 100)}%`);
  const slideshow = onOff('Photo slideshow at night', NIGHT.slideshow);
  const s = section('night', 'Night', enabled.node, el('div', { class: 'settings__pair' }, from.node, to.node), dim.node, slideshow.node,
    note('At night the colors darken and the screen dims. A tap brightens it for a minute.'));
  s.read = () => {
    if (!TIME_PATTERN.test(from.input.value) || !TIME_PATTERN.test(to.input.value)) throw new Error('Choose both night-mode times.');
    return { night: { enabled: enabled.value, from: from.input.value, to: to.input.value, dim: dim.value, slideshow: slideshow.value } };
  };
  return s;
}
