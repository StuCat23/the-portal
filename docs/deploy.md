# Deploy to Cloudflare Pages

This puts The Portal on the internet at `https://<your-project>.pages.dev`, with
the calendar helper (`functions/api/calendar.js`) running beside it. It's free:
the app is a handful of static files, and the calendar helper runs about 100
times a day, far below the free limits.

You need:
- the project on **GitHub** (it already is if you've been pushing to `main`);
- a free **Cloudflare account** ([dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up));
- your **iCloud calendar link(s)** (README → Calendar setup → step 1).

> Cloudflare renames menus from time to time. These steps match the dashboard
> as of December 2026. If a label differs, look for the closest match.

---

## 1. Create the Pages project

1. In the Cloudflare dashboard, open **Workers & Pages** in the left sidebar.
2. Click **Create application**.
3. Cloudflare now suggests **Workers** first. This project is a **Pages**
   project (it uses the `functions/` folder), so look at the bottom of that page
   for the **Pages** option (**"Looking to deploy Pages? Get started"** or
   **Continue to Pages**) and click it.
4. Choose **Import an existing Git repository**, then **GitHub**.
5. The first time, GitHub asks you to install the Cloudflare app. You can allow
   it for **only this repository**.
6. Pick the repository and click **Begin setup**.

## 2. Build settings

There is nothing to build: the files in the repository are the site.

| Field | Enter |
|---|---|
| **Project name** | e.g. `our-portal`. It becomes `our-portal.pages.dev`, so pick something not easy to guess. |
| **Production branch** | `main` |
| **Framework preset** | **None** |
| **Build command** | leave **empty** |
| **Build output directory** | leave **empty**. If the form insists on a value, enter `/` (the top of the repository). |
| **Root directory (advanced)** | leave **empty** |

You can add the calendar secret here under **Environment variables**, but it's
easier to do it in step 4 and check it then. Click **Save and Deploy**.

It takes about a minute. When it says **Success**, open the `*.pages.dev`
address. The app should appear. The Events card will say "No calendar connected
yet": that's expected.

## 3. Lock it down with Cloudflare Access (recommended)

Without this, anyone who finds the address can see your calendar, because
`/api/calendar` serves it. Access adds a sign-in page: family members type
their email address and get a one-time code. No passwords to manage.

1. In the dashboard, open **Zero Trust** (the first time, it asks you to choose
   a team name and the **Free** plan; a card may be requested, but you aren't charged).
2. Go to **Access → Applications → Add an application → Self-hosted**.
3. **Application name:** "The Portal". **Domain:** your `our-portal.pages.dev`
   address (no path).
4. **Session duration:** the longest option (e.g. **1 month**). The tablet has to
   sign in again each time it runs out (see "Sign-in expired" below).
5. Add a policy: **Action: Allow**, **Include → Emails**, and list the family's
   email addresses.
6. **Login method:** One-time PIN (the default). Save.

Open the site in a private browser window to check: you should see the
Cloudflare sign-in page first.

## 4. Add the calendar links

1. In **Workers & Pages**, open your project, then **Settings → Variables and Secrets**.
2. Click **Add**.
   - **Type:** **Secret** (encrypted; nobody can read it back, including you).
   - **Variable name:** `ICS_URLS`
   - **Value:** your link(s), separated by commas, **without quotes**:
     ```
     webcal://p52-caldav.icloud.com/published/2/AAAA…,webcal://p52-caldav.icloud.com/published/2/BBBB…
     ```
     (In `.dev.vars` the value has quotes around it; in the dashboard it doesn't.)
3. Save it for **Production**. Preview deployments only need it if you use
   other branches.

## 5. Redeploy so the secret takes effect

Secrets reach the site with the **next deployment**:

- Open **Deployments**, find the latest **Production** deployment, open its
  **⋯** menu and choose **Retry deployment**; or
- push any commit to `main`.

Then open `https://our-portal.pages.dev/api/calendar` (sign in if asked). Each
calendar should show `"ok": true`. Open the app: today's events appear on the
Events card within a few seconds.

## 6. Install it on the tablet

Follow [tablet-setup.md](tablet-setup.md). Always install from the
`https://…pages.dev` address, not the local `http://192.168…` one: offline
mode, keep-awake and the home-screen app all need HTTPS.

## 7. A custom domain (optional)

**Workers & Pages → your project → Custom domains → Set up a custom domain**,
enter e.g. `portal.yourname.com`, then **Continue**. If the domain's DNS is on
Cloudflare, it's set up for you; otherwise add the `CNAME` record it shows at
your DNS provider. Add the new domain to your Access application too (step 3).

---

## Updating the app later

Push to `main` and Cloudflare deploys it within a minute or two. The tablet
picks up the new version the next time the app loads: at the 3:00 reload
each night, or straight away if you close and reopen the app.

The app always asks the network first and only uses its saved copy
when offline, so there's no stale version to clear. If you add a new file
to the app, add it to `SHELL_FILES` in `sw.js` so it's saved for offline use
from the start.

## Troubleshooting

| You see | What to do |
|---|---|
| The build fails with "Output directory not found" | Set **Build output directory** to `/` (Settings → Build), then retry the deployment. |
| `/api/calendar` shows the app page instead of JSON | The function wasn't deployed. Check that `functions/api/calendar.js` is in the repository and **Root directory** is empty. |
| `{"error":"not-configured"}` | `ICS_URLS` isn't set for Production, or you haven't redeployed since adding it. |
| `"ok": false, "error": "HTTP 404"` for one calendar | That link is wrong or the calendar is no longer public. Copy it again from iCloud. |
| "Sign-in expired" on the Events card (a burgundy tag) | The Cloudflare Access session ran out. Tap the Events card: the app reloads and shows the sign-in page. Enter the code from your email. The rest of the app keeps working meanwhile. |
| The tablet shows the Cloudflare sign-in page in the morning | Someone reloaded it after the session ran out. Sign in. (The nightly reload itself waits rather than reload into a sign-in page.) |
