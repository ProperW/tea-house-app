/* health.js — "Is everything working?"
   Checks syncing, the GitHub key, the reminder robot, notifications and the how-to videos.
   It fixes what it safely can by itself (turns a paused robot back on, re-enables lost
   notifications) and explains the rest in plain words, with a button to fix it.
   Shown as a banner on Home (only when something needs you) and in Settings → Everything OK?. */
(function () {
  "use strict";
  const Store = window.Store, Push = window.Push, C = window.HouseCore;
  const EVERY = 10 * 60 * 1000; // check GitHub at most every 10 minutes
  const K = "teahouse.health.v1";
  const ls = {
    get() { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } },
    set(v) { try { localStorage.setItem(K, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };

  /* "2027-12-19 08:00:00 UTC" or "2027-12-19 08:00:00 -0800" → Date */
  function parseExpiry(s) {
    if (!s) return null;
    const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})\s*(UTC|Z|[+-]\d{2}:?\d{2})?/.exec(String(s).trim());
    if (!m) { const d = new Date(s); return isNaN(d) ? null : d; }
    let z = m[3] || "Z";
    if (z === "UTC") z = "Z"; else if (/^[+-]\d{4}$/.test(z)) z = z.slice(0, 3) + ":" + z.slice(3);
    const d = new Date(`${m[1]}T${m[2]}${z}`);
    return isNaN(d) ? null : d;
  }
  const daysUntil = (d) => Math.ceil((d - Date.now()) / 86400000);
  const short = (d) => `${C.WEEKDAY[d.getDay()].slice(0, 3)}, ${C.fmt(d)}`;

  const Health = {
    robot: null,      // { state, url, lastRun: { at, conclusion, url } } from GitHub
    robotErr: "",
    checkedAt: 0,
    busy: false,
    notes: [],        // things it fixed by itself, shown once
    listeners: [],
    onChange(fn) { this.listeners.push(fn); },
    emit() { for (const fn of this.listeners) { try { fn(); } catch (e) { console.error(e); } } },

    /* Bot's own record (data/reminder-state.json), loaded by Push.refresh(). */
    bot() { return (Push.state && Push.state.lastRun) || null; },
    brokenVideos() { const b = this.bot(); return (b && b.videoCheck && b.videoCheck.broken) || []; },
    keyExpires() { return Store.sync ? parseExpiry(Store.sync.tokenExpires) : null; },
    robotActionsUrl() { return Store.sync ? `https://github.com/${Store.sync.repo}/actions/workflows/${Store.CFG.workflowFile}` : ""; },

    refresh(force) {
      if (!Store.sync) return Promise.resolve();
      if (this.busy) return this.inflight; // a check is already running: wait for that one
      if (!force && Date.now() - this.checkedAt < EVERY) return Promise.resolve();
      this.inflight = this.run();
      return this.inflight;
    },
    async run() {
      this.busy = true;
      try {
        this.checkedAt = Date.now();
        await Push.refresh().catch(() => {});
        try { this.robot = await Store.robot(); this.robotErr = ""; }
        catch (e) { this.robot = null; this.robotErr = e.offline ? "" : (e.message || String(e)); }
        await this.heal();
        const saved = ls.get(); saved.lastCheck = new Date().toISOString(); ls.set(saved);
      } finally { this.busy = false; this.emit(); }
    },

    /* Safe automatic fixes. */
    async heal() {
      if (this.robot && this.robot.state === "disabled_inactivity") {
        try { await Store.enableRobot(); this.robot.state = "active"; this.notes.push({ text: "GitHub had paused the reminder robot; it's switched back on.", at: Date.now() }); }
        catch (e) { /* shown as an issue instead */ }
      }
      try { const n = await Push.heal(); if (n) this.notes.push({ text: n, at: Date.now() }); }
      catch (e) { /* shown as an issue instead */ }
    },

    /* Everything that needs you, most serious first. */
    issues() {
      const out = [];
      const add = (id, level, title, text, actions) => out.push({ id, level, title, text, actions: actions || [] });
      const sync = Store.sync;
      if (!sync) return out;
      const doc = Store.doc, s = doc.settings, r = s.reminders;
      const device = Push.deviceName();

      // Syncing and the GitHub key
      if (sync.keyRejected) add("key", "bad", "Your GitHub key stopped working", "Your changes are safe on this device, but they can't reach GitHub, so your other devices and the reminders don't see them. Making a new key takes about 2 minutes.", [{ label: "Fix it", act: "health-rekey" }]);
      else if (Store.status.state === "error") add("sync", "bad", "Can't sync with GitHub", Store.status.text || "Something went wrong.", /damaged/.test(Store.status.text) ? [{ label: "Earlier versions", act: "versions-open" }, { label: "Use this device's copy", act: "sync-overwrite" }] : [{ label: "Try again", act: "sync-now" }]);
      const exp = this.keyExpires();
      if (exp && !sync.keyRejected && daysUntil(exp) <= 30) add("keyExpiring", daysUntil(exp) <= 7 ? "bad" : "warn", `Your GitHub key expires ${daysUntil(exp) <= 0 ? "today" : "on " + short(exp)}`, "Make a new one that never expires and paste it here, so syncing doesn't stop. It takes about 2 minutes.", [{ label: "Renew the key", act: "health-rekey" }]);

      // The reminder robot
      const bot = this.bot();
      if (this.robot && /^disabled/.test(this.robot.state || "")) add("robotOff", "bad", "The reminder robot is switched off on GitHub", "No reminders will go out until it's back on.", [{ label: "Turn it on", act: "health-robot-on" }]);
      else if (this.robot && this.robot.lastRun && /failure|timed_out|startup_failure/.test(this.robot.lastRun.conclusion || "")) {
        const why = bot && bot.lastError && bot.lastError.message;
        add("robotFailed:" + this.robot.lastRun.at, "bad", "The reminder robot's last run failed", why ? `It said: ${why}` : "GitHub has the details. If it keeps failing, the Help section in Settings explains what to do.", [{ label: "See what happened", href: this.robot.lastRun.url }]);
      }
      if (r.enabled && !(this.robot && /^disabled/.test(this.robot.state || ""))) {
        const slot = C.lastSlot(r, s.timezone, new Date());
        const slotAt = Date.now() - slot.hoursSince * 3600000;
        const changedSince = Date.parse(s.updatedAt || 0) > slotAt - 3600000;
        if (Push.state.loaded && !Push.state.error && slot.hoursSince > 3 && slot.hoursSince < 24 * 14 && !changedSince && (!bot || bot.lastSlot !== slot.key))
          add("missed:" + slot.key, "warn", `No reminder went out ${short(slot.day)}`, "GitHub didn't run the reminder robot at its usual time. It usually catches up by itself next time. If this keeps happening, take a look at the robot on GitHub.", [{ label: "Open the robot", href: (this.robot && this.robot.url) || this.robotActionsUrl() }]);
        else if (bot && bot.lastSlot === slot.key && /skipped/.test(bot.lastResult || "") && slot.hoursSince < 24 * 7)
          add("skipped:" + slot.key, "warn", `Your ${short(slot.day)} reminder was skipped`, "GitHub ran the robot over 8 hours late, so it didn't send one at an odd hour. Your list on Home is up to date.", []);
      }
      if (this.robotErr && /Actions/.test(this.robotErr)) add("robotAccess", "warn", "The app can't check on the reminder robot", `${this.robotErr} Reminders still go out; this only affects this check-up and the test buttons.`, [{ label: "Fix the key", act: "health-rekey" }]);

      // Notifications
      if (Push.state.loaded && !Push.state.error && r.enabled) {
        if (!Push.state.devices.length) add("noDevices", "warn", "No device will get your reminders", Push.supported() ? `Turn on notifications on this ${device}, or on your phone.` : "Open the app on your phone and turn on notifications there.", Push.supported() ? [{ label: "Turn on here", act: "push-on" }] : []);
        else if (Push.supported() && "Notification" in window && Notification.permission === "denied" && Push.wanted())
          add("blocked", "warn", `Notifications are blocked on this ${device}`, Push.isIOS() ? `Turn them on in iPhone Settings → Notifications → ${Store.CFG.appName}, then reopen the app.` : "Allow notifications for this site in your browser's settings, then reload.", []);
        else if (Push.supported() && Push.wanted() && !Push.onThisDevice() && Push.state.permission !== "denied")
          add("lostHere", "warn", `This ${device} isn't getting reminders anymore`, "Its notification address stopped working. One tap fixes it.", [{ label: "Turn back on", act: "push-on" }]);
      }

      // How-to videos
      const broken = this.brokenVideos();
      if (broken.length) {
        const names = doc.tasks.filter((t) => ((t.guide && t.guide.videos) || []).some((v) => broken.includes(v.url))).map((t) => t.name);
        add("videos:" + broken.join("|"), "warn", `${C.plural(broken.length, "how-to video")} ${broken.length === 1 ? "is" : "are"} gone from YouTube`, `In: ${names.join(", ")}. They're marked in each guide; tap Edit there to swap in a new one (the YouTube search button finds replacements).`, []);
      }

      const order = { bad: 0, warn: 1 };
      return out.sort((a, b) => order[a.level] - order[b.level]);
    },

    /* For the Settings panel: one line per area, green when fine. */
    summary() {
      const sync = Store.sync, rows = [];
      if (!sync) return rows;
      const s = Store.doc.settings, r = s.reminders, bot = this.bot(), issues = this.issues();
      const has = (re) => issues.find((i) => re.test(i.id));
      const row = (label, issue, okText) => rows.push({ label, ok: !issue, level: issue ? issue.level : "ok", text: issue ? issue.title : okText });
      const last = sync.lastSync ? new Date(sync.lastSync) : null;
      row("Syncing", has(/^(sync|key)$/), last ? `Up to date · last synced ${short(last)}, ${last.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "Connected");
      const exp = this.keyExpires();
      row("GitHub key", has(/^key/), exp ? `Works · expires ${short(exp)}` : "Works");
      const next = C.nextSlot(r, s.timezone);
      const ran = this.robot && this.robot.lastRun ? new Date(this.robot.lastRun.at) : bot && bot.lastRunAt ? new Date(bot.lastRunAt) : null;
      row("Reminder robot", has(/^(robot|missed|skipped)/), !r.enabled ? "Reminders are turned off" : `On${ran ? ` · last ran ${short(ran)}` : ""} · next reminder ${short(next)}, ${C.hourLabel(r.hour)}`);
      const n = Push.state.devices.length;
      row("Notifications", has(/^(noDevices|blocked|lostHere)/), `${Push.onThisDevice() ? `On for this ${Push.deviceName()} · ` : ""}${C.plural(n, "device")} getting reminders`);
      const vc = bot && bot.videoCheck;
      row("How-to videos", has(/^videos/), vc && vc.at ? `All ${vc.checked} still on YouTube · checked ${short(new Date(vc.at))}` : "Checked once a month by the robot");
      return rows;
    },

    dismissed(id) { const d = (ls.get().dismissed || {})[id]; return d && Date.now() - Date.parse(d) < 3 * 86400000; },
    dismiss(id) { const v = ls.get(); v.dismissed = v.dismissed || {}; v.dismissed[id] = new Date().toISOString(); ls.set(v); this.emit(); },

    start() {
      const go = () => { if (document.visibilityState === "visible") this.refresh(); };
      setTimeout(go, 2500); // after the app has opened and synced
      document.addEventListener("visibilitychange", go);
      setInterval(go, EVERY + 1000);
    }
  };

  Health.parseExpiry = parseExpiry;
  window.Health = Health;
})();
