/* ==========================================================================
   lib/store.js: small wrapper around localStorage
   --------------------------------------------------------------------------
   Every key is stored as "portal:<key>", for example
   load('weather-cache:v1') reads "portal:weather-cache:v1". Values are
   JSON. Bump the version in a key when its data shape changes, so old
   data is simply ignored.

   Never throws: if storage is full, disabled or holds corrupt JSON, load()
   returns the fallback and save() returns false.

   Reads/writes: localStorage (portal:*).  Depends on: nothing.
   ========================================================================== */

const PREFIX = 'portal:';

export function load(key, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (err) {
    console.warn(`[portal] could not read "${key}" from storage:`, err);
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`[portal] could not save "${key}" to storage:`, err);
    return false;
  }
}

export function remove(key) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch { /* storage disabled: nothing to remove */ }
}

/** Every key this app has stored, without the "portal:" prefix. */
export function listKeys() {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).map((k) => k.slice(PREFIX.length));
  } catch {
    return [];
  }
}
