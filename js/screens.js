/* screens.js — Details tab, task screen, category screen and maintenance log. */
(function () {
  "use strict";
  const A = window.App, C = A.C, Icons = window.Icons, Art = window.HouseArt;
  const { S, esc, L } = A;
  const PRIO_HELP = {
    critical: "Turns red the day it is due and stays at the top of Do now.",
    normal: "Turns red on the house once it is late.",
    low: "Never turns the house red. Listed under Low priority instead."
  };
  const T = { otherDate: false, confirmDelete: false, editOpen: false, editing: null, catDelete: false };
  A.beforeGo = (screen) => {
    if (screen !== "task") Object.assign(T, { otherDate: false, confirmDelete: false, editing: T._keepEditing ? T.editing : null });
    if (screen !== "category") T.catDelete = false;
    T._keepEditing = false;
  };
  A.afterRender = () => {
    // Focus the name of something you just created, ready to type over.
    const f = document.querySelector("[data-fresh]");
    if (f && S.fresh[f.dataset.fresh]) { delete S.fresh[f.dataset.fresh]; f.focus(); f.select(); }
  };

  function pill(st) {
    const tn = A.tone(st);
    const txt = st.state === "ok" ? C.fmt(st.next, st.next.getFullYear() !== A.today().getFullYear()) : st.low && st.state !== "ok" ? `Low · ${A.statusText(st).toLowerCase()}` : A.statusText(st).replace(/^Due in /, "").replace(/ days late$/, "d late").replace(/ day late$/, "d late");
    return `<span class="pill ${tn}">${esc(txt)}</span>`;
  }
  function bar(st) {
    const w = st.never ? 100 : Math.max(2, Math.min(100, Math.round(st.f * 100)));
    return `<span class="bar"><span class="bar-fill ${A.tone(st)}" style="width:${w}%"></span></span>`;
  }
  function cadShort(c) {
    const u = { days: "d", weeks: "wk", months: "mo", years: "yr" }[c.unit] || c.unit;
    return c.n === 1 ? `Every ${c.unit.replace(/s$/, "")}` : `Every ${c.n} ${u}`;
  }
  function lastLine(t, st) {
    if (st.last) return `${cadShort(t.cadence)} · last ${C.fmt(st.last, st.last.getFullYear() !== A.today().getFullYear())}`;
    return C.cadLabel(t.cadence);
  }

  /* ---------- Details ---------- */
  function card(t, st) {
    return `<button type="button" class="tcard ${st.low ? "low" : ""}" data-act="open" data-id="${esc(t.id)}">
      <span class="tcard-top">${Icons.livingIcon(t.icon, st.f, 64)}${pill(st)}</span>
      <span class="tcard-name">${esc(t.name)}</span>
      <span class="tcard-sub">${esc(lastLine(t, st))}</span>
      ${bar(st)}
    </button>`;
  }
  function groupCard(name, rows) {
    const sorted = rows.slice().sort(C.sortRows);
    const attention = sorted.find((r) => r.st.bucket !== "ok");
    const headPill = attention ? pill(attention.st) : `<span class="pill green">Next ${esc(C.fmt(sorted[0].st.next))}</span>`;
    const c0 = rows[0].t.cadence;
    const same = rows.every((r) => r.t.cadence.n === c0.n && r.t.cadence.unit === c0.unit);
    const cols = Math.min(3, rows.length);
    return `<div class="tcard wide">
      <div class="tcard-head"><span><span class="tcard-name">${esc(name)}</span><span class="tcard-sub">${esc(same ? C.cadLabel(c0) : "Different schedules")} · ${rows.length} items</span></span>${headPill}</div>
      <div class="purifiers" style="grid-template-columns:repeat(${cols}, minmax(0, 1fr))">${rows.map(({ t, st }) => `<button type="button" class="purifier" data-act="open" data-id="${esc(t.id)}">
          ${Icons.livingIcon(t.icon, st.f, 58)}
          <span class="p-name">${esc(t.short || t.name)}</span>
          <span class="p-sub num ${A.tone(st) === "red" ? "late" : ""}">${st.never ? "Never done" : st.state === "late" ? esc(A.statusText(st)) : Math.round(Math.min(1, st.f) * 100) + "% · " + esc(C.fmt(st.next))}</span>
        </button>`).join("")}</div>
    </div>`;
  }

  function renderDetails() {
    const sum = A.summary();
    const total = sum.rows.length || 1;
    const pct = (n) => (100 * n / total).toFixed(1);
    const order = { now: 0, soon: 1, ok: 2, low: 3 };
    const sections = A.cats().map((c) => {
      const rows = sum.rows.filter((r) => r.t.category === c.id);
      const singles = rows.filter((r) => !r.t.group).sort((a, b) => order[a.st.bucket] - order[b.st.bucket] || C.sortRows(a, b));
      const groups = {};
      rows.filter((r) => r.t.group).forEach((r) => { (groups[r.t.group] = groups[r.t.group] || []).push(r); });
      return `<section class="cat-section" id="cat-${esc(c.id)}" aria-labelledby="h-${esc(c.id)}">
        <h2 class="cat-h" id="h-${esc(c.id)}"><span class="cat-name">${A.shape(c, 12)}${esc(c.name)}</span>
          <span class="btn-row" style="flex-wrap:nowrap"><button type="button" class="mini-btn" data-act="add-task" data-cat="${esc(c.id)}" aria-label="Add a task to ${esc(c.name)}">${L("plus", 14, 2.4)}Add</button><button type="button" class="mini-btn" data-act="edit-cat" data-cat="${esc(c.id)}" aria-label="Edit ${esc(c.name)}">${L("edit", 14)}Edit</button></span></h2>
        ${rows.length ? `${singles.length ? `<div class="cards">${singles.map((r) => card(r.t, r.st)).join("")}</div>` : ""}${Object.entries(groups).map(([g, rs]) => groupCard(g, rs)).join("")}` : `<p class="panel-note">Nothing here yet. Tap Add to put a task in ${esc(c.name)}.</p>`}
      </section>`;
    }).join("");
    return `<main class="screen">
      <header class="head-row"><div><h1 class="headline">Details</h1><p class="subline">${C.plural(sum.rows.length, "task")} · tap one to check it off, see its history or change anything about it</p></div>
        <button type="button" class="log-btn" data-act="open-log">${L("log", 18)}Log</button></header>
      <div class="stack-bar" aria-hidden="true">
        ${sum.now.length ? `<i style="width:${pct(sum.now.length)}%;background:var(--red)"></i>` : ""}
        ${sum.soon.length ? `<i style="width:${pct(sum.soon.length)}%;background:var(--amber)"></i>` : ""}
        ${sum.ok.length ? `<i style="width:${pct(sum.ok.length)}%;background:var(--green)"></i>` : ""}
        ${sum.low.length ? `<i style="width:${pct(sum.low.length)}%;background:var(--gray-bar)"></i>` : ""}
      </div>
      <p class="stack-key"><span class="t-red">${sum.now.length} to do</span><span class="t-amber">${sum.soon.length} due soon</span><span class="t-green">${sum.ok.length} on track</span>${sum.low.length ? `<span class="t-gray">${sum.low.length} low priority</span>` : ""}</p>
      ${sections}
      <div class="btn-row">
        <button type="button" class="add-btn" style="flex:1" data-act="add-task">${L("plus", 18, 2.2)}Add a task</button>
        <button type="button" class="add-btn" style="flex:1" data-act="add-cat">${L("tag", 18)}Add a category</button>
      </div>
    </main>`;
  }

  /* ---------- How-to guide ---------- */
  const ytId = (url) => { const m = /(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/.exec(String(url || "")); return m ? m[1] : null; };
  const ytSearch = (t) => "https://www.youtube.com/results?search_query=" + encodeURIComponent("how to " + t.name.replace(/[·&]/g, " "));
  const safeUrl = (u) => /^https?:\/\//i.test(String(u || "")) ? String(u) : "#";
  function stepIcon(text) {
    const t = text.toLowerCase();
    const rules = [[/unplug|breaker|turn (it |the \w+ )?off|switch (it )?off|shut off|power off|turn off|\bis off\b|thermostat to off/, "power"], [/ladder/, "ladder"],
      [/vacuum|brush|scrub|sweep|wipe|sand|dust/, "brush"], [/rinse|flush|hose|soak|pour|vinegar|spray|water/, "drop"],
      [/unscrew|screw|wrench|clamp|cover|cap|grille|housing|remove/, "wrench"], [/filter|cartridge/, "furnaceFilter"],
      [/minutes|wait|dry|hour/, "clock"], [/check|test|look|make sure|confirm/, "search"], [/book|call|ask/, "log"]];
    for (const [re, icon] of rules) if (re.test(t)) return icon;
    return "check";
  }
  const LEVEL = { easy: "Easy", medium: "Medium", hard: "Hard", pro: "Pro job" };
  function guideCard(t) {
    const g = t.guide;
    if (!g || !(g.steps || []).length) {
      return `<section class="card panel guide" id="howto">
        <div class="panel-top"><h2 class="panel-h">How to do it</h2></div>
        <p class="panel-note">No how-to written for this one yet.</p>
        <div class="btn-row"><a class="btn small yt" data-yt href="${ytSearch(t)}" target="_blank" rel="noopener">${L("play", 16, 2.4)}Find videos on YouTube</a><button type="button" class="btn small" data-act="guide-edit">${L("edit", 16)}Write the steps</button></div>
      </section>`;
    }
    const level = String(g.level || "").toLowerCase();
    const vids = (g.videos || []).filter((v) => v && v.url);
    return `<section class="card panel guide" id="howto">
      <div class="panel-top"><h2 class="panel-h">How to do it</h2><button type="button" class="mini-btn" data-act="guide-edit">${L("edit", 14)}Edit</button></div>
      <div class="guide-meta">${g.time ? `<span class="gchip">${L("clock", 14)}${esc(g.time)}</span>` : ""}${LEVEL[level] ? `<span class="gchip lv-${level}">${esc(LEVEL[level])}</span>` : ""}${vids.length ? `<a class="gchip" href="#howto-videos">${L("play", 12, 2.6)}${C.plural(vids.length, "video")}</a>` : ""}</div>
      ${g.why ? `<p class="guide-why">${esc(g.why)}</p>` : ""}
      ${(g.supplies || []).length ? `<div class="guide-h">You'll need</div><ul class="supplies">${g.supplies.map((x) => `<li>${L("box", 15)}<span>${esc(x)}</span></li>`).join("")}</ul>` : ""}
      ${g.safety ? `<div class="callout warn">${L("warn", 18, 2.2)}<span>${esc(g.safety)}</span></div>` : ""}
      <div class="guide-h">Steps <span class="guide-hint">tap each one as you go</span></div>
      <ol class="gsteps">${g.steps.map((x, i) => `<li data-act="guide-step" role="button" tabindex="0"><span class="gnum">${i + 1}</span><span class="gico">${L(stepIcon(x), 16)}</span><span class="gtext">${esc(x)}</span></li>`).join("")}</ol>
      ${(g.tips || []).length ? `<div class="callout tip">${L("bulb", 18, 2)}<ul>${g.tips.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
      ${vids.length ? `<div class="guide-h" id="howto-videos">Watch how</div><div class="videos">${vids.map((v) => {
        const id = ytId(v.url);
        const gone = window.Health && window.Health.brokenVideos().includes(v.url); // found by the monthly check
        return `<a class="vcard${gone ? " gone" : ""}" href="${esc(safeUrl(v.url))}" target="_blank" rel="noopener"><span class="vthumb" ${id ? `style="background-image:url('https://i.ytimg.com/vi/${id}/mqdefault.jpg')"` : ""}><span class="vplay">${L("play", 16, 2.4)}</span></span><span class="vtitle">${esc(v.title || "Video")}</span><span class="vby">${gone ? "No longer on YouTube · tap Edit to replace it" : esc(v.by ? "YouTube · " + v.by : "YouTube")}</span></a>`;
      }).join("")}</div>` : ""}
      ${(g.links || []).filter((x) => x && x.url).map((x) => `<a class="glink" href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener">${L("link", 16)}<span>${esc(x.title || x.url)}</span></a>`).join("")}
      <a class="btn link" data-yt style="align-self:flex-start;padding:0;min-height:36px" href="${ytSearch(t)}" target="_blank" rel="noopener">${L("search", 16)}More videos on YouTube</a>
    </section>`;
  }
  function renderGuideEdit() {
    const t = A.byId(S.taskId); if (!t) return `<main class="screen"><button type="button" class="back" data-act="back">${L("back", 20, 2.2)}Back</button></main>`;
    const g = t.guide || {};
    const lines = (a) => esc((a || []).join("\n"));
    const vlines = (a) => esc((a || []).map((v) => `${v.title || ""} | ${v.url || ""}`).join("\n"));
    const level = String(g.level || "easy").toLowerCase();
    return `<main class="screen">
      <button type="button" class="back" data-act="back">${L("back", 20, 2.2)}${esc(t.name)}</button>
      <header><h1 class="headline">How-to</h1><p class="subline">Write it the way you'd want to read it next time. One item per line.</p></header>
      <form class="card panel" data-form="guide">
        <div class="two-col"><div class="field"><label class="field-label" for="g-time">Takes about</label><input id="g-time" name="time" class="text" value="${esc(g.time || "")}" placeholder="20 min"></div>
        <div class="field"><label class="field-label" for="g-level">Difficulty</label><select id="g-level" name="level" class="text select">${Object.entries(LEVEL).map(([k, v]) => `<option value="${k}" ${k === level ? "selected" : ""}>${v}</option>`).join("")}</select></div></div>
        <div class="field"><label class="field-label" for="g-why">Why it matters</label><textarea id="g-why" name="why" rows="2">${esc(g.why || "")}</textarea></div>
        <div class="field"><label class="field-label" for="g-sup">You'll need</label><textarea id="g-sup" name="supplies" rows="4" placeholder="Replacement filter (16×25×1)">${lines(g.supplies)}</textarea></div>
        <div class="field"><label class="field-label" for="g-steps">Steps</label><textarea id="g-steps" name="steps" rows="8" placeholder="Turn the system off.">${lines(g.steps)}</textarea></div>
        <div class="field"><label class="field-label" for="g-safety">Safety</label><textarea id="g-safety" name="safety" rows="2">${esc(g.safety || "")}</textarea></div>
        <div class="field"><label class="field-label" for="g-tips">Tips</label><textarea id="g-tips" name="tips" rows="3">${lines(g.tips)}</textarea></div>
        <div class="field"><label class="field-label" for="g-vids">Videos</label><textarea id="g-vids" name="videos" rows="3" placeholder="Title | https://www.youtube.com/watch?v=…">${vlines(g.videos)}</textarea><p class="field-help">One per line: a title, a bar ( | ), then the YouTube link.</p></div>
        <div class="field"><label class="field-label" for="g-links">Other links</label><textarea id="g-links" name="links" rows="2" placeholder="Maker's manual | https://…">${vlines(g.links)}</textarea></div>
        <div class="btn-row"><button type="submit" class="btn primary" style="margin:0">Save</button><button type="button" class="btn" data-act="back">Cancel</button></div>
        ${t.guide ? `<button type="button" class="btn link danger-link" data-act="guide-remove">Remove this how-to</button>` : ""}
      </form>
    </main>`;
  }

  /* ---------- Task screen ---------- */
  function niceDate(d) { const x = C.parse(d); return `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][x.getDay()]}, ${C.fmt(x, true)}`; }
  function gapNote(d, i, hist) {
    if (i === hist.length - 1) return "First logged";
    const days = Math.round((C.parse(d) - C.parse(hist[i + 1])) / 86400000);
    return days < 60 ? `${days} days after the one before` : `${Math.round(days / 30.4)} months after the one before`;
  }
  function histRow(d, i, hist) {
    const todayIso = C.iso(A.today());
    if (T.editing === d) {
      return `<li class="editing"><form class="date-row" data-form="edit-date" data-d="${d}"><label for="edit-date" class="sr">New date</label><input id="edit-date" type="date" max="${todayIso}" value="${d}" required><button type="submit" class="btn small">Save</button><button type="button" class="btn small ghost" data-act="hist-edit-cancel">Cancel</button></form></li>`;
    }
    return `<li><span class="dot" style="background:var(--green)"></span><span class="hist-text"><span class="num">${esc(niceDate(d))}</span><span class="hist-sub">${esc(gapNote(d, i, hist))}</span></span>
      <button type="button" class="icon-btn" data-act="hist-edit" data-d="${d}" aria-label="Change the date of ${esc(niceDate(d))}">${L("edit", 16, 2)}</button>
      <button type="button" class="icon-btn" data-act="hist-remove" data-d="${d}" aria-label="Remove ${esc(niceDate(d))}">${L("x", 16, 2.2)}</button></li>`;
  }
  function backLabel() {
    const p = S.stack[S.stack.length - 1];
    return !p ? "Back" : { home: "Home", details: "Details", log: "Log", category: "Category", settings: "Settings", task: "Task" }[p.screen] || "Back";
  }

  function renderTask() {
    const t = A.byId(S.taskId);
    if (!t) return `<main class="screen"><button type="button" class="back" data-act="back">${L("back", 20, 2.2)}${backLabel()}</button><p>That task no longer exists.</p></main>`;
    const st = A.statusOf(t);
    const todayIso = C.iso(A.today());
    const doneToday = t.history.includes(todayIso);
    const cat = A.catOf(t.category);
    const hist = t.history.slice().sort().reverse();
    const fresh = S.fresh[t.id];
    const open = T.editOpen || fresh;
    const groups = Array.from(new Set(A.D().tasks.map((x) => x.group).filter(Boolean)));
    const emoji = Icons.isEmoji(t.icon) ? t.icon.slice(6) : "";

    return `<main class="screen">
      <button type="button" class="back" data-act="back">${L("back", 20, 2.2)}${backLabel()}</button>
      <section class="card hero">
        ${Icons.livingIcon(t.icon, st.f, 112)}
        <h1 class="hero-name">${esc(t.name)}</h1>
        <div class="chips"><button type="button" class="chip" style="background:${A.tint(cat.color)};border:0;cursor:pointer" data-act="edit-cat" data-cat="${esc(cat.id)}">${A.shape(cat)}${esc(cat.name)}</button><span class="pill ${A.tone(st)}">${esc(doneToday ? "Done today" : A.statusText(st))}</span></div>
        <p class="hero-sub">${st.never ? "No record yet" : st.last ? `Last done ${esc(C.fmt(st.last, true))}` : "Not done yet"} · next due ${esc(st.never ? "now" : C.fmt(st.next, true))}</p>
        ${doneToday
          ? `<div class="done-row"><button type="button" class="btn ghost" data-act="hist-edit" data-d="${todayIso}">${L("edit", 18)}Change date</button><button type="button" class="btn ghost" data-act="undo-today">Undo</button></div>`
          : `<button type="button" class="btn primary" data-act="done-here">${L("check", 20, 2.6)}Mark done today</button>`}
        ${T.otherDate
          ? `<form class="date-row" data-form="other-date"><label for="other-date" class="sr">Date done</label><input id="other-date" type="date" max="${todayIso}" value="${todayIso}" required><button type="submit" class="btn small">Save</button><button type="button" class="btn small ghost" data-act="other-date-cancel">Cancel</button></form>`
          : `<button type="button" class="btn link" data-act="other-date">Done on a different day</button>`}
      </section>

      ${guideCard(t)}

      <section class="card panel" id="history">
        <div class="panel-top"><h2 class="panel-h">Maintenance history</h2><span class="panel-note num">${hist.length ? C.plural(hist.length, "time") : ""}</span></div>
        ${hist.length ? `<ul class="hist">${hist.map((d, i) => histRow(d, i, hist)).join("")}</ul>` : `<p class="panel-note">Nothing logged yet. Mark it done to start the history.</p>`}
      </section>

      <section class="card panel">
        <h2 class="panel-h">How often</h2>
        <div class="stepper">
          <button type="button" class="step" data-act="cad-dec" aria-label="Less often">−</button>
          <div class="step-val num">${esc(C.cadLabel(t.cadence))}</div>
          <button type="button" class="step" data-act="cad-inc" aria-label="More time between">+</button>
        </div>
        <div class="seg square" style="--n:4" role="radiogroup" aria-label="Unit">
          ${C.UNITS.map((u) => `<button type="button" role="radio" aria-checked="${t.cadence.unit === u}" data-act="unit" data-v="${u}">${u[0].toUpperCase() + u.slice(1)}</button>`).join("")}
        </div>
        ${!hist.length ? `<div class="field"><label class="field-label" for="first-due">First due (optional)</label>
          <div class="date-row" style="justify-content:flex-start"><input id="first-due" type="date" value="${t.firstDue || ""}" data-change="first-due">${t.firstDue ? `<button type="button" class="btn small ghost" data-act="first-due-clear">Clear</button>` : ""}</div>
          <p class="field-help">Until it's done once, it counts as due ${t.firstDue ? "on this date" : "now"}.</p></div>` : ""}
      </section>

      <section class="card panel">
        <h2 class="panel-h">Priority</h2>
        <div class="seg square" style="--n:3" role="radiogroup" aria-label="Priority">
          ${C.PRIORITIES.map((p) => `<button type="button" role="radio" aria-checked="${t.priority === p}" data-act="prio" data-v="${p}">${p[0].toUpperCase() + p.slice(1)}</button>`).join("")}
        </div>
        <p class="panel-note">${esc(PRIO_HELP[t.priority] || PRIO_HELP.normal)}</p>
      </section>

      <section class="card panel row-panel">
        <div><div class="panel-title">Include in reminders</div><div class="panel-note">Show up in your reminder notifications when it's due.</div></div>
        <button type="button" class="switch" role="switch" aria-checked="${t.remind !== false}" aria-label="Include in reminders" data-act="remind"><span></span></button>
      </section>

      <section class="card panel">
        <label class="panel-h" for="notes">Notes</label>
        <textarea id="notes" rows="4" data-bind="task:notes" placeholder="Filter model, where you buy it, how-to link…">${esc(t.notes || "")}</textarea>
      </section>

      <section class="card panel">
        <button type="button" class="disclosure" data-act="edit-toggle" aria-expanded="${open}">Name, category, icon &amp; more<span>${open ? "−" : "+"}</span></button>
        ${open ? `
        <div class="field"><label class="field-label" for="t-name">Name</label>
        <input id="t-name" class="text" data-bind="task:name" data-live="title" ${fresh ? `data-fresh="${esc(t.id)}"` : ""} value="${esc(t.name)}"></div>
        <div class="field"><div class="field-label">Category</div>
        <div class="chip-pick" role="radiogroup" aria-label="Category">
          ${A.cats().map((c) => `<button type="button" role="radio" aria-checked="${t.category === c.id}" data-act="task-cat" data-v="${esc(c.id)}">${A.shape(c)}${esc(c.name)}</button>`).join("")}
          <button type="button" data-act="task-new-cat">${L("plus", 14, 2.4)}New category</button>
        </div></div>
        <div class="field"><div class="field-label">Icon</div>
        <div class="icon-grid" role="radiogroup" aria-label="Icon">
          ${Icons.keys.map((k) => `<button type="button" role="radio" aria-checked="${t.icon === k}" data-act="icon" data-v="${k}">${Icons.livingIcon(k, 0.5, 40)}<span>${esc(Icons.LABELS[k])}</span></button>`).join("")}
        </div>
        <form class="emoji-row" data-form="emoji"><label for="t-emoji" class="sr">Emoji icon</label><input id="t-emoji" class="text" name="emoji" maxlength="16" autocomplete="off" placeholder="Or use any emoji, like 🧯" value="${esc(emoji)}"><button type="submit" class="btn small">Use</button></form></div>
        <div class="field"><label class="field-label" for="t-group">Show on one card with… (optional)</label>
        <input id="t-group" class="text" list="group-names" data-bind="task:group" value="${esc(t.group || "")}" placeholder="A group name, like Air purifier filters">
        <datalist id="group-names">${groups.map((g) => `<option value="${esc(g)}"></option>`).join("")}</datalist>
        <p class="field-help">Tasks with the same group name share one card in Details.</p></div>
        <div class="field" id="short-field" ${t.group ? "" : "hidden"}><label class="field-label" for="t-short">Label on that card</label><input id="t-short" class="text" data-bind="task:short" value="${esc(t.short || "")}" placeholder="${esc(t.name)}"></div>
        <div class="btn-row">
          <button type="button" class="btn small" data-act="task-dup">${L("copy", 16)}Duplicate</button>
          ${T.confirmDelete ? "" : `<button type="button" class="btn small" style="color:var(--red-ink)" data-act="delete-ask">${L("trash", 16)}Delete task</button>`}
        </div>
        ${T.confirmDelete ? `<div class="confirm"><span>Delete this task and its history?</span><button type="button" class="btn small danger" data-act="delete-yes">Delete</button><button type="button" class="btn small ghost" data-act="delete-no">Keep</button></div>` : ""}` : ""}
      </section>
    </main>`;
  }

  /* ---------- Category screen ---------- */
  function renderCategory() {
    const c = A.D().categories.find((x) => x.id === S.catId);
    if (!c) return `<main class="screen"><button type="button" class="back" data-act="back">${L("back", 20, 2.2)}${backLabel()}</button><p>That category no longer exists.</p></main>`;
    const tasks = A.D().tasks.filter((t) => t.category === c.id).map((t) => ({ t, st: A.statusOf(t) })).sort(C.sortRows);
    const others = A.cats().filter((x) => x.id !== c.id);
    const fresh = S.fresh[c.id];
    const inPalette = C.PALETTE.some((p) => p.hex.toUpperCase() === c.color.toUpperCase());
    return `<main class="screen">
      <button type="button" class="back" data-act="back">${L("back", 20, 2.2)}${backLabel()}</button>
      <section class="card hero">
        ${A.shape(c, 44)}
        <h1 class="hero-name">${esc(c.name)}</h1>
        <p class="hero-sub">${C.plural(tasks.length, "task")}</p>
      </section>
      <section class="card panel">
        <label class="panel-h" for="c-name">Name</label>
        <input id="c-name" class="text" data-bind="cat:name" data-live="title" ${fresh ? `data-fresh="${esc(c.id)}"` : ""} value="${esc(c.name)}">
      </section>
      <section class="card panel">
        <h2 class="panel-h">Color</h2>
        <div class="swatches" role="radiogroup" aria-label="Color">
          ${C.PALETTE.map((p) => `<button type="button" role="radio" aria-checked="${p.hex.toUpperCase() === c.color.toUpperCase()}" aria-label="${p.name}" title="${p.name}" data-act="cat-color" data-v="${p.hex}" style="background:${p.hex}"></button>`).join("")}
          <label title="Any color" style="${inPalette ? "" : `background:${c.color};border:2px solid var(--fg)`}">${inPalette ? L("plus", 18, 2.4) : ""}<span class="sr">Pick any color</span><input type="color" value="${c.color}" data-change="cat-color"></label>
        </div>
      </section>
      <section class="card panel">
        <h2 class="panel-h">Shape</h2>
        <div class="shape-pick" role="radiogroup" aria-label="Shape">
          ${C.SHAPES.map((sh) => `<button type="button" role="radio" aria-checked="${c.shape === sh}" aria-label="${sh}" data-act="cat-shape" data-v="${sh}">${Art.shapeIcon(sh, c.color, 22)}</button>`).join("")}
        </div>
        <p class="panel-note">The shape marks this category on the year wheel and its label, so it's easy to spot even when colors look alike.</p>
      </section>
      <section class="card panel">
        <div class="toggle-row"><span>Show on the house picture<small>A label with its to-do count</small></span>
          <button type="button" class="switch" role="switch" aria-checked="${c.showOnHouse}" aria-label="Show on the house picture" data-act="cat-house"><span></span></button></div>
        ${c.showOnHouse ? `<button type="button" class="btn ghost" data-act="cat-move">${L("move", 18)}Move its label on the house</button>` : ""}
      </section>
      <section class="card list" aria-label="Tasks in ${esc(c.name)}">
        <div class="list-head">Tasks</div>
        ${tasks.length ? tasks.map((r) => A.rowHTML(r)).join("") : `<div class="all-clear" style="color:var(--muted)">No tasks in this category yet.</div>`}
        <div style="padding:10px 8px 10px 0"><button type="button" class="btn ghost" style="margin:0" data-act="add-task" data-cat="${esc(c.id)}">${L("plus", 18, 2.2)}Add a task here</button></div>
      </section>
      <section class="card panel danger-zone">
        ${!others.length ? `<p class="panel-note">This is your only category, so it can't be deleted. Add another one first.</p>`
          : T.catDelete ? `<div class="field">${tasks.length ? `<label class="field-label" for="move-to">Move its ${C.plural(tasks.length, "task")} to</label>
              <select id="move-to" class="text select">${others.map((o) => `<option value="${esc(o.id)}">${esc(o.name)}</option>`).join("")}</select>` : `<p class="panel-note">Delete this empty category?</p>`}
              <div class="btn-row"><button type="button" class="btn small danger" data-act="cat-delete-yes">Delete category</button><button type="button" class="btn small ghost" data-act="cat-delete-no">Keep</button></div></div>`
          : `<button type="button" class="btn link danger-link" data-act="cat-delete-ask">${L("trash", 16)}Delete this category</button>`}
      </section>
    </main>`;
  }

  /* ---------- Maintenance log ---------- */
  function renderLog() {
    const entries = [];
    for (const t of A.D().tasks) for (const d of t.history) entries.push({ t, d });
    entries.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.t.name.localeCompare(b.t.name)));
    let html = "", curKey = "";
    for (const { t, d } of entries) {
      const x = C.parse(d), key = `${C.MONTH_NAME[x.getMonth()]} ${x.getFullYear()}`;
      const c = A.catOf(t.category);
      if (key !== curKey) { if (curKey) html += `</div>`; html += `<h2 class="log-month">${key}</h2><div class="card list">`; curKey = key; }
      html += `<div class="row">
        <button type="button" class="row-main" data-act="open" data-id="${esc(t.id)}">
          <span class="row-icon" style="background:${A.tint(c.color)};color:${c.color}">${L(t.icon, 18)}</span>
          <span class="row-text"><span class="row-title">${esc(t.name)}</span><span class="row-sub num">${esc(niceDate(d))}</span></span>
        </button>
        <button type="button" class="check" data-act="log-edit" data-id="${esc(t.id)}" data-d="${d}" aria-label="Change the date for ${esc(t.name)} on ${esc(niceDate(d))}">${L("edit", 16, 2)}</button>
      </div>`;
    }
    if (curKey) html += `</div>`;
    return `<main class="screen">
      <button type="button" class="back" data-act="back">${L("back", 20, 2.2)}${backLabel()}</button>
      <header><h1 class="headline">Maintenance log</h1><p class="subline">${C.plural(entries.length, "check-off")}, newest first. Tap one to open it, or the pencil to fix its date.</p></header>
      ${html || `<p class="panel-note">Nothing logged yet.</p>`}
    </main>`;
  }

  /* ---------- handlers ---------- */
  const H = A.handlers;
  const cur = () => A.byId(S.taskId);
  const curCat = () => A.D().categories.find((c) => c.id === S.catId);
  const rerender = () => A.render(true);
  A.editEntry = (id, d) => {
    T.editing = d; T._keepEditing = true;
    if (S.screen === "task" && S.taskId === id) A.render(true);
    else A.go("task", { taskId: id }, true);
    const el = document.getElementById("history"); if (el) el.scrollIntoView({ block: "start" });
    const inp = document.getElementById("edit-date"); if (inp) inp.focus({ preventScroll: true });
  };
  H["open-log"] = () => A.go("log", {}, true);
  H["log-edit"] = (el) => A.editEntry(el.dataset.id, el.dataset.d);
  H["hist-edit"] = (el) => { T.editing = el.dataset.d; rerender(); const inp = document.getElementById("edit-date"); if (inp) inp.focus(); };
  H["hist-edit-cancel"] = () => { T.editing = null; rerender(); };
  H["done-here"] = () => A.markDone(S.taskId);
  H["undo-today"] = () => A.undoDone(S.taskId, C.iso(A.today()));
  H["other-date"] = () => { T.otherDate = true; rerender(); };
  H["other-date-cancel"] = () => { T.otherDate = false; rerender(); };
  H["cad-dec"] = () => { const t = cur(); A.updateTask(t.id, { cadence: { n: Math.max(1, t.cadence.n - 1), unit: t.cadence.unit } }); };
  H["cad-inc"] = () => { const t = cur(); A.updateTask(t.id, { cadence: { n: Math.min(999, t.cadence.n + 1), unit: t.cadence.unit } }); };
  H.unit = (el) => { const t = cur(); A.updateTask(t.id, { cadence: { n: t.cadence.n, unit: el.dataset.v } }); };
  H["first-due-clear"] = () => { const t = cur(); delete t.firstDue; A.updateTask(t.id, {}); };
  H.prio = (el) => A.updateTask(S.taskId, { priority: el.dataset.v });
  H.remind = () => { const t = cur(); A.updateTask(t.id, { remind: t.remind === false }); };
  H["hist-remove"] = (el) => {
    const t = cur(), d = el.dataset.d;
    A.updateTask(t.id, { history: t.history.filter((x) => x !== d) });
    A.showToast(`Removed ${C.fmt(C.parse(d), true)}`, () => { const tt = A.byId(t.id); if (tt) A.updateTask(t.id, { history: tt.history.concat(d).sort() }); });
  };
  H["edit-toggle"] = () => { T.editOpen = !(T.editOpen || S.fresh[S.taskId]); delete S.fresh[S.taskId]; T.confirmDelete = false; rerender(); };
  H["task-cat"] = (el) => A.updateTask(S.taskId, { category: el.dataset.v });
  H["task-new-cat"] = () => {
    const c = A.addCategory({});
    A.updateTask(S.taskId, { category: c.id }, true);
    S.fresh[c.id] = true;
    A.go("category", { catId: c.id }, true);
  };
  H.icon = (el) => A.updateTask(S.taskId, { icon: el.dataset.v });
  H["task-dup"] = () => {
    const copy = A.duplicateTask(S.taskId); if (!copy) return;
    S.fresh[copy.id] = true; T.editOpen = true;
    S.taskId = copy.id; A.render(); window.scrollTo(0, 0);
    A.showToast("Copied. You're editing the copy now.");
  };
  H["delete-ask"] = () => { T.confirmDelete = true; rerender(); };
  H["delete-no"] = () => { T.confirmDelete = false; rerender(); };
  H["delete-yes"] = () => {
    const t = A.deleteTask(S.taskId); if (!t) return;
    Object.assign(T, { confirmDelete: false, editOpen: false });
    A.back();
    A.showToast(`Deleted ${t.name}`, () => A.restoreTask(t));
  };
  H["add-task"] = (el) => {
    const t = A.addTask({ category: el.dataset.cat || (S.screen === "category" ? S.catId : undefined) });
    S.fresh[t.id] = true; T.editOpen = true;
    A.go("task", { taskId: t.id }, true);
  };
  H["add-cat"] = () => {
    const c = A.addCategory({});
    S.fresh[c.id] = true;
    A.go("category", { catId: c.id }, true);
  };
  H["edit-cat"] = (el) => A.go("category", { catId: el.dataset.cat }, true);
  H["cat-color"] = (el) => A.updateCategory(S.catId, { color: el.dataset.v });
  H["cat-shape"] = (el) => A.updateCategory(S.catId, { shape: el.dataset.v });
  H["cat-house"] = () => { const c = curCat(); A.updateCategory(c.id, { showOnHouse: !c.showOnHouse }); };
  H["cat-move"] = () => { S.layoutEdit = true; A.go("home", { visual: "house", month: null }); };
  H["cat-delete-ask"] = () => { T.catDelete = true; rerender(); };
  H["cat-delete-no"] = () => { T.catDelete = false; rerender(); };
  H["cat-delete-yes"] = () => {
    const c = curCat(); if (!c) return;
    const sel = document.getElementById("move-to");
    const others = A.cats().filter((x) => x.id !== c.id);
    const moveTo = sel ? sel.value : others[0].id;
    A.deleteCategory(c.id, moveTo);
    T.catDelete = false;
    A.back();
    A.showToast(`Deleted ${c.name}`);
  };

  A.changeHandlers.rerender = () => A.render(true);
  A.changeHandlers["first-due"] = (el) => { const t = cur(); if (!t) return; if (el.value) A.updateTask(t.id, { firstDue: el.value }); else { delete t.firstDue; A.updateTask(t.id, {}); } };
  A.changeHandlers["cat-color"] = (el) => A.updateCategory(S.catId, { color: el.value.toUpperCase() });

  A.submitHandlers["edit-date"] = (f) => {
    const v = f.querySelector("input[type=date]").value; if (!v) return;
    const t = cur(), old = f.dataset.d; T.editing = null;
    if (v === old) { rerender(); return; }
    A.updateTask(t.id, { history: t.history.filter((x) => x !== old).concat(v).sort() });
    A.showToast(`Changed to ${niceDate(v)}`, () => { const tt = A.byId(t.id); if (tt) A.updateTask(t.id, { history: tt.history.filter((x) => x !== v).concat(old).sort() }); });
  };
  A.submitHandlers["other-date"] = (f) => {
    const v = f.querySelector("input[type=date]").value; if (!v) return;
    T.otherDate = false;
    A.markDone(S.taskId, v);
  };
  A.submitHandlers.emoji = (f) => {
    const v = (f.querySelector("input").value || "").trim();
    if (!v) return;
    A.updateTask(S.taskId, { icon: "emoji:" + Array.from(v).slice(0, 4).join("") });
  };

  // Opening a category from Home jumps to it on Details.
  const origRender = A.screens.home;
  A.screens.details = () => {
    const html = renderDetails();
    if (S.focusCat) {
      const id = S.focusCat; S.focusCat = null;
      setTimeout(() => { const el = document.getElementById("cat-" + id); if (el) el.scrollIntoView({ block: "start" }); }, 0);
    }
    return html;
  };
  A.screens.home = origRender;
  A.screens.task = renderTask;
  A.screens.category = renderCategory;
  A.screens.log = renderLog;
  A.screens.guide = renderGuideEdit;
  H["guide-edit"] = () => A.go("guide", { taskId: S.taskId }, true);
  H["guide-step"] = (el) => el.classList.toggle("done");
  H["guide-remove"] = () => { const t = cur(); if (!t) return; const g = t.guide; delete t.guide; A.updateTask(t.id, {}, true); A.back(); A.showToast("How-to removed", () => A.updateTask(t.id, { guide: g })); };
  A.submitHandlers.guide = (f) => {
    const t = cur(); if (!t) return;
    const val = (n) => f.querySelector(`[name=${n}]`).value.trim();
    const list = (n) => val(n).split("\n").map((x) => x.trim()).filter(Boolean);
    const pairs = (n) => list(n).map((x) => { const i = x.lastIndexOf("|"); const title = i >= 0 ? x.slice(0, i).trim() : ""; const url = (i >= 0 ? x.slice(i + 1) : x).trim(); return { title: title || url, url }; }).filter((v) => /^https?:\/\//i.test(v.url));
    const old = t.guide || {};
    const guide = { time: val("time"), level: val("level"), why: val("why"), supplies: list("supplies"), steps: list("steps"), safety: val("safety"), tips: list("tips"),
      videos: pairs("videos").map((v) => Object.assign({}, (old.videos || []).find((o) => o.url === v.url) || {}, v)), links: pairs("links") };
    A.updateTask(t.id, { guide }, true);
    A.back(); A.showToast("How-to saved");
  };
})();
