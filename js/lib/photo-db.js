/* ==========================================================================
   lib/photo-db.js: photos stored on the tablet (IndexedDB)
   --------------------------------------------------------------------------
   Photos are too big for localStorage, so they live in IndexedDB as Blobs.
   Each record holds the screen-sized photo and a small thumbnail, so the
   grid never has to load full-size images.

   Blobs read back from IndexedDB are handles to data on disk; nothing is
   decoded until a Blob is turned into an object URL and shown in an <img>.
   Whoever creates an object URL must revoke it (URL.revokeObjectURL) when
   the image is no longer shown.

   Every change fires the document event "portal:photos-updated".

   Reads/writes: IndexedDB database "portal-photos", store "photos":
     { id, blob, thumb, width, height, addedAt: ms }
   Depends on: nothing.
   ========================================================================== */

const DB_NAME = 'portal-photos';
const DB_VERSION = 1;
const STORE = 'photos';

let dbPromise = null;

/** Open (and on first use, create) the database. Reused after the first call. */
function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => {
      const db = request.result;
      // If another tab upgrades the database, step aside instead of blocking it.
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    request.onerror = () => { dbPromise = null; reject(request.error); };
  });
  return dbPromise;
}

/** Run one request in a transaction and resolve with its result once committed. */
async function run(mode, makeRequest) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = makeRequest(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function notify() {
  document.dispatchEvent(new CustomEvent('portal:photos-updated'));
}


/* ---------- Reading ------------------------------------------------------ */

/** All photo ids, oldest first (ids start with the time they were added). */
export async function listIds() {
  const ids = await run('readonly', (store) => store.getAllKeys());
  return ids.map(String).sort();
}

/** Every record's details and thumbnail, oldest first (the full photo is left out). */
export async function listThumbs() {
  const records = await run('readonly', (store) => store.getAll());
  return records
    .sort((a, b) => a.addedAt - b.addedAt)
    .map(({ id, thumb, width, height, addedAt, blob }) => ({ id, thumb, width, height, addedAt, size: blob.size + thumb.size }));
}

/** One full record, or undefined if it was deleted. */
export function getPhoto(id) {
  return run('readonly', (store) => store.get(id));
}


/* ---------- Changing ----------------------------------------------------- */

/** Save a resized photo: { blob, thumb, width, height }. Returns the new id. */
export async function addPhoto({ blob, thumb, width, height }) {
  const addedAt = Date.now();
  // Time first so ids sort in upload order; the random tail keeps them unique.
  const id = `${addedAt.toString(36).padStart(9, '0')}-${Math.random().toString(36).slice(2, 8)}`;
  await run('readwrite', (store) => store.add({ id, blob, thumb, width, height, addedAt }));
  notify();
  return id;
}

export async function deletePhoto(id) {
  await run('readwrite', (store) => store.delete(id));
  notify();
}

/** Delete every photo (used when restoring a backup). */
export async function clearPhotos() {
  await run('readwrite', (store) => store.clear());
  notify();
}

/** Put back a photo record from a backup, keeping its id and date. Doesn't notify: call after the last one. */
export async function putPhoto({ id, blob, thumb, width, height, addedAt }) {
  await run('readwrite', (store) => store.put({ id, blob, thumb, width, height, addedAt }));
}
