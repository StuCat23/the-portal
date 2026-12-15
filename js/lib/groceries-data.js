/* ==========================================================================
   lib/groceries-data.js: the grocery list and its "frequently added" memory
   --------------------------------------------------------------------------
   No UI: the Groceries screen (features/groceries.js, groceries-add.js) and
   the Today card (features/groceries-card.js) read and change the list
   through these functions. Every change is saved immediately and fires
   the document event "portal:groceries-updated".

   Categories are fixed and listed in shop-walk order (CATEGORIES below).
   When adding, the category is guessed: first from what this item was
   filed under last time, then from a small word list, else "Other".

   Every add is also remembered (with a count) so the most-used items can
   be offered as one-tap "quick add" chips.

   Reads/writes: localStorage
     "portal:groceries:v1"       [{ id, text, category, done, addedAt: ms, doneAt: ms|null }]
     "portal:grocery-history:v1" { "<lowercase name>": { text, category, count, lastAdded: ms } }
   Depends on: lib/store.js.
   ========================================================================== */

import { load, save } from './store.js';

const LIST_KEY = 'groceries:v1';
const HISTORY_KEY = 'grocery-history:v1';
const HISTORY_LIMIT = 80;     // remember this many distinct items (oldest forgotten first)
export const TEXT_MAX = 60;

/** Shop-walk order. Change labels or emoji freely; keep the ids. */
export const CATEGORIES = [
  { id: 'produce',   label: 'Produce',   emoji: '🥕' },
  { id: 'dairy',     label: 'Dairy',     emoji: '🥛' },
  { id: 'meat',      label: 'Meat',      emoji: '🍗' },
  { id: 'pantry',    label: 'Pantry',    emoji: '🥫' },
  { id: 'frozen',    label: 'Frozen',    emoji: '🧊' },
  { id: 'household', label: 'Household', emoji: '🧻' },
  { id: 'other',     label: 'Other',     emoji: '🛒' },
];
const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

/** Starter word list for guessing a category. Matching is by whole word,
    so "pineapple" won't match "apple". Add your own words freely. */
const KEYWORDS = {
  produce: 'apple apples banana bananas berries strawberries blueberries raspberries grapes lemon lemons lime limes orange oranges avocado avocados tomato tomatoes potato potatoes onion onions garlic lettuce spinach kale carrot carrots celery cucumber cucumbers pepper peppers broccoli cauliflower mushrooms zucchini herbs cilantro parsley basil ginger fruit salad squash pears peaches melon watermelon cabbage beets asparagus scallions',
  dairy: 'milk cheese butter yogurt yoghurt cream eggs egg cheddar mozzarella parmesan feta cottage creamer',
  meat: 'chicken beef pork bacon sausage sausages turkey ham steak mince salmon fish shrimp prawns lamb deli hotdogs meatballs tuna',
  pantry: 'bread loaf rolls buns baguette rice pasta noodles flour sugar oil vinegar cereal oats oatmeal coffee tea beans lentils sauce salt spices honey jam jelly crackers chips snacks soup nuts tortillas ketchup mustard mayo syrup bagels granola peanut',
  frozen: 'frozen ice icecream popsicles waffles',
  household: 'paper towels toilet tissue tissues soap detergent dishwasher sponge sponges bags foil wrap batteries bulb bulbs shampoo conditioner toothpaste cleaner bleach wipes napkins diapers',
};
/** Phrases checked before single words, so "ice cream" isn't filed as dairy. */
const PHRASES = {
  'ice cream': 'frozen', 'frozen': 'frozen', 'sour cream': 'dairy', 'cream cheese': 'dairy',
  'peanut butter': 'pantry', 'ground beef': 'meat', 'chicken stock': 'pantry', 'chicken broth': 'pantry',
  'paper towels': 'household', 'toilet paper': 'household', 'trash bags': 'household',
  'bin bags': 'household', 'dish soap': 'household', 'hand soap': 'household',
};
const KEYWORD_INDEX = new Map(
  Object.entries(KEYWORDS).flatMap(([category, words]) => words.split(' ').map((w) => [w, category])),
);


/* ---------- Reading ------------------------------------------------------ */

/** All items, as saved (oldest first). */
export function getItems() {
  const items = load(LIST_KEY, []);
  return Array.isArray(items) ? items.filter((i) => i && typeof i.text === 'string') : [];
}

/** Items to buy (not yet checked). */
export function getOpenItems() {
  return getItems().filter((i) => !i.done);
}

/** Items grouped by category in shop-walk order, skipping empty groups:
    [{ category, items }]. Within a group: unchecked first (oldest first),
    then checked (in the order they were ticked). */
