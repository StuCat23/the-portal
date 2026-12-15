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
