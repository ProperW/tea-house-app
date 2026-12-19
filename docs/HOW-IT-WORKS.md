# How Tea House works (for you, or anyone helping you later)

This page explains the whole system in plain words, what can go wrong over the years, and
how each problem is caught and fixed. You shouldn't need it day to day: the app's
**Settings → Everything OK?** panel and **Help & fixes** cover the usual things.

## The three parts

```
  your phone / computer                         GitHub (free)
 ┌────────────────────────┐   GitHub key    ┌──────────────────────────────────────────┐
 │ Tea House app          │ ──────────────▶ │ private repo: Tea-House-Maintenance-...  │
 │ (web page from this    │   reads/writes  │   data/house.json   ← all your data      │
 │  public repo, via      │                 │   data/push.json    ← devices to notify  │
 │  GitHub Pages)         │                 │   data/reminder-state.json ← robot's log │
 │ keeps its own copy,    │                 │   .github/workflows/reminders.yml        │
 │ works offline          │                 │   bot/  ← the reminder robot             │
 └────────────────────────┘                 └──────────────────┬───────────────────────┘
            ▲                                                  │ every hour, 5 AM–10 PM
            │      phone notification (Apple / Google push)    │ Pacific: "is it time?"
            └──────────────────────────────────────────────────┘
```

1. **The app** is this public repo, served by GitHub Pages. Plain HTML, CSS and JavaScript,
   no build step and nothing fetched from other websites. It keeps a copy of your data on
   each device, so it opens and works with no internet; changes sync when you're back online.
2. **Your data** is one file in your private repo. Every change is a commit, so GitHub
   keeps every version forever. The app can show and restore any of them.
3. **The reminder robot** is a GitHub Action in the private repo. It runs hourly, and when
   the reminder time you chose comes around it sends one notification (standard Web Push,
   signed with a key stored in `data/push.json`). It uses only Node.js, which GitHub's
   machines come with: no packages to download.

## What could break over the years, and what happens

| Risk | What catches it | What you do |
| --- | --- | --- |
| The GitHub key expires or is revoked | The app sees GitHub refuse it, shows a red banner, keeps your changes on the device | Tap **Fix it**, make a new key (the link pre-fills everything; choose *No expiration*), paste it. Repeat on each device. |
| The key is close to expiring (if it has a date) | Warning 30 days ahead | Same as above, before it stops |
| GitHub pauses the robot | The app notices and switches it back on by itself | Nothing |
| The robot is switched off by hand | Red banner | Tap **Turn it on** |
| A robot run fails | GitHub emails you; the app shows a red banner with the reason and a link | Read the reason; most often it's a damaged data file (next row) |
| No reminder at the expected time | Warning banner (GitHub sometimes skips a run; it catches up) | Nothing, unless it keeps happening |
| The data file gets damaged (e.g. a bad hand edit on GitHub) | Syncing pauses, nothing is overwritten, red banner | **Earlier versions** → pick the last good one → Restore, or **Use this device's copy** |
| You delete or change something by mistake | — | **Undo** right away, or **Earlier versions** any time later |
| A phone stops getting notifications (iPhone resets them, address goes dead) | The robot removes dead addresses; the app re-enables notifications by itself next time it opens (it only acts if you had them on and permission is still given) | Nothing. If iPhone *blocked* them, the banner tells you where to switch them back on. |
| A YouTube video in a guide is taken down | The robot checks all guide videos monthly; gone ones are marked in the guide and in a banner | Tap **Edit** on that guide and paste a replacement (the YouTube search button helps) |
| A screen can't be drawn (odd data) | The app shows "Something went wrong" with a way out instead of going blank; a broken 3D map falls back to the cottage | Restore an earlier version if it keeps happening |
| The app can't start at all | After 8 seconds a recovery screen appears | **Try again**, then **Start fresh on this device** (reloads your data from GitHub) |
| Weak signal | The app opens from its saved copy after 4 seconds instead of hanging | Nothing |
| A device loses its stored copy | On reconnect the data comes back from GitHub; the starter list never overwrites it | Reconnect if asked |
| Someone changes the code and breaks it | The self-test runs on every change; a red X on GitHub (and an email) | Undo that change on GitHub (Commit → *Revert*) |
| GitHub changes something under the robot | The robot's self-test also runs monthly; a failure emails you | See "If you ever need a developer" below |

## Costs and limits

All free. The robot uses about 520 of the 2,000 free GitHub Actions minutes a month for
private repos (17 short runs a day plus the monthly checks). The app's self-test runs in the
public repo, which has unlimited free minutes.

## The data file (`data/house.json`)

```jsonc
{
  "version": 2,
  "categories": [ { "id": "water", "name": "Water", "color": "#0072B2", "shape": "circle",
                    "showOnHouse": true, "mapPin": { "x": 120, "y": 51 }, "updatedAt": "…" } ],
  "tasks": [ {
    "id": "water-filter", "name": "House water filter", "category": "water",
    "cadence": { "n": 6, "unit": "months" },        // days | weeks | months | years
    "history": ["2026-07-15"],                       // dates it was done (YYYY-MM-DD)
    "firstDue": "2027-01-01",                        // only used before the first "done"
    "priority": "critical",                          // critical | normal | low
    "remind": true, "notes": "", "icon": "filter", "group": "", "short": "",
    "guide": { "time": "20 min", "level": "easy", "why": "", "supplies": [], "steps": [],
               "safety": [], "tips": [], "videos": [ { "title": "", "url": "", "by": "" } ],
               "links": [ { "title": "", "url": "" } ] },
    "updatedAt": "…"
  } ],
  "deleted": { "task:old-id": "2026-12-19T…" },      // so deletions sync to every device
  "settings": { "houseName": "Tea House", "soonDays": 21, "timezone": "America/Los_Angeles",
                "appUrl": "https://properw.github.io/tea-house-app/",
                "picture": { "kind": "map" },
                "reminders": { "enabled": true, "frequency": "weekly", "weekday": 6, "hour": 8,
                               "lookaheadDays": 7, "includeLow": false }, "updatedAt": "…" },
  "map": { "view": {}, "lot": [], "ground": [], "walls": [], "flowerBeds": [],
           "buildings": [], "items": [], "updatedAt": "…" }   // feet from the lot's NW corner
}
```

How two devices' changes combine: each task and category keeps whichever version was
changed most recently (`updatedAt`); settings and the map each do the same as a whole.
Fields the app doesn't know are kept, so the format can grow without losing anything.

## If you ever need a developer

Point them at this page and the two READMEs. Everything is ordinary web code with no
frameworks: `node tests/run.js` (this repo) and `node bot/test.mjs` (private repo) check
that it all still works. Two things that would need a small edit if GitHub ever changes:

- **Node.js on GitHub's machines.** The workflows use the Node that GitHub installs. If a
  future run says `node: command not found`, add `- uses: actions/setup-node@v4` with
  `node-version: 22` as the first step of each job.
- **The shared rules.** `js/core.js` here and `bot/core.js` in the private repo must match.
  The private repo's monthly check warns if they don't.
