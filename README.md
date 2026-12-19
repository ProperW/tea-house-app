# Tea House

A home-maintenance tracker that runs entirely on your own GitHub account. No AI, no
servers to pay for.

- **The app** is this repo, a plain web page hosted free by GitHub Pages.
- **Your data** (tasks, history, settings) is one file, `data/house.json`, in your
  *private* repo. The app reads and writes it with a GitHub key you paste in once per device.
- **Reminders** come from a small GitHub robot in that private repo. It checks every hour
  and sends a phone notification at the time you pick in the app.

**Built to run for years untouched.** Nothing is downloaded from anywhere else: no
libraries, no outside fonts or services, no build step. The app checks on itself every time
you open it (Settings → *Everything OK?*), repairs what it safely can, and explains anything
that needs you with a one-tap fix. Every past version of your data is kept and can be
restored from the app. More: [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md).

## Changing things

Almost everything is editable inside the app:

| What | Where |
| --- | --- |
| Add, rename, delete tasks; how often; priority; icon (or any emoji); notes; history | Tap a task |
| How-to guide for a task: time, difficulty, supplies, steps, safety, tips, YouTube videos, links | Tap a task → *How to do it* → *Edit* (tasks without one get a YouTube search button) |
| Turn, tilt and zoom the 3D map | Buttons on the map; pinch to zoom and drag to look around; mouse wheel on a computer |
| Show several tasks on one card (like the 3 air purifiers) | Task → *Name, category, icon & more* → group name |
| Add, rename, recolor, reshape, reorder, delete categories | Details → *Edit*, or Settings → Categories |
| The 3D map: move, turn, remove or add the sauna, garden bed, trees, cats, AC unit and more | Home → *Edit map* |
| Where each category's label sits | Home → *Edit map* (or *Move labels* on the cottage) |
| 3D map, cottage drawing, or a photo of your own house | Settings → House picture |
| Reminder day, time, how far ahead, low-priority on/off | Settings → Reminders |
| When tasks turn amber ("due soon") | Settings → When "due soon" starts |
| Anything at all, as text | Settings → Backup → *Edit the raw data* |
| Undo any change, even months later | Settings → Backup → *Earlier versions* |
| A new GitHub key (when the old one stops working) | Settings → Sync with GitHub → *Paste a new GitHub key* |

You can also edit `data/house.json` directly on GitHub; the app picks up the change next time it opens.

### Changing the code

| File | What's in it |
| --- | --- |
| `config.js` | Names of your private repo and files. Change this if you rename the repo. |
| `css/styles.css` | All colors, fonts and spacing. The color list is at the top. |
| `js/core.js` | The rules: when something is due, how two devices' changes combine, the reminder text. The reminder bot uses this same file. |
| `js/icons.js` | The task pictures that get dirtier over time. Add one to `living` and `LABELS`. |
| `js/art.js` | The cottage drawing and the year wheel. |
| `js/map.js` | Draws the 3D map. The map's shapes (lot, house, garage, yard items) are data in your private repo, so your floor plan isn't in this public code. Add a new kind of yard item to `T` here. |
| `js/app.js` | Home screen and every add/edit/delete action. |
| `js/screens.js` | Details, task, category and log screens. |
| `js/settings.js` | The Settings screen. |
| `js/store.js` | Saving on the device and syncing with GitHub, earlier versions, the robot's status. |
| `js/push.js`, `sw.js` | Notifications and offline support. |
| `js/health.js` | The *Everything OK?* checks and the automatic fixes. |
| `fonts/` | The two fonts (free, SIL Open Font License), kept here so nothing loads from elsewhere. |
| `tests/run.js` | The self-test. Run `node tests/run.js`; GitHub runs it on every change (`.github/workflows/test.yml`). |

After changing files: bump `VERSION` at the top of `sw.js` (so phones load the new copy), add
any new file to its `FILES` list, and check the self-test passes (green check on GitHub).
If you change `js/core.js`, copy it to `bot/core.js` in the private repo too.

## Hosting

Settings → Pages → *Deploy from a branch* → `main` / `(root)`. The app is then at
`https://<your-username>.github.io/tea-house-app/`.
