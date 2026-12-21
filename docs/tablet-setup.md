# Put it on the wall: tablet setup

How to turn a tablet into a kitchen display that runs The Portal day and night:
- installed as a full-screen app
- locked to that app
- never sleeping
- with its battery cared for

First deploy the app ([deploy.md](deploy.md)) and have its `https://` address ready.

> Menu names change between iPadOS and Android versions. These match late 2026;
> if one differs, look for the closest match, or search in Settings.

## What the app does by itself

You don't need to set these up; they're built in. Times are set in `js/config.js`.

| | |
|---|---|
| **Night mode** | From 22:00 to 06:00 (`NIGHT`), the colors darken and the screen dims. A tap brightens it for a minute. The photo slideshow stays off at night. |
| **Keep awake** | It asks the browser to keep the screen on while the app is open. Not every browser allows this, so also use the device settings below. |
| **Nightly reload** | At 03:00 (`UPKEEP.reloadAt`) it reloads itself to stay fresh. It waits while a timer is running or an editor is open, and skips the reload if the site can't be reached. |
| **Offline** | If the Wi-Fi drops, the app still opens and runs. The calendar and weather show their last saved copy until the connection comes back. |

---

## iPad

### 1. Add it to the Home Screen
1. Open **Safari** and go to your `https://…pages.dev` address.
2. Tap **Share** (the square with an arrow) → **Add to Home Screen**.
3. Name it "Portal". If you see an **Open as Web App** switch, leave it **on**.
   Tap **Add**.
4. Open it **from the Home Screen icon**. It opens full-screen, without
   Safari's address bar.
5. If you use Cloudflare Access, sign in **inside the app**: the Home Screen app
   keeps its own data, separate from Safari's.
6. Add your photos (Photos seal → **Add photos**). Hold the title for a second
   to open **Settings** (town, night hours and more).
7. Save a backup now and then: **Settings → Backup → Save a backup →
   Save to Files**.

> **Don't remove the icon.** On iPad, deleting the Home Screen icon also deletes
> the app's data: grocery list, countdowns and photos.

### 2. Never auto-lock
**Settings → Display & Brightness → Auto-Lock → Never.**

### 3. Lock it to the app with Guided Access
Guided Access keeps the iPad on The Portal, so no one can swipe into other apps.

1. **Settings → Accessibility → Guided Access**: turn it **on**.
2. **Passcode Settings → Set Guided Access Passcode**. Choose a code the adults know.
3. **Display Auto-Lock → Never**. Guided Access has its own setting, and it
   wins while a session is running.
4. Open The Portal, then **triple-click the top button** (or the Home button
   on iPads that have one).
5. Tap **Options**:
   - Leave **Touch** on.
   - Turn **Top Button** (Sleep/Wake) **off**, so it can't be put to sleep by accident.
   - Leave **Volume Buttons** on, so you can turn the timer chime up.
   - Leave **Time Limit** off.
6. Tap **Start**.

**To get out:** triple-click the top (or Home) button and enter the passcode.

### 4. Other iPad settings
- **Sound:** turn the volume up and test the kitchen timer. The chime is quieter
  than an alarm clock. Turn off **Silent Mode** in Control Center if it's on.
- **Notifications:** turn on a **Do Not Disturb** Focus that's always on, so
  banners don't cover the screen.
- **Software updates:** **Settings → General → Software Update → Automatic
  Updates**. Turn off automatic **installing**. An update restarts the iPad, and
  after a restart it doesn't reopen The Portal or restart Guided Access by itself.
  Install updates yourself, then reopen the app and start Guided Access.
- **Brightness:** the app can't change the iPad's real screen brightness; night
  mode dims what's drawn instead. For a darker screen at night, try a
  **Shortcuts** automation:
  1. **Automation → Time of Day** at 22:00, with the action **Set Brightness** to 10%.
  2. Choose **Run Immediately**.
  3. Make a second automation at 06:00 that sets it back.

  Test it: an automation may not run while Guided Access is on.

### 5. Battery
If your iPad has it, open **Settings → Battery → Battery Health** (or
**Charging Optimization**) and turn on **80% Limit**. A tablet that sits at 100%
day and night wears its battery out faster. If your model doesn't have the
option, see "Charging" below.

---

## Android: Fully Kiosk Browser

