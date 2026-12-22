/* ==========================================================================
   lib/todos-data.js: the to-do list and its "often added" memory
   --------------------------------------------------------------------------
   No UI: the To Do screen (features/todos.js, todos-add.js) and the Today
   card (features/todos-card.js) read and change the list through these
   functions. Every change is saved immediately and fires the document
   event "portal:todos-updated".

   Every add is also remembered (with a count) so the most-used tasks
   ("Take out bins") can be offered as one-tap "quick add" chips.

   Reads/writes: localStorage
     "portal:todos:v1"        [{ id, text, done, addedAt: ms, doneAt: ms|null }]
     "portal:todo-history:v1" { "<lowercase text>": { text, count, lastAdded: ms } }
   Moves once, then deletes (the list this replaced, and old backups):
     "portal:groceries:v1", "portal:grocery-history:v1"
   Depends on: lib/store.js.
   ========================================================================== */

import { load, save, remove } from './store.js';

const LIST_KEY = 'todos:v1';
const HISTORY_KEY = 'todo-history:v1';
const OLD_LIST_KEY = 'groceries:v1';
const OLD_HISTORY_KEY = 'grocery-history:v1';
const HISTORY_LIMIT = 80;     // remember this many distinct tasks (oldest forgotten first)
export const TEXT_MAX = 60;


/* ---------- Reading ------------------------------------------------------ */

/** All tasks, as saved (oldest first). */
export function getItems() {
  moveOldGroceries();
  const items = load(LIST_KEY, []);
  return Array.isArray(items) ? items.filter((i) => i && typeof i.text === 'string') : [];
}

/** Tasks still to do. */
export function getOpenItems() {
  return getItems().filter((i) => !i.done);
}

/** Every task for the list screen: still to do first (oldest first),
    then done (in the order they were ticked). */
export function getSortedItems() {
  return getItems().sort((a, b) =>
    (a.done - b.done) || (a.done ? a.doneAt - b.doneAt : a.addedAt - b.addedAt));
}

/** Most-used remembered tasks that aren't already waiting on the list.
    With `match`, only those containing that text (suggestions while typing). */
export function getQuickAdds(limit = 16, match = '') {
  const open = new Set(getOpenItems().map((i) => normalize(i.text)));
  const wanted = normalize(match);
  return Object.entries(loadHistory())
    .filter(([key]) => !open.has(key) && key.includes(wanted))
    .sort(([, a], [, b]) => (b.count - a.count) || (b.lastAdded - a.lastAdded))
    .slice(0, limit)
    .map(([key, entry]) => ({ key, ...entry }));
}


/* ---------- Changing ----------------------------------------------------- */

/** Add a task. Returns { result, item } where result is:
    "added"     new on the list
    "restored"  it was done; now on the list again
    "duplicate" already on the list, not done (nothing changes) */
export function addItem(rawText) {
  const text = cleanText(rawText);
  if (!text) return { result: 'empty' };
  const key = normalize(text);
  const items = getItems();
  remember(text);

  const existing = items.find((i) => normalize(i.text) === key);
  if (existing && !existing.done) return finish(items, 'duplicate', existing, false);
  if (existing) {
    Object.assign(existing, { done: false, doneAt: null, addedAt: Date.now() });
    return finish(items, 'restored', existing);
  }

  const item = { id: newId(), text, done: false, addedAt: Date.now(), doneAt: null };
  items.push(item);
  return finish(items, 'added', item);
}

/** Tick or untick a task. */
export function toggleItem(id) {
  const items = getItems();
  const item = items.find((i) => i.id === id);
  if (!item) return;
  item.done = !item.done;
  item.doneAt = item.done ? Date.now() : null;
  finish(items, 'toggled', item);
}

/** Remove every done task. Returns the removed tasks (for "Undo"). */
export function clearDone() {
  const items = getItems();
  finish(items.filter((i) => !i.done), 'cleared', null);
  return items.filter((i) => i.done);
}

/** Undo a clear: put removed tasks back (skipping any re-added since). */
export function putBack(removed) {
  const items = getItems();
  const present = new Set(items.map((i) => normalize(i.text)));
  items.push(...removed.filter((i) => !present.has(normalize(i.text))));
  finish(items, 'restored', null);
}

/** Stop offering a task as a quick-add chip. */
export function forgetQuickAdd(key) {
  const history = loadHistory();
  delete history[key];
  save(HISTORY_KEY, history);
  notify();
}


/* ---------- Helpers ------------------------------------------------------ */

/** The To Do list replaced a grocery list. Its items and quick-add memory
    become tasks the first time the list is read (categories are dropped),
    then the old keys go. Restoring an older backup brings the old keys
    back, so this also runs after a restore. */
function moveOldGroceries() {
  const oldItems = load(OLD_LIST_KEY, null);
  const oldHistory = load(OLD_HISTORY_KEY, null);
  if (oldItems === null && oldHistory === null) return;

  if (load(LIST_KEY, null) === null && Array.isArray(oldItems)) {
    save(LIST_KEY, oldItems
      .filter((i) => i && typeof i.text === 'string')
      .map(({ id, text, done, addedAt, doneAt }) => ({
        id: id ?? newId(), text, done: Boolean(done), addedAt: addedAt ?? Date.now(), doneAt: done ? doneAt ?? Date.now() : null,
      })));
  }
  if (load(HISTORY_KEY, null) === null && oldHistory && typeof oldHistory === 'object') {
    save(HISTORY_KEY, Object.fromEntries(Object.entries(oldHistory)
      .map(([key, { text, count, lastAdded }]) => [key, { text, count, lastAdded }])));
  }
  remove(OLD_LIST_KEY);
  remove(OLD_HISTORY_KEY);
}

function finish(items, result, item, changed = true) {
  if (changed) save(LIST_KEY, items);
  notify();
  return { result, item };
}

function notify() {
  document.dispatchEvent(new CustomEvent('portal:todos-updated'));
}

function loadHistory() {
  moveOldGroceries();
  const history = load(HISTORY_KEY, {});
  return history && typeof history === 'object' ? history : {};
}

function remember(text) {
  const history = loadHistory();
  const key = normalize(text);
  const entry = history[key] ?? { count: 0 };
  history[key] = { text, count: entry.count + 1, lastAdded: Date.now() };

  // Keep the memory small: forget the least recently added tasks.
  const keys = Object.keys(history);
  if (keys.length > HISTORY_LIMIT) {
    keys.sort((a, b) => history[a].lastAdded - history[b].lastAdded)
      .slice(0, keys.length - HISTORY_LIMIT)
      .forEach((k) => delete history[k]);
  }
  save(HISTORY_KEY, history);
}

/** "  take out   bins " → "Take out bins" (first letter capitalized, spaces tidied). */
function cleanText(text) {
  const t = String(text ?? '').trim().replace(/\s+/g, ' ').slice(0, TEXT_MAX);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Matching key: lowercase, single spaces. "Bins " and "bins" are the same task. */
function normalize(text) {
  return String(text ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** crypto.randomUUID only exists on HTTPS, so fall back on plain HTTP (local dev). */
function newId() {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
