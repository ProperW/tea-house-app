/* settings.js — Settings tab: house, picture, categories, "due soon" rule, reminders,
   notifications, GitHub sync, backup/restore and a raw-data editor. */
(function () {
  "use strict";
  const A = window.App, C = A.C, Store = window.Store, Push = window.Push;
  const { S, esc, L } = A;
  const CFG = Store.CFG;
  const Health = window.Health;
  const W = { rekey: false, rekeyErr: "", rekeyBusy: false, versions: null, versionsErr: "", versionsPage: 1, versionsMore: false, preview: null, previewErr: "", healthBusy: false, syncError: "", connecting: false, pushBusy: false, pushMsg: "", pushErr: "", restore: null, restoreErr: "", rawErr: "", picErr: "", picBusy: false };

  const sw = (on, act, label) => `<button type="button" class="switch" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" data-act="${act}"><span></span></button>`;
  const deviceTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } };
  const when = (ts) => { if (!ts) return ""; const d = new Date(ts); return `${C.WEEKDAY[d.getDay()].slice(0, 3)}, ${C.fmt(d)} at ${d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`; };
  const repoName = () => (Store.sync ? Store.sync.repo : CFG.dataRepo) || "";
  /* GitHub's "new key" page, filled in for you: name, never expires, the two permissions. */
  const keyUrl = () => "https://github.com/settings/personal-access-tokens/new?" + [
    ["name", `${CFG.appName} app ${C.iso(A.today())}`],
    ["description", `Lets the ${CFG.appName} app on your devices sync your house data and start the reminder robot.`],
    ["expires_in", "none"], ["contents", "write"], ["actions", "write"]
  ].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
  const keySteps = (short) => `<ol class="steps">
        <li>Open <a href="${esc(keyUrl())}" target="_blank" rel="noopener">GitHub: make a new key</a> (it opens already filled in: never expires, the right permissions).</li>
        <li>Under <b>Repository access</b>, choose <b>Only select repositories</b> → <b>${esc(short)}</b>.</li>
        <li>Check that <b>Permissions</b> shows <b>Contents</b> and <b>Actions</b> as <b>Read and write</b>. If the expiration isn't "No expiration", pick it.</li>
        <li>Tap <b>Generate token</b>, copy it, and paste it below.</li>
      </ol>`;

  /* ---------- health ---------- */
  function issueActions(i) {
    return i.actions.map((a) => a.href
      ? `<a class="mini-btn" href="${esc(a.href)}" target="_blank" rel="noopener" style="text-decoration:none">${esc(a.label)}</a>`
      : `<button type="button" class="mini-btn" data-act="${esc(a.act)}">${esc(a.label)}</button>`).join("");
  }
  /* Home: only when something needs you. */
  A.healthBanner = () => {
    if (!Store.sync || !Health) return "";
    const notes = Health.notes.filter((n) => Date.now() - n.at < 120000).map((n) => `<div class="banner ok"><div><b>Fixed by itself</b>${esc(n.text)}</div></div>`).join("");
    const list = Health.issues().filter((i) => i.level === "bad" || !Health.dismissed(i.id)).slice(0, 2);
    return notes + list.map((i) => `<div class="banner ${i.level === "bad" ? "bad" : "warn"}"><div><b>${esc(i.title)}</b>${esc(i.text)}</div>
      <div class="banner-acts">${issueActions(i)}${i.level === "warn" ? `<button type="button" class="mini-btn" data-act="health-dismiss" data-id="${esc(i.id)}">Not now</button>` : ""}</div></div>`).join("");
  };
  function healthSection() {
    if (!Store.sync || !Health) return "";
    const rows = Health.summary(), issues = Health.issues();
    const allOk = !issues.length;
    return `<section class="card panel" id="health"><h2 class="panel-h">Everything OK?</h2>
      <div class="status-line ${allOk ? "ok" : issues.some((i) => i.level === "bad") ? "bad" : "warn"}"><span class="dot"></span>${allOk ? "Yes, everything is working" : C.plural(issues.length, "thing") + " need" + (issues.length === 1 ? "s" : "") + " a look"}</div>
      <ul class="health-list">${rows.map((r) => `<li class="${r.level}"><span class="hdot"></span><span><b>${esc(r.label)}</b>${esc(r.text)}</span></li>`).join("")}</ul>
      ${issues.map((i) => `<div class="banner ${i.level === "bad" ? "bad" : "warn"}"><div><b>${esc(i.title)}</b>${esc(i.text)}</div>${i.actions.length ? `<div class="banner-acts">${issueActions(i)}</div>` : ""}</div>`).join("")}
      <div class="btn-row"><button type="button" class="btn small" data-act="health-check" ${W.healthBusy || Health.busy ? "disabled" : ""}>${W.healthBusy || Health.busy ? "Checking…" : "Check again"}</button><button type="button" class="btn small" data-act="help-open">Help &amp; fixes</button></div>
      <p class="panel-note">The app checks this by itself whenever you open it, and fixes what it safely can.</p>
    </section>`;
  }

  /* ---------- sections ---------- */
  function houseSection() {
    return `<section class="card panel"><h2 class="panel-h">Your house</h2>
      <div class="field"><label class="field-label" for="s-name">Name</label>
      <input id="s-name" class="text" data-bind="set:houseName" value="${esc(A.settings().houseName)}"></div>
    </section>`;
  }

  function pictureSection() {
    const pic = A.settings().picture || {};
    const photo = pic.kind === "photo";
    const hasPhoto = !!pic.sha;
    const fileLabel = (text, cls) => `<label class="${cls}" style="position:relative;cursor:pointer">${text}<input type="file" accept="image/*" class="sr" data-change="pic-file"></label>`;
    return `<section class="card panel"><h2 class="panel-h">House picture</h2>
      <div class="seg square" style="--n:${A.D().map ? 3 : 2}" role="radiogroup" aria-label="House picture">
        ${A.D().map ? `<button type="button" role="radio" aria-checked="${pic.kind === "map"}" data-act="pic-kind" data-v="map">3D map</button>` : ""}
        <button type="button" role="radio" aria-checked="${pic.kind !== "map" && !photo}" data-act="pic-kind" data-v="cottage">Cottage</button>
        ${hasPhoto ? `<button type="button" role="radio" aria-checked="${photo}" data-act="pic-kind" data-v="photo">My own photo</button>`
          : fileLabel("My own photo", "seg-label")}
      </div>
      ${photo ? `${Store.picture && Store.picture.sha === pic.sha ? `<img src="${Store.picture.dataUrl}" alt="Your house picture" style="width:100%;border-radius:12px;border:1px solid var(--line)">` : `<p class="panel-note">Loading your picture…</p>`}
          ${fileLabel(`${L("image", 18)}Choose a different photo`, "btn ghost")}`
        : pic.kind === "map" && A.D().map ? `<p class="panel-note">Your lot, house and garage come from your blueprints. Things in the yard (sauna, garden bed, trees, cats and more) can be moved, turned, removed or added: on Home, tap <b>Edit map</b>.</p>`
        : `<div class="toggle-row"><span>Show the cats</span>${sw(pic.cats !== false, "pic-cats", "Show the cats")}</div>
           <div class="toggle-row"><span>Show the crows in the tree</span>${sw(pic.crows !== false, "pic-crows", "Show the crows")}</div>`}
      ${W.picBusy ? `<p class="panel-note">Saving your picture…</p>` : ""}
      ${W.picErr ? `<p class="field-help" style="color:var(--red-ink)">${esc(W.picErr)}</p>` : ""}
      <p class="field-help">A photo of your house or a floor plan works well. ${Store.sync ? "It's saved in your private repo." : "Connect GitHub to see it on your other devices."}</p>
      <button type="button" class="btn ghost" data-act="pic-move">${L("move", 18)}${pic.kind === "map" && A.D().map ? "Edit the map" : "Move the category labels"}</button>
    </section>`;
  }

  function categoriesSection() {
    const list = A.cats();
    return `<section class="card panel"><h2 class="panel-h">Categories</h2>
      <ul class="settings-list">${list.map((c, i) => {
        const n = A.D().tasks.filter((t) => t.category === c.id).length;
        return `<li><button type="button" class="grow" data-act="edit-cat" data-cat="${esc(c.id)}">${A.shape(c, 16)}<span>${esc(c.name)}<span class="sub">${C.plural(n, "task")}${c.showOnHouse ? "" : " · not on house"}</span></span></button>
          <button type="button" class="icon-btn" data-act="cat-up" data-cat="${esc(c.id)}" aria-label="Move ${esc(c.name)} up" ${i === 0 ? "disabled style=\"opacity:.3\"" : ""}>${L("up", 18)}</button>
          <button type="button" class="icon-btn" data-act="cat-down" data-cat="${esc(c.id)}" aria-label="Move ${esc(c.name)} down" ${i === list.length - 1 ? "disabled style=\"opacity:.3\"" : ""}>${L("down", 18)}</button></li>`;
      }).join("")}</ul>
      <button type="button" class="btn ghost" data-act="add-cat">${L("plus", 18, 2.2)}Add a category</button>
    </section>`;
  }

  function rulesSection() {
    const n = A.settings().soonDays;
    return `<section class="card panel"><h2 class="panel-h">When "due soon" starts</h2>
      <div class="stepper">
        <button type="button" class="step" data-act="soon-dec" aria-label="Fewer days">−</button>
        <div class="step-val num">${C.plural(n, "day")} before</div>
        <button type="button" class="step" data-act="soon-inc" aria-label="More days">+</button>
      </div>
      <p class="panel-note">Tasks turn amber this many days before they're due. Tasks you do often get a shorter heads-up (30% of how often they repeat).</p>
    </section>`;
  }

  function previewBlock() {
    const s = A.settings(), r = s.reminders;
    const day = C.nextSlot(r, s.timezone);
    const msg = C.digestText(A.D(), day, { lookaheadDays: r.lookaheadDays, includeLow: r.includeLow });
    const label = `Next: ${C.WEEKDAY[day.getDay()]}, ${C.fmt(day)} at ${C.hourLabel(r.hour)}`;
    return `<div class="preview"><b>${esc(label)}</b>${msg ? `<span style="font-weight:700">${esc(msg.title)}</span><br>${esc(msg.body)}` : "Nothing would be due then, so no notification would be sent."}<br><span style="color:var(--muted)">Based on today's data. Checking things off changes it.</span></div>`;
  }

  function lastRunBlock() {
    const lr = Push.state.lastRun;
    if (!Store.sync || !lr) return "";
    if (lr.lastResult === "sent") return `<p class="field-help">Last reminder: ${esc(when(lr.lastSentAt))}, sent to ${C.plural(lr.lastDevices || 0, "device")}.</p>`;
    if (lr.lastResult === "nothing due") return `<p class="field-help">Last scheduled check (${esc(when(lr.lastRunAt))}): nothing was due, so nothing was sent.</p>`;
    if (lr.lastResult) return `<p class="field-help">Last check (${esc(when(lr.lastRunAt))}): ${esc(lr.lastResult)}.</p>`;
    return "";
  }

  function deviceBlock() {
    let body;
    const st = Push.state;
    if (!Store.sync) body = `<p class="panel-note">Connect to GitHub (below) first. Your reminders are sent from your private repo.</p>`;
    else if (Push.isIOS() && !Push.isStandalone()) body = `<ol class="steps"><li>In Safari, tap the <b>Share</b> button, then <b>Add to Home Screen</b>.</li><li>Open <b>${esc(CFG.appName)}</b> from your Home Screen.</li><li>Connect GitHub there (iPhone keeps Home Screen apps separate from Safari), then come back here and turn on notifications.</li></ol>`;
    else if (!Push.supported()) body = `<p class="panel-note">This browser can't get notifications. Open the app on your phone instead.</p>`;
    else if (st.permission === "denied") body = `<p class="panel-note">Notifications are blocked for this app. ${Push.isIOS() ? `Turn them on in iPhone <b>Settings → Notifications → ${esc(CFG.appName)}</b>, then reopen the app.` : "Allow them in your browser's site settings, then reload."}</p>`;
    else if (!st.loaded) body = `<p class="panel-note">Checking…</p>`;
    else if (Push.onThisDevice()) body = `<div class="status-line ok"><span class="dot"></span>On for this ${esc(Push.deviceName())}</div>
      <div class="btn-row"><button type="button" class="btn small" data-act="push-test" ${W.pushBusy ? "disabled" : ""}>Send a test</button><button type="button" class="btn small" data-act="push-now" ${W.pushBusy ? "disabled" : ""}>Send the reminder now</button></div>
      <button type="button" class="btn link danger-link" data-act="push-off">Turn off on this device</button>`;
    else body = `<button type="button" class="btn primary" data-act="push-on" ${W.pushBusy ? "disabled" : ""}>${L("bell", 20)}${W.pushBusy ? "Turning on…" : "Turn on notifications here"}</button>`;
    const devices = Store.sync && st.devices.length ? `<div class="field"><div class="field-label">Devices getting reminders</div><ul class="settings-list">${st.devices.map((d) => `<li><span class="grow" style="cursor:default">${L("bell", 16)}<span>${esc(d.device || "Device")}${d.endpoint === st.endpoint ? " (this one)" : ""}<span class="sub">Added ${esc(d.addedAt ? C.fmt(new Date(d.addedAt), true) : "")}</span></span></span><button type="button" class="icon-btn" data-act="push-remove" data-endpoint="${esc(d.endpoint)}" aria-label="Stop sending to ${esc(d.device || "this device")}">${L("x", 16, 2.2)}</button></li>`).join("")}</ul></div>` : "";
    return `<h3 class="panel-h" style="margin-top:8px">Notifications on this device</h3>${body}
      ${W.pushMsg ? `<p class="field-help" style="color:var(--green-ink)">${esc(W.pushMsg)}</p>` : ""}
      ${W.pushErr || st.error ? `<p class="field-help" style="color:var(--red-ink)">${esc(W.pushErr || st.error)}</p>` : ""}
      ${devices}`;
  }

  function remindersSection() {
    const s = A.settings(), r = s.reminders;
    const days = ["S", "M", "T", "W", "T", "F", "S"];
    const hours = []; for (let h = 6; h <= 21; h++) hours.push(h);
    const ahead = [[0, "Due that day"], [1, "1 day ahead"], [3, "3 days ahead"], [7, "1 week ahead"], [14, "2 weeks ahead"], [30, "1 month ahead"]];
    if (!ahead.some(([v]) => v === r.lookaheadDays)) ahead.push([r.lookaheadDays, `${C.plural(r.lookaheadDays, "day")} ahead`]);
    const dtz = deviceTz();
    return `<section class="card panel" id="reminders"><h2 class="panel-h">Reminders</h2>
      <div class="toggle-row"><span>Send reminders<small>A notification on your schedule listing what's late or coming up</small></span>${sw(r.enabled, "rem-enabled", "Send reminders")}</div>
      ${r.enabled ? `
      <div class="seg square" style="--n:2" role="radiogroup" aria-label="How often">
        <button type="button" role="radio" aria-checked="${r.frequency === "daily"}" data-act="rem-freq" data-v="daily">Every day</button>
        <button type="button" role="radio" aria-checked="${r.frequency === "weekly"}" data-act="rem-freq" data-v="weekly">Once a week</button>
      </div>
      ${r.frequency === "weekly" ? `<div class="seg square" style="--n:7" role="radiogroup" aria-label="Day of the week">${days.map((d, i) => `<button type="button" role="radio" aria-checked="${r.weekday === i}" aria-label="${C.WEEKDAY[i]}" data-act="rem-day" data-v="${i}">${d}</button>`).join("")}</div>` : ""}
      <div class="two-col">
        <div class="field"><label class="field-label" for="rem-hour">Time</label>
          <select id="rem-hour" class="text select" data-change="rem-hour">${hours.map((h) => `<option value="${h}" ${h === r.hour ? "selected" : ""}>${C.hourLabel(h)}</option>`).join("")}</select></div>
        <div class="field"><label class="field-label" for="rem-ahead">Include</label>
          <select id="rem-ahead" class="text select" data-change="rem-ahead">${ahead.sort((a, b) => a[0] - b[0]).map(([v, l]) => `<option value="${v}" ${v === r.lookaheadDays ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      </div>
      <div class="toggle-row"><span>Include low-priority tasks</span>${sw(r.includeLow, "rem-low", "Include low-priority tasks")}</div>
      ${previewBlock()}
      <p class="field-help">Times are in ${esc(s.timezone)}.${dtz && dtz !== s.timezone ? ` <button type="button" class="btn link" style="min-height:0;padding:0;display:inline" data-act="rem-tz">Use this device's (${esc(dtz)})</button>` : ""} Only tasks with "Include in reminders" on are listed.</p>
      ${lastRunBlock()}` : ""}
      ${deviceBlock()}
    </section>`;
  }

  function syncSection() {
    const st = Store.status;
    if (Store.sync) {
      const map = { ok: ["ok", "Connected and up to date"], busy: ["warn", "Syncing…"], offline: ["warn", "Offline. Changes will sync when you're back online."], error: ["bad", "Sync problem"], local: ["off", "Not connected"] };
      const [cls, text] = map[st.state] || map.ok;
      const url = `https://github.com/${Store.sync.repo}/blob/${Store.sync.branch}/${CFG.dataPath}`;
      return `<section class="card panel" id="sync"><h2 class="panel-h">Sync with GitHub</h2>
        <div class="status-line ${cls}"><span class="dot"></span>${esc(text)}</div>
        ${st.state === "error" && st.text ? `<p class="field-help" style="color:var(--red-ink)">${esc(st.text)}</p>` : ""}
        <p class="panel-note">Saving to <b>${esc(CFG.dataPath)}</b> in <b>${esc(Store.sync.repo)}</b>.${Store.sync.lastSync ? ` Last synced ${esc(when(Store.sync.lastSync))}.` : ""}</p>
        <div class="btn-row"><button type="button" class="btn small" data-act="sync-now">${L("cloud", 18)}Sync now</button><a class="btn small" href="${esc(url)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">Open on GitHub</a></div>
        ${W.rekey || Store.sync.keyRejected ? `<div class="rekey"><h3 class="panel-h" style="margin-top:6px">${Store.sync.keyRejected ? "Make a new GitHub key" : "Paste a new GitHub key"}</h3>
          ${keySteps(Store.sync.repo.split("/")[1])}
          <form class="field" data-form="rekey" autocomplete="off">
            <label class="field-label" for="s-newtoken">New GitHub key</label>
            <input id="s-newtoken" name="token" type="password" class="text" placeholder="github_pat_…" autocapitalize="off" autocorrect="off" spellcheck="false">
            ${W.rekeyErr ? `<p class="field-help" style="color:var(--red-ink)">${esc(W.rekeyErr)}</p>` : ""}
            <div class="btn-row"><button type="submit" class="btn primary" style="margin:0" ${W.rekeyBusy ? "disabled" : ""}>${W.rekeyBusy ? "Checking…" : "Save the new key"}</button>${Store.sync.keyRejected ? "" : `<button type="button" class="btn" data-act="rekey-cancel">Cancel</button>`}</div>
            <p class="field-help">Do this on each device you use (iPhone keeps each app's key separately). Your data and any changes waiting to sync stay put. Afterwards you can delete the old key on <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">GitHub's key list</a>.</p>
          </form></div>`
        : `<button type="button" class="btn link" data-act="sync-rekey">Paste a new GitHub key</button>`}
        <button type="button" class="btn link danger-link" data-act="sync-disconnect">Disconnect this device</button>
      </section>`;
    }
    const repo = repoName();
    const short = repo.split("/")[1] || "your private repo";
    return `<section class="card panel" id="sync"><h2 class="panel-h">Sync with GitHub</h2>
      <p class="panel-note">Your tasks live in a file in your private GitHub repo, so all your devices match and the reminder bot can read them. Each device needs a GitHub key once.</p>
      ${Push.isIOS() && !Push.isStandalone() ? `<div class="banner warn"><div><b>On iPhone, add the app to your Home Screen first.</b>Tap Share → Add to Home Screen, open it from there, and connect inside it. Safari and the Home Screen app don't share storage.</div></div>` : ""}
      ${keySteps(short)}
      <form class="field" data-form="connect" autocomplete="off">
        <label class="field-label" for="s-repo">Private repo</label>
        <input id="s-repo" name="repo" class="text" value="${esc(repo)}" placeholder="owner/repo" autocapitalize="off" autocorrect="off" spellcheck="false">
        <label class="field-label" for="s-token">GitHub key</label>
        <input id="s-token" name="token" type="password" class="text" placeholder="github_pat_…" autocapitalize="off" autocorrect="off" spellcheck="false">
        ${W.syncError ? `<p class="field-help" style="color:var(--red-ink)">${esc(W.syncError)}</p>` : ""}
        <button type="submit" class="btn primary" ${W.connecting ? "disabled" : ""}>${W.connecting ? "Connecting…" : "Connect"}</button>
      </form>
    </section>`;
  }

  function backupSection() {
    const r = W.restore;
    return `<section class="card panel"><h2 class="panel-h">Backup</h2>
      ${r ? `<div class="preview"><b>Replace everything with this backup?</b>${C.plural(r.tasks.length, "task")} in ${C.plural(r.categories.length, "category").replace("categorys", "categories")}${r.updatedAt ? `, saved ${esc(C.fmt(new Date(r.updatedAt), true))}` : ""}. This changes every device.</div>
        <div class="btn-row"><button type="button" class="btn small danger" data-act="restore-yes">Replace</button><button type="button" class="btn small" data-act="restore-no">Cancel</button></div>`
      : `<div class="btn-row"><button type="button" class="btn small" data-act="backup-download">${L("download", 18)}Download a backup</button>
        <label class="btn small" style="position:relative">${L("upload", 18)}Restore a backup<input type="file" accept="application/json,.json" class="sr" data-change="backup-restore"></label></div>`}
      ${W.restoreErr ? `<p class="field-help" style="color:var(--red-ink)">${esc(W.restoreErr)}</p>` : ""}
      ${Store.sync ? `<button type="button" class="btn ghost" data-act="versions-open">${L("clock", 18)}Earlier versions (undo anything)</button>` : ""}
      <button type="button" class="btn link" style="align-self:flex-start;padding:0" data-act="raw-open">Edit the raw data (advanced)</button>
      <p class="panel-note">${Store.sync ? "GitHub keeps every past version of your data file, so nothing is ever truly lost: open Earlier versions to bring any of them back." : "Download a backup now and then, or connect GitHub so every change is kept."}</p>
    </section>`;
  }

  function aboutSection() {
    return `<section class="card panel"><h2 class="panel-h">About</h2>
      <p class="panel-note">${esc(CFG.appName)} runs on your own GitHub account: the app is a web page, your data is a file in your private repo, and reminders come from a small GitHub robot. No AI is involved.</p>
      <div class="btn-row">${CFG.appRepo ? `<a class="btn small" href="https://github.com/${esc(CFG.appRepo)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">App code</a>` : ""}<button type="button" class="btn small" data-act="app-reload">Reload the app</button></div>
    </section>`;
  }

  function renderSettings() {
    return `<main class="screen">
      <header class="head-row"><div><h1 class="headline">Settings</h1><p class="subline">Change anything about your house, categories, reminders and syncing.</p></div>${A.syncChip()}</header>
      ${healthSection()}${houseSection()}${pictureSection()}${categoriesSection()}${rulesSection()}${remindersSection()}${syncSection()}${backupSection()}${helpSection()}${aboutSection()}
    </main>`;
  }

  /* ---------- help ---------- */
  function helpSection() {
    const repo = repoName(), gh = repo ? `https://github.com/${repo}` : "https://github.com";
    const q = (title, body) => `<details class="help-q"><summary>${title}</summary><div>${body}</div></details>`;
    return `<section class="card panel" id="help"><h2 class="panel-h">Help &amp; fixes</h2>
      ${q("No reminder came", `<ol class="steps"><li>Look at <b>Everything OK?</b> at the top of Settings; it names most problems and has a fix button.</li><li>Check that <b>Reminders</b> is on and the day and time are what you expect.</li><li>Tap <b>Send a test</b>. If it arrives, everything works; nothing may have been due.</li><li>If the test doesn't arrive, tap <b>Turn off on this device</b>, then turn it back on, and test again.</li><li>Still nothing? Open <a href="${esc(gh)}/actions" target="_blank" rel="noopener">the robot on GitHub</a>. A red ✗ means a run failed; tap it to read why.</li></ol>`)}
      ${q("It says “Sync problem” or my GitHub key stopped working", `<p>Your changes are always saved on this device first, so nothing is lost. Go to <b>Sync with GitHub</b> → <b>Paste a new GitHub key</b> and follow the steps. Pick <b>No expiration</b> so this doesn't happen again.</p>`)}
      ${q("I deleted or changed something by mistake", `<p>Right after: tap <b>Undo</b> in the message at the bottom. Later: <b>Backup</b> → <b>Earlier versions</b>, pick a time before the mistake, and restore it. Every version ever saved is kept.</p>`)}
      ${q("I got a new phone", `<ol class="steps"><li>Open <a href="${esc(location.origin + location.pathname)}" target="_blank" rel="noopener">${esc(location.host + location.pathname)}</a> in Safari.</li><li>Share → <b>Add to Home Screen</b>, then open it from the Home Screen.</li><li>Settings → <b>Sync with GitHub</b>: paste a key (make a new one with the steps there).</li><li>Settings → Reminders → <b>Turn on notifications here</b>.</li><li>On the old phone's entry under <i>Devices getting reminders</i>, tap ✕.</li></ol>`)}
      ${q("The app looks broken or won't load", `<ol class="steps"><li>Close it fully and open it again; it updates itself when it opens.</li><li>Still broken? Tap <b>Reload the app</b> under About.</li><li>Your data is safe either way: it's in your private repo on GitHub (<a href="${esc(gh)}/blob/main/${esc(CFG.dataPath)}" target="_blank" rel="noopener">see the file</a>).</li><li>Last resort: delete the Home Screen app and add it again from Safari, then reconnect.</li></ol>`)}
      ${q("How does it work? Will it keep working?", `<p>Three parts, all free and all yours: the app (a web page on GitHub Pages), your data (one file in your private repo, with every past version kept), and a small robot (a GitHub Action) that wakes up every hour and sends a notification at the time you picked. Nothing depends on AI or on anything that needs updating. It checks on itself every time you open it, and GitHub emails you if the robot ever fails. The full guide for you or anyone helping you is in the repo: <a href="${esc(gh)}/blob/main/README.md" target="_blank" rel="noopener">README</a>.</p>`)}
    </section>`;
  }

  /* ---------- earlier versions ---------- */
  function diffText(then, now) {
    const ids = (d) => new Set(d.tasks.map((t) => t.id));
    const a = ids(then), b = ids(now);
    const gone = now.tasks.filter((t) => !a.has(t.id)).map((t) => t.name);
    const back = then.tasks.filter((t) => !b.has(t.id)).map((t) => t.name);
    const changed = then.tasks.filter((t) => b.has(t.id)).filter((t) => { const n = now.tasks.find((x) => x.id === t.id); return JSON.stringify([t.name, t.cadence, t.history, t.notes, t.priority, t.guide]) !== JSON.stringify([n.name, n.cadence, n.history, n.notes, n.priority, n.guide]); }).map((t) => t.name);
    const parts = [];
    if (back.length) parts.push(`brings back ${back.join(", ")}`);
    if (gone.length) parts.push(`removes ${gone.join(", ")} (added since)`);
    if (changed.length) parts.push(`changes ${C.plural(changed.length, "task")} back: ${changed.slice(0, 6).join(", ")}${changed.length > 6 ? "…" : ""}`);
    return parts.length ? "Restoring it " + parts.join("; ") + "." : "Its tasks match what you have now (settings or the map may differ).";
  }
  function renderVersions() {
    const v = W.versions;
    const timeOf = (iso) => { const d = new Date(iso); return `${C.WEEKDAY[d.getDay()].slice(0, 3)}, ${C.fmt(d, true)} · ${d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`; };
    const pv = W.preview;
    return `<main class="screen">
      <button type="button" class="back" data-act="back">${L("back", 20, 2.2)}Settings</button>
      <header><h1 class="headline">Earlier versions</h1><p class="subline">Every time your data changed, GitHub kept a copy. Tap one to see it, then restore it if you want.</p></header>
      ${W.versionsErr ? `<p class="field-help" style="color:var(--red-ink)">${esc(W.versionsErr)}</p>` : ""}
      ${!v ? `<p class="panel-note">Loading…</p>` : `<section class="card list">${v.map((c) => `<div class="version${pv && pv.sha === c.sha ? " open" : ""}">
        <button type="button" class="version-row" data-act="version-pick" data-sha="${esc(c.sha)}"><span><b>${esc(timeOf(c.date))}</b><span class="sub">${esc(c.message.split("\n")[0])}</span></span>${L("down", 16)}</button>
        ${pv && pv.sha === c.sha ? `<div class="version-body">${pv.doc ? `<p>${C.plural(pv.doc.tasks.length, "task")} in ${pv.doc.categories.length} ${pv.doc.categories.length === 1 ? "category" : "categories"}. ${esc(diffText(pv.doc, A.D()))}</p>
          <div class="btn-row"><button type="button" class="btn small danger" data-act="version-restore">Restore this version</button><a class="btn small" href="${esc(c.url)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">View on GitHub</a></div>
          <p class="field-help">This replaces your data on every device. The version you have now stays in this list, so you can always come back to it.</p>` : W.previewErr ? `<p class="field-help" style="color:var(--red-ink)">${esc(W.previewErr)}</p>` : `<p class="panel-note">Loading…</p>`}</div>` : ""}
      </div>`).join("")}</section>
      ${W.versionsMore ? `<button type="button" class="btn ghost" data-act="versions-more">Show older</button>` : ""}`}
    </main>`;
  }

  function renderRaw() {
    const text = W.rawText != null ? W.rawText : JSON.stringify(A.D(), null, 2);
    return `<main class="screen">
      <button type="button" class="back" data-act="back">${L("back", 20, 2.2)}Settings</button>
      <header><h1 class="headline">Raw data</h1><p class="subline">Everything the app knows, as text. Edit carefully; Save checks it first.</p></header>
      <textarea id="raw" class="code-area" spellcheck="false" autocapitalize="off" autocorrect="off" rows="24">${esc(text)}</textarea>
      ${W.rawErr ? `<p class="field-help" style="color:var(--red-ink)">${esc(W.rawErr)}</p>` : ""}
      <div class="btn-row"><button type="button" class="btn primary" style="margin:0" data-act="raw-save">Save</button><button type="button" class="btn" data-act="back">Cancel</button></div>
    </main>`;
  }

  /* ---------- handlers ---------- */
  const H = A.handlers, rerender = () => A.render(true);
  const R = () => A.settings().reminders;
  const prevBefore = A.beforeGo;
  A.beforeGo = (screen) => {
    if (prevBefore) prevBefore(screen);
    if (screen === "settings" && !S.stack.length) { W.pushMsg = ""; W.pushErr = ""; Push.refresh().then(() => { if (S.screen === "settings") { replaceSection("reminders", remindersSection()); A.refreshHealth(); } }); }
    if (screen !== "raw") { W.rawText = null; W.rawErr = ""; }
  };
  A.onStatus = () => { if (S.screen === "settings") { const el = document.getElementById("sync"); if (el && !el.contains(document.activeElement)) el.outerHTML = syncSection(); } };

  H["pic-kind"] = (el) => A.updateSettings({ picture: { kind: el.dataset.v } });
  H["pic-cats"] = () => A.updateSettings({ picture: { cats: A.settings().picture.cats === false } });
  H["pic-crows"] = () => A.updateSettings({ picture: { crows: A.settings().picture.crows === false } });
  H["pic-move"] = () => { S.layoutEdit = true; A.go("home", { visual: "house", month: null }); };
  H["cat-up"] = (el) => A.moveCategory(el.dataset.cat, -1);
  H["cat-down"] = (el) => A.moveCategory(el.dataset.cat, 1);
  H["soon-dec"] = () => A.updateSettings({ soonDays: Math.max(0, A.settings().soonDays - 1) });
  H["soon-inc"] = () => A.updateSettings({ soonDays: Math.min(120, A.settings().soonDays + 1) });
  H["rem-enabled"] = () => A.updateSettings({ reminders: { enabled: !R().enabled } });
  H["rem-freq"] = (el) => {
    const v = el.dataset.v; if (v === R().frequency) return;
    A.updateSettings({ reminders: { frequency: v, lookaheadDays: v === "daily" ? 0 : 7 } });
  };
  H["rem-day"] = (el) => A.updateSettings({ reminders: { weekday: Number(el.dataset.v) } });
  H["rem-low"] = () => A.updateSettings({ reminders: { includeLow: !R().includeLow } });
  H["rem-tz"] = () => A.updateSettings({ timezone: deviceTz() });
  A.changeHandlers["rem-hour"] = (el) => A.updateSettings({ reminders: { hour: Number(el.value) } });
  A.changeHandlers["rem-ahead"] = (el) => A.updateSettings({ reminders: { lookaheadDays: Number(el.value) } });

  async function pushAction(fn, okMsg) {
    W.pushBusy = true; W.pushErr = ""; W.pushMsg = ""; rerender();
    try { await fn(); W.pushMsg = okMsg || ""; }
    catch (e) { W.pushErr = e.message || String(e); }
    finally { W.pushBusy = false; if (S.screen === "settings") rerender(); }
  }
  H["push-on"] = () => pushAction(() => Push.enable(), "Notifications are on for this device. Tap “Send a test” to check.");
  H["push-off"] = () => pushAction(() => Push.removeDevice(Push.state.endpoint), "Turned off on this device.");
  H["push-remove"] = (el) => pushAction(() => Push.removeDevice(el.dataset.endpoint), "Removed.");
  H["push-test"] = () => pushAction(() => Push.testFromGitHub(), "Asked GitHub to send a test. It usually arrives within a minute.");
  H["push-now"] = () => pushAction(() => Push.sendNow(), "Asked GitHub to send your reminder now. It usually arrives within a minute (only if something is due).");

  A.submitHandlers.connect = async (f) => {
    const repo = f.querySelector("[name=repo]").value, token = f.querySelector("[name=token]").value;
    W.connecting = true; W.syncError = ""; rerender();
    try {
      const res = await Store.connect(repo, token);
      W.connecting = false;
      A.showToast(res.created ? "Connected. Your list is now saved in GitHub." : "Connected. Your data is loaded.");
      Health.refresh(true).then(() => { if (S.screen === "settings") replaceSection("reminders", remindersSection()); });
    } catch (e) { W.connecting = false; W.syncError = e.message || String(e); }
    rerender();
  };
  H["sync-now"] = () => Store.syncNow();
  H["sync-overwrite"] = () => { Store.overwriteDamaged = true; Store.syncNow().then(() => { if (Store.status.state === "ok") A.showToast("GitHub now has this device's copy. The damaged one is still in Earlier versions."); }); };
  H["sync-rekey"] = () => { W.rekey = true; W.rekeyErr = ""; rerender(); const el = document.getElementById("s-newtoken"); if (el) el.focus(); };
  H["rekey-cancel"] = () => { W.rekey = false; W.rekeyErr = ""; rerender(); };
  A.submitHandlers.rekey = async (f) => {
    const token = f.querySelector("[name=token]").value;
    W.rekeyBusy = true; W.rekeyErr = ""; rerender();
    try { await Store.setToken(token); W.rekey = false; A.showToast("New key saved. Syncing works again."); Health.refresh(true); }
    catch (e) { W.rekeyErr = e.message || String(e); }
    W.rekeyBusy = false; rerender();
  };
  /* health */
  const toSection = (id) => { A.go("settings"); setTimeout(() => { const el = document.getElementById(id); if (el) el.scrollIntoView({ block: "start", behavior: "smooth" }); }, 30); };
  H["health-rekey"] = () => { W.rekey = true; toSection("sync"); };
  H["health-check"] = async () => { W.healthBusy = true; rerender(); try { await Health.refresh(true); } finally { W.healthBusy = false; if (S.screen === "settings") rerender(); } };
  H["health-dismiss"] = (el) => Health.dismiss(el.dataset.id);
  H["health-robot-on"] = async () => {
    try { await Store.enableRobot(); A.showToast("The reminder robot is back on."); await Health.refresh(true); }
    catch (e) { A.showToast(e.message || String(e)); }
  };
  H["help-open"] = () => toSection("help");
  function replaceSection(id, html) {
    const sec = document.getElementById(id);
    if (!sec || sec.contains(document.activeElement)) return;
    const tmp = document.createElement("div"); tmp.innerHTML = html;
    if (tmp.firstElementChild) sec.replaceWith(tmp.firstElementChild);
  }
  /* Background checks update only their own banner/panel, never the whole screen
     (so they can't interrupt a tap, a drag or a file you're picking). */
  A.refreshHealth = () => {
    const box = document.getElementById("health-banners");
    if (box) { const html = A.healthBanner(); if (box.innerHTML !== html) box.innerHTML = html; }
    const sec = document.getElementById("health");
    if (sec && !sec.contains(document.activeElement)) { const tmp = document.createElement("div"); tmp.innerHTML = healthSection(); const fresh = tmp.firstElementChild; if (fresh) sec.replaceWith(fresh); else sec.remove(); }
  };
  Health.onChange(() => A.refreshHealth());
  /* earlier versions */
  async function loadVersions(page) {
    W.versionsErr = "";
    try {
      const list = await Store.history(page);
      W.versions = (page > 1 ? W.versions || [] : []).concat(list);
      W.versionsPage = page; W.versionsMore = list.length === 40;
    } catch (e) { W.versionsErr = e.message || String(e); W.versions = W.versions || []; }
    if (S.screen === "versions") rerender();
  }
  H["versions-open"] = () => { W.versions = null; W.preview = null; A.go("versions", {}, true); loadVersions(1); };
  H["versions-more"] = () => loadVersions(W.versionsPage + 1);
  H["version-pick"] = async (el) => {
    const sha = el.dataset.sha;
    if (W.preview && W.preview.sha === sha) { W.preview = null; rerender(); return; }
    W.preview = { sha, doc: null }; W.previewErr = ""; rerender();
    try { const doc = await Store.versionAt(sha); if (W.preview && W.preview.sha === sha) W.preview.doc = doc; }
    catch (e) { W.previewErr = e.message || String(e); }
    if (S.screen === "versions") rerender();
  };
  H["version-restore"] = () => {
    const pv = W.preview; if (!pv || !pv.doc) return;
    const c = (W.versions || []).find((x) => x.sha === pv.sha);
    A.replaceAll(pv.doc);
    Store.overwriteDamaged = true; // restoring also repairs a damaged file on GitHub
    W.preview = null;
    A.back();
    A.showToast(`Restored the version from ${c ? C.fmt(new Date(c.date), true) : "then"}.`);
    Store.syncNow();
  };
  H["sync-disconnect"] = () => { Store.disconnect(); Push.state.devices = []; rerender(); A.showToast("Disconnected. Your data stays on this device."); };

  H["backup-download"] = () => {
    const blob = new Blob([JSON.stringify(A.D(), null, 2) + "\n"], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(A.settings().houseName || "house").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "house"}-backup-${C.iso(A.today())}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  A.changeHandlers["backup-restore"] = async (el) => {
    W.restoreErr = "";
    try {
      const file = el.files && el.files[0]; if (!file) return;
      const doc = C.normalize(JSON.parse(await file.text()));
      if (!doc.tasks.length && !doc.categories.length) throw new Error("That file doesn't have any tasks in it.");
      W.restore = doc;
    } catch (e) { W.restoreErr = e instanceof SyntaxError ? "That file isn't a backup from this app." : e.message; }
    rerender();
  };
  H["restore-yes"] = () => { A.replaceAll(W.restore); W.restore = null; rerender(); A.showToast("Backup restored"); };
  H["restore-no"] = () => { W.restore = null; rerender(); };
  H["raw-open"] = () => A.go("raw", {}, true);
  H["raw-save"] = () => {
    const text = document.getElementById("raw").value;
    W.rawText = text;
    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object") throw new Error("The data must be one { … } object.");
      A.replaceAll(parsed);
      W.rawText = null; W.rawErr = "";
      A.back();
      A.showToast("Saved");
    } catch (e) { W.rawErr = e instanceof SyntaxError ? `That isn't valid JSON: ${e.message}` : e.message; rerender(); }
  };
  H["app-reload"] = () => location.reload();

  async function fileToJpeg(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("That file isn't a picture this browser can open.")); i.src = url; });
      const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(img, 0, 0, w, h);
      return { dataUrl: cv.toDataURL("image/jpeg", 0.82), aspect: Math.min(2, Math.max(0.6, w / h)) };
    } finally { URL.revokeObjectURL(url); }
  }
  A.changeHandlers["pic-file"] = async (el) => {
    const file = el.files && el.files[0]; if (!file) return;
    W.picErr = ""; W.picBusy = true; rerender();
    try {
      const { dataUrl, aspect } = await fileToJpeg(file);
      const { sha } = await Store.setPicture(dataUrl, aspect);
      W.picBusy = false;
      A.updateSettings({ picture: { kind: "photo", sha, aspect: Math.round(aspect * 1000) / 1000 } });
      A.showToast("Picture saved. Tap “Move the category labels” to place them.");
    } catch (e) { W.picBusy = false; W.picErr = e.message || String(e); rerender(); }
  };

  A.screens.settings = renderSettings;
  A.screens.raw = renderRaw;
  A.screens.versions = renderVersions;
})();
