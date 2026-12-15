/* ==========================================================================
   functions/api/calendar.js: Cloudflare Pages Function, GET /api/calendar
   --------------------------------------------------------------------------
   Why this exists: iCloud's published calendars (.ics) don't allow
   browser requests from other sites (no CORS headers), so the app can't
   fetch them directly. This function fetches them on Cloudflare's side
   and hands them to the app in one response.

   Where the calendars come from: the ICS_URLS environment variable, set
   in the Cloudflare dashboard (or in .dev.vars for local testing). It holds
   one or more public calendar links separated by commas; webcal:// links
   are fine. The URLs never appear in the code or in the response, and the
   app can't ask for any other URL, so this isn't an open proxy.

   Response (JSON):
     {
       fetchedAt: "2026-12-15T16:30:00.000Z",
       calendars: [
         { index: 0, ok: true,  ics: "BEGIN:VCALENDAR…" },
         { index: 1, ok: false, error: "HTTP 404" }
       ]
     }
   Calendars stay in ICS_URLS order, so the app can give each one its own
   color (see CALENDAR.feeds in js/config.js). If one feed fails, the others
   still come through.

   Caching: each feed is cached at Cloudflare's edge for 10 minutes, so
   iCloud is asked at most ~6 times an hour no matter how often the app polls.
   ========================================================================== */

const EDGE_CACHE_SECONDS = 600;
const FETCH_TIMEOUT_MS = 10_000;

export async function onRequestGet({ env }) {
  const urls = (env.ICS_URLS || '')
    .split(/[\s,]+/)                                   // commas and/or whitespace
    .filter(Boolean)
    .map((url) => url.replace(/^webcal:\/\//i, 'https://'));

  if (urls.length === 0) {
    return json({ error: 'not-configured', message: 'ICS_URLS is not set.' }, 503);
  }

  const calendars = await Promise.all(urls.map(fetchCalendar));
  return json({ fetchedAt: new Date().toISOString(), calendars });
}

async function fetchCalendar(url, index) {
  try {
    const res = await fetch(url, {
      headers: { Accept: 'text/calendar, */*' },
      cf: { cacheTtl: EDGE_CACHE_SECONDS, cacheEverything: true },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const ics = await res.text();
    if (!ics.includes('BEGIN:VCALENDAR')) throw new Error('not an iCalendar file');
    return { index, ok: true, ics };
  } catch (err) {
    // Never echo the URL back: it's the secret that grants access to the calendar.
    const error = err?.name === 'TimeoutError' ? 'timed out' : String(err?.message || err);
    return { index, ok: false, error };
  }
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',   // the app decides when to refresh
    },
  });
}