[Fully Kiosk Browser](https://www.fully-kiosk.com) is a browser built for wall
tablets. The free version is enough to show the app full-screen and keep the
screen on. The **PLUS** license (one-time, about €8.90 / US$10.99 per device in
late 2026) adds:
- **Kiosk Mode**, which locks the tablet to the app
- scheduled sleep and wake

### 1. Install and point it at the app
1. Install **Fully Kiosk Browser** from the Play Store and open it.
2. Open its settings: **swipe in from the left edge** → **Settings**.
3. **Web Content Settings → Start URL**: your `https://…pages.dev` address.
4. If you use Cloudflare Access, sign in once; Fully keeps you signed in.

### 2. Settings to change
Setting names move between Fully versions. If one isn't where it's listed
here, look through the other sections.

- **Keep Screen On**: on.
- **Launch on Boot**: on, so it comes back after a power cut or restart.
- **Fullscreen mode** (hide the status and navigation bars): on.
- **Screensaver**: off. The app has its own photo slideshow.
- **Power Settings → Schedule Wakeup and Sleep**: leave it **off**. When the
  screen is off, Android pauses the page, so the clock, timer and 3:00 reload
  stop. The app dims itself at night instead.
- **Daily reload** (any "auto reload" timer): off. The app reloads itself at 3:00.
- **Advanced Web Settings → Enable JavaScript Interface**: optional. Turn it on
  to let night mode lower the screen's **real** brightness (`NIGHT.backlight` in
  `config.js`). Fully warns this is less secure. That's fine for your own site,
  but if there's a URL whitelist option, limit it to your address.

### 3. Lock it (PLUS)
**Settings → Kiosk Mode**: enable it and set a **Kiosk PIN**. Fully asks to become
the default **Home** app; allow it. Fully's kiosk-mode help page shows how to
get out (a swipe or tap pattern, then the PIN).

### 4. Android settings
- **Battery:** turn on battery protection if your tablet has it. It's often under
  **Settings → Battery** and called "Protect battery", "Charging optimization"
  or "80% limit".
- **Stay awake (backup):** **Settings → About tablet** → tap **Build number** 7
  times → **Developer options → Stay awake** (keeps the screen on while charging).
- **Notifications and updates:** silence notifications and turn off automatic
  system updates, for the same reasons as on iPad.

---

## Wall mounting

- **Height:** center the screen at about eye level, roughly 145–160 cm
  (57–63 in) from the floor. That's easy to read across the room and to tap.
- **Placement:** away from the stove, kettle and dishwasher vent (heat and steam
  shorten battery life), and out of direct sun (glare and heat).
- **Mounts:**
  - **Frame or flush mounts:** the tablet sits in a slim frame on the wall, and
    the screws stay hidden.
  - **Magnetic mounts:** easy to lift the tablet off.
  - **Small VESA arms:** can tilt the screen.

  Leave the camera and charging port reachable, and leave a little air gap
  behind the tablet.
- **Test first:** run it on a stand for a few days before you drill.

## Charging

- **Use the charger that came with the tablet** (or a good 20 W or higher
  USB-C one), and a **right-angle cable**, so the plug doesn't stick out from a
  flush mount.
- **Hiding the cable:**
  - **Easy:** a paintable **cable raceway** down the wall to an outlet.
  - **Neat:** a **recessed in-wall power kit**, with an outlet behind the tablet
    and a low-voltage pass-through. Don't run a normal extension or USB cable
    inside the wall. In-wall kits are made for this, and an electrician can fit
    one in under an hour.
- **Battery care:** a tablet that's always plugged in should stop charging
  around 80%. Use the **80% limit** above if it has one. If it doesn't, a
  **smart plug** on a schedule can switch charging off for a few hours a day.
  Check that the battery doesn't run low in that time.
- **Check now and then:** if the tablet feels hot behind the mount, or the
  screen starts to lift or bulge, **unplug it and take it down**. That's a
  swelling battery.

## Quick checklist

- [ ] Installed from the `https://` address and opened from the home-screen icon
- [ ] Signed in (if you use Cloudflare Access), location set, photos added
- [ ] Auto-Lock off; Guided Access or Kiosk Mode on, with a passcode or PIN the adults know
- [ ] Volume up; timer chime tested
- [ ] Notifications silenced; automatic updates off
- [ ] Charge limit on (or a smart plug schedule)
- [ ] Ran a full day and night on a stand before mounting