export function getGroups() {
  const items = getItems();
  return CATEGORIES
    .map((category) => ({
      category,
      items: items
        .filter((i) => (CATEGORY_IDS.includes(i.category) ? i.category : 'other') === category.id)
        .sort((a, b) => (a.done - b.done) || (a.done ? a.doneAt - b.doneAt : a.addedAt - b.addedAt)),
    }))
    .filter((group) => group.items.length > 0);
}

/** The best guess for an item's category. */
export function guessCategory(text) {
  const key = normalize(text);
  if (!key) return 'other';
  const remembered = loadHistory()[key];
  if (remembered && CATEGORY_IDS.includes(remembered.category)) return remembered.category;
  for (const [phrase, category] of Object.entries(PHRASES)) {
    if (` ${key} `.includes(` ${phrase} `)) return category;
  }
  // Last word first: in "chocolate milk" the milk decides.
  for (const word of key.split(/[^a-z]+/).reverse()) {
    if (KEYWORD_INDEX.has(word)) return KEYWORD_INDEX.get(word);
  }
  return 'other';
}

/** Most-used remembered items that aren't already waiting on the list.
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

/** Add an item. Returns { result, item } where result is:
    "added"     new on the list
    "restored"  it was checked off; now unchecked again
    "duplicate" already on the list, unchecked (nothing changes) */
export function addItem(rawText, category) {
  const text = cleanText(rawText);
  if (!text) return { result: 'empty' };
  const cat = CATEGORY_IDS.includes(category) ? category : guessCategory(text);
  const key = normalize(text);
  const items = getItems();
  remember(text, cat);

  const existing = items.find((i) => normalize(i.text) === key);
  if (existing && !existing.done) return finish(items, 'duplicate', existing, false);
  if (existing) {
    Object.assign(existing, { done: false, doneAt: null, category: cat, addedAt: Date.now() });
    return finish(items, 'restored', existing);
  }

  const item = { id: newId(), text, category: cat, done: false, addedAt: Date.now(), doneAt: null };
  items.push(item);
  return finish(items, 'added', item);
}

/** Check or uncheck an item. */
export function toggleItem(id) {
  const items = getItems();
  const item = items.find((i) => i.id === id);
  if (!item) return;
  item.done = !item.done;
  item.doneAt = item.done ? Date.now() : null;
  finish(items, 'toggled', item);
}

/** Remove every checked item. Returns the removed items (for "Undo"). */
export function clearChecked() {
  const items = getItems();
  finish(items.filter((i) => !i.done), 'cleared', null);
  return items.filter((i) => i.done);
}

/** Undo a clear: put removed items back (skipping any re-added since). */
export function putBack(removed) {
  const items = getItems();
  const present = new Set(items.map((i) => normalize(i.text)));
  items.push(...removed.filter((i) => !present.has(normalize(i.text))));
  finish(items, 'restored', null);
}

/** Stop offering an item as a quick-add chip. */
export function forgetQuickAdd(key) {
  const history = loadHistory();
  delete history[key];
  save(HISTORY_KEY, history);
  notify();
}


/* ---------- Helpers ------------------------------------------------------ */

function finish(items, result, item, changed = true) {
  if (changed) save(LIST_KEY, items);
  notify();
  return { result, item };
}

function notify() {
  document.dispatchEvent(new CustomEvent('portal:groceries-updated'));
}

function loadHistory() {
  const history = load(HISTORY_KEY, {});
  return history && typeof history === 'object' ? history : {};
}

function remember(text, category) {
  const history = loadHistory();
  const key = normalize(text);
  const entry = history[key] ?? { count: 0 };
  history[key] = { text, category, count: entry.count + 1, lastAdded: Date.now() };

  // Keep the memory small: forget the least recently added items.
  const keys = Object.keys(history);
  if (keys.length > HISTORY_LIMIT) {
    keys.sort((a, b) => history[a].lastAdded - history[b].lastAdded)
      .slice(0, keys.length - HISTORY_LIMIT)
      .forEach((k) => delete history[k]);
  }
  save(HISTORY_KEY, history);
}

/** "  sourdough   loaf " → "Sourdough loaf" (first letter capitalized, spaces tidied). */
function cleanText(text) {
  const t = String(text ?? '').trim().replace(/\s+/g, ' ').slice(0, TEXT_MAX);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Matching key: lowercase, single spaces. "Milk " and "milk" are the same item. */
function normalize(text) {
  return String(text ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** crypto.randomUUID only exists on HTTPS, so fall back on plain HTTP (local dev). */
function newId() {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
