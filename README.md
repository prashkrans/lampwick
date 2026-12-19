# Lampwick (working name)

A private study and work tracker that runs in your browser.

## Run it
Needs Node.js 20.9 or newer (nodejs.org).

    npm install
    npm run build
    npm start

Then open http://localhost:3000 in Chrome. Keep using the same browser and address: your data is stored there.

While changing code, use `npm run dev` instead. Checks: `npm test` and `npm run typecheck`.

## Versions
Each release is a git tag: `v1`, `v2`, `v3`, `v4`, `v5`, `v6`.

    git tag                 # list versions
    git switch --detach v1  # go back to v1
    git switch main         # return to the newest

After switching, run `npm install && npm run build && npm start`.
Versions share the data in your browser, so save a full backup (Settings → Data) before switching.

## Trying it with made-up data
    npm run demo-data    # writes demo-data.json: a year of records
    npm run build
    npm run demo         # opens on http://localhost:3001

In the demo, restore `demo-data.json` under Settings → Data. Port 3001 has its own storage, so your real records
are not touched.

## Themes and wallpapers
24 themes (`lib/themes.ts`) each set colours, wallpaper, clock, fonts and sound. Four use
[Glisse](https://github.com/0kzh/glisse) Liquid Glass (MIT). Wallpapers are listed by category in `lib/walls.ts`.

## Looks and buttons
13 looks and 11 button styles, chosen separately under Settings → Look (`lib/look.ts`). The default button is
[Glisse](https://github.com/0kzh/glisse)'s Liquid Glass (MIT). Switches and sliders use
[Radix](https://www.radix-ui.com) primitives (MIT).

## 3D (three.js)
Ten games under Breaks (`components/games/`, rules in `lib/games.ts`), a study skyline in Stats and a lamp beside the
timer. [three.js](https://threejs.org) (MIT) is loaded only when one of these is on screen.

## Backups
Settings → Data saves four kinds of file: setup (safe to share), study records, work records and a full
backup with photos and music. Restoring can merge or replace. Nothing is password-protected.

## How it fits together
- `lib/` holds the logic: `timer.ts` (what each button does), `time.ts` and `analytics.ts` (every number),
  `db.ts` (saving in the browser), `backup.ts`, `presets.ts`, `audio.ts` (generated sound).
- `components/` draws the screens. `Scene3D.tsx` is the WebGL art. `app/globals.css` holds styles and animations.

Libraries: Motion (MIT), OGL (Unlicense), Dexie, fflate (MIT). Fonts use the SIL Open Font License and are
served from your computer.

Not built yet: login, online backup and the daily email.
