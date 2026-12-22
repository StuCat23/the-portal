/* ==========================================================================
   router.js: hash-based routing between views
   --------------------------------------------------------------------------
   The URL hash names the visible view: #today, #todos, #calendar, #photos.
   Each view is an element with data-route="NAME" (id "view-NAME"). Nav links
   with a matching data-route get the .is-active class. A view without its
   own seal can light up another one with data-nav, e.g. the week view
   (#calendar) has data-nav="today".

   Features can register for a view (see app.js) to be told when it appears
   (onShow) or disappears (onHide), so hidden views can pause their timers.

   Reads/writes: nothing.  Depends on: index.html markup only.
   ========================================================================== */

const DEFAULT_ROUTE = 'today';

const viewHooks = new Map();   // route name -> [feature modules]
let currentRoute = null;

/** Called by app.js for features that belong to a view. */
export function registerView(route, mod) {
  if (!viewHooks.has(route)) viewHooks.set(route, []);
  viewHooks.get(route).push(mod);
}

export function startRouter() {
  window.addEventListener('hashchange', showRouteFromHash);
  showRouteFromHash();
}

function showRouteFromHash() {
  const route = location.hash.slice(1) || DEFAULT_ROUTE;
  const views = document.querySelectorAll('.view[data-route]');
  const target = [...views].find((v) => v.dataset.route === route);

  // Unknown hash: quietly go home instead of showing a blank screen.
  if (!target) {
    location.replace(`#${DEFAULT_ROUTE}`);
    return;
  }
  if (route === currentRoute) return;

  callHooks(currentRoute, 'onHide');

  views.forEach((v) => { v.hidden = v !== target; });

  const navRoute = target.dataset.nav || route;
  document.querySelectorAll('.nav__item[data-route]').forEach((link) => {
    const active = link.dataset.route === navRoute;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  currentRoute = route;
  callHooks(route, 'onShow');
}

function callHooks(route, hookName) {
  for (const mod of viewHooks.get(route) ?? []) {
    try {
      mod[hookName]?.();
    } catch (err) {
      console.error(`[portal] ${hookName} failed for view "${route}":`, err);
    }
  }
}
