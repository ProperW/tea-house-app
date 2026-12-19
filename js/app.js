/* app.js — state, every change you can make (actions), the Home screen and navigation.
   Other screens live in screens.js (Details, task, category, log) and settings.js. */
(function () {
  "use strict";
  const C = window.HouseCore, Store = window.Store, Art = window.HouseArt, Icons = window.Icons;

  /* ---------- state ---------- */
  const S = { screen: "home", stack: [], visual: "house", month: null, taskId: null, catId: null, layoutEdit: false, toast: null, fresh: {} };
  const D = () => Store.doc;
  const today = () => C.today();
  const settings = () => D().settings;
  const cats = () => D().categories.slice().sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  const FALLBACK_CAT = { id: "", name: "No category", color: "#4D5B57", shape: "circle", pin: { x: 50, y: 50 }, showOnHouse: false };
  const catOf = (id) => D().categories.find((c) => c.id === id) || FALLBACK_CAT;
  const byId = (id) => D().tasks.find((t) => t.id === id);
  const statusOf = (t) => C.statusOf(t, today(), settings());
  const statusText = (st) => C.statusText(st, today());
  function tint(hex, k) {
    const n = parseInt(String(hex).slice(1), 16); if (!Number.isFinite(n)) return "var(--gray-tint)";
    const m = (v) => Math.round(v + (255 - v) * (k == null ? 0.86 : k));
    return `rgb(${m((n >> 16) & 255)}, ${m((n >> 8) & 255)}, ${m(n & 255)})`;
  }
  function tone(st) { return st.bucket === "now" ? "red" : st.bucket === "soon" ? "amber" : st.bucket === "low" ? "gray" : "green"; }
  function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  const L = (k, s, w) => Icons.lineIcon(k, s, w);
  const shape = (c, size) => Art.shapeIcon(c.shape, c.color, size || 12);

  function summary() {
    const now = today(), s = settings();
    const rows = D().tasks.map((t) => ({ t, st: C.statusOf(t, now, s) }));
    const zones = {};
    for (const c of D().categories) {
      const inCat = rows.filter((r) => r.t.category === c.id && !r.st.low);
      const nNow = inCat.filter((r) => r.st.bucket === "now").length;
      const nSoon = inCat.filter((r) => r.st.bucket === "soon").length;
      zones[c.id] = { state: nNow ? "todo" : nSoon ? "soon" : "ok", now: nNow, soon: nSoon };
    }
    return {
      rows, zones,
      now: rows.filter((r) => r.st.bucket === "now"),
      soon: rows.filter((r) => r.st.bucket === "soon"),
      low: rows.filter((r) => r.st.bucket === "low"),
      ok: rows.filter((r) => r.st.bucket === "ok")
    };
  }

  /* ---------- actions: every change goes through one of these ---------- */
  const stampIt = (o) => { o.updatedAt = C.stamp(); return o; };
  const save = () => Store.commit();

  function markDone(id, dateIso) {
    const t = byId(id); if (!t) return;
    const d = dateIso || C.iso(today());
    if (t.history.includes(d)) { showToast(`Already logged for ${d === C.iso(today()) ? "today" : C.fmt(C.parse(d), true)}`); return; }
    t.history = t.history.concat(d).sort(); stampIt(t); save();
    render(true);
    showToast(`${t.name}: done ${d === C.iso(today()) ? "today" : C.fmt(C.parse(d), true)}`, () => undoDone(id, d), { label: "Change date", fn: () => App.editEntry && App.editEntry(id, d) });
  }
  function undoDone(id, d) {
    const t = byId(id); if (!t) return;
    const i = t.history.lastIndexOf(d);
    if (i >= 0) { t.history = t.history.slice(0, i).concat(t.history.slice(i + 1)); stampIt(t); save(); }
    S.toast = null; render(true);
  }
  function updateTask(id, patch, quiet) {
    const t = byId(id); if (!t) return;
    Object.assign(t, patch); stampIt(t); save();
    if (!quiet) render(true);
  }
  function ensureCategory() {
    if (D().categories.length) return cats()[0];
    return addCategory({ name: "General" });
  }
  function addTask(partial) {
    const cat = (partial && partial.category && D().categories.some((c) => c.id === partial.category)) ? partial.category : ensureCategory().id;
    const t = stampIt(Object.assign({ id: C.uid("task"), name: "New task", icon: "gauge", cadence: { n: 6, unit: "months" }, priority: "normal", history: [], notes: "", remind: true }, partial || {}, { category: cat }));
    D().tasks.push(t); save();
    return t;
  }
  function deleteTask(id) {
    const t = byId(id); if (!t) return;
    D().tasks = D().tasks.filter((x) => x.id !== id);
    D().deleted["task:" + id] = C.stamp();
    save();
    return t;
  }
  function restoreTask(t) {
    delete D().deleted["task:" + t.id];
    D().tasks.push(stampIt(t)); save(); render(true);
  }
  function duplicateTask(id) {
    const t = byId(id); if (!t) return;
    const copy = C.clone(t);
    Object.assign(copy, { id: C.uid("task"), name: t.name + " (copy)", history: [] });
    delete copy.firstDue;
    D().tasks.push(stampIt(copy)); save();
    return copy;
  }
  function addCategory(partial) {
    const list = cats();
    const usedColors = new Set(list.map((c) => c.color.toUpperCase()));
    const usedShapes = new Set(list.map((c) => c.shape));
    const color = (C.PALETTE.find((p) => !usedColors.has(p.hex.toUpperCase())) || C.PALETTE[list.length % C.PALETTE.length]).hex;
    const shp = C.SHAPES.find((s) => !usedShapes.has(s)) || C.SHAPES[list.length % C.SHAPES.length];
    const far = (x, y) => list.every((c) => Math.hypot(c.pin.x - x, c.pin.y - y) > 12);
    const spot = C.PIN_SPOTS.find(([x, y]) => far(x, y)) || [50, 60];
    const c = stampIt(Object.assign({ id: C.uid("cat"), name: "New category", color, shape: shp, pin: { x: spot[0], y: spot[1] }, showOnHouse: true, order: list.length ? Math.max(...list.map((x) => x.order)) + 1 : 0 }, partial || {}));
    D().categories.push(c); save();
    return c;
  }
  function updateCategory(id, patch, quiet) {
    const c = D().categories.find((x) => x.id === id); if (!c) return;
    Object.assign(c, patch); stampIt(c); save();
    if (!quiet) render(true);
  }
  function deleteCategory(id, moveTo) {
    const c = D().categories.find((x) => x.id === id); if (!c) return;
    for (const t of D().tasks) if (t.category === id) { t.category = moveTo; stampIt(t); }
    D().categories = D().categories.filter((x) => x.id !== id);
    D().deleted["cat:" + id] = C.stamp();
    save();
  }
  function moveCategory(id, dir) {
    const list = cats();
    const i = list.findIndex((c) => c.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    list.forEach((c, k) => { if (c.order !== k) { c.order = k; stampIt(c); } });
    save(); render(true);
  }
  function updateSettings(patch, quiet) {
    const s = settings();
    for (const [k, v] of Object.entries(patch)) {
      if (v && typeof v === "object" && !Array.isArray(v) && s[k] && typeof s[k] === "object") s[k] = Object.assign({}, s[k], v);
      else s[k] = v;
    }
    stampIt(s); save();
    if (!quiet) render(true);
  }
  /* Replace everything (restore a backup / raw edit). Items not in the new data are marked deleted so they don't sync back. */
  function replaceAll(input) {
    const nd = C.normalize(input), now = C.stamp(), cur = D();
    const deleted = Object.assign({}, cur.deleted, nd.deleted);
    for (const t of cur.tasks) if (!nd.tasks.some((x) => x.id === t.id)) deleted["task:" + t.id] = now;
    for (const c of cur.categories) if (!nd.categories.some((x) => x.id === c.id)) deleted["cat:" + c.id] = now;
    nd.tasks.forEach((t) => { t.updatedAt = now; delete deleted["task:" + t.id]; });
    nd.categories.forEach((c) => { c.updatedAt = now; delete deleted["cat:" + c.id]; });
    nd.settings.updatedAt = now;
    nd.deleted = deleted;
    delete nd.starter;
    Store.doc = nd; save();
  }

  /* ---------- toast ---------- */
  let toastTimer = null;
  function showToast(text, undo, alt) {
    S.toast = { text, undo, alt };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { S.toast = null; renderToast(); }, 6000);
    renderToast();
  }
  function renderToast() {
    let el = document.getElementById("toast");
    if (!S.toast) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.innerHTML = `<span>${esc(S.toast.text)}</span>${S.toast.alt ? `<button type="button" data-act="alt-toast">${esc(S.toast.alt.label)}</button>` : ""}${S.toast.undo ? '<button type="button" data-act="undo-toast">Undo</button>' : ""}`;
  }

  /* ---------- shared bits ---------- */
  function rowHTML(r, opts) {
    const { t, st } = r;
    const c = catOf(t.category);
    const subTone = st.state === "late" || st.state === "never" ? (st.low ? "" : "late") : st.state === "soon" ? "soon" : "";
    const sub = `${esc(c.name)} · <span class="${subTone}">${esc(statusText(st))}</span>${st.low && opts && opts.showCad ? " · " + esc(C.cadLabel(t.cadence).toLowerCase()) : ""}`;
    return `<div class="row">
      <button type="button" class="row-main" data-act="open" data-id="${esc(t.id)}">
        <span class="row-icon ${tone(st)}">${L(t.icon, 18)}</span>
        <span class="row-text"><span class="row-title">${esc(t.name)}</span><span class="row-sub">${sub}</span></span>
      </button>
      <button type="button" class="check" data-act="done" data-id="${esc(t.id)}" aria-label="Mark ${esc(t.name)} done today">${L("check", 18, 2.4)}</button>
    </div>`;
  }
  function tabOf() { const root = S.stack.length ? S.stack[0].screen : S.screen; return root === "home" ? "home" : root === "settings" || root === "raw" ? "settings" : "details"; }
  function tabbar() {
    const cur = tabOf();
    const b = (to, icon, label) => `<button type="button" data-act="tab" data-to="${to}" ${cur === to ? 'aria-current="page"' : ""}>${L(icon, 22)}${label}</button>`;
    return `<nav class="tabbar" aria-label="Main">${b("home", "home", "Home")}${b("details", "grid", "Details")}${b("settings", "gear", "Settings")}</nav>`;
  }
  function syncChip() {
    const st = Store.status.state;
    const map = { local: ["off", "Not synced"], ok: ["ok", "Synced"], busy: ["busy", "Syncing…"], offline: ["busy", "Offline"], error: ["bad", "Sync problem"] };
    const [cls, label] = map[st] || map.local;
    return `<button type="button" id="sync-chip" class="sync-chip ${cls}" data-act="goto-sync" title="${esc(Store.status.text || label)}"><span class="dot"></span>${label}</button>`;
  }

  /* ---------- Home ---------- */
  function wheelData(sum) {
    const now = today();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 12, 1);
    const byMonth = Array.from({ length: 12 }, () => []);
    for (const { t, st } of sum.rows) {
      if (st.low) continue;
      const c = catOf(t.category);
      const overdue = st.state === "late" || st.state === "never";
      let d = overdue ? now : st.next, first = true, guard = 0;
      while (d < end && guard++ < 400) {
        if (d >= start) byMonth[d.getMonth()].push({ id: t.id, date: d, color: c.color, shape: c.shape, late: first && overdue });
        d = C.addCad(d, t.cadence); first = false;
      }
    }
    for (const list of byMonth) list.sort((a, b) => a.date - b.date);
    const cur = now.getMonth();
    const m = S.month == null ? cur : S.month;
    const yr = m < cur ? now.getFullYear() + 1 : now.getFullYear();
    const n = byMonth[m].length;
    const lowN = D().tasks.filter((t) => t.priority === "low").length;
    const center = {
      title: Art.MONTH_ABBR[m] + (yr !== now.getFullYear() ? ` ’${String(yr).slice(2)}` : ""),
      line1: `${n} task${n === 1 ? "" : "s"}${m === cur ? " this month" : ""}`,
      line2: S.month == null ? "Tap a month to see its tasks" : "Tap it again to show all"
    };
    if (S.month == null && lowN) center.line2 = `Tap a month · ${lowN} low-priority not shown`;
    return { byMonth, current: cur, center, year: yr };
  }
  function monthList(w) {
    const m = S.month, items = w.byMonth[m];
    const name = `${Art.MONTH_NAME[m]} ${w.year}`;
    const rows = items.map((it) => {
      const t = byId(it.id); if (!t) return "";
      const st = statusOf(t), c = catOf(t.category);
      const when = it.late ? `<span class="${st.low ? "" : "late"}">${esc(statusText(st))}</span>` : `${C.fmt(it.date)}`;
      return `<div class="row">
        <button type="button" class="row-main" data-act="open" data-id="${esc(t.id)}">
          <span class="row-icon" style="background:${tint(c.color)};color:${c.color}">${L(t.icon, 18)}</span>
          <span class="row-text"><span class="row-title">${esc(t.name)}</span><span class="row-sub">${esc(c.name)} · ${when}</span></span>
        </button>
        <button type="button" class="check" data-act="done" data-id="${esc(t.id)}" aria-label="Mark ${esc(t.name)} done today">${L("check", 18, 2.4)}</button>
      </div>`;
    }).join("");
    return `<section class="card list" aria-label="Tasks in ${esc(name)}">
      <div class="list-top"><div class="list-head">${esc(name)}</div><button type="button" class="clear-btn" data-act="month-clear">Show all ${L("x", 14, 2.4)}</button></div>
      ${rows || `<div class="all-clear">Nothing scheduled this month.</div>`}
    </section>`;
  }
  function zonePill(c, z) {
    z = z || { state: "ok", now: 0, soon: 0 };
    const cls = z.state === "todo" ? "todo" : z.state === "soon" ? "soon" : "ok";
    const badges = (z.now ? `<span class="badge red num">${z.now}</span>` : "") + (z.soon ? `<span class="badge amber num">${z.soon}</span>` : "") +
      (!z.now && !z.soon ? `<span class="badge green">${L("check", 11, 3.5)}</span>` : "");
    const label = `${c.name}: ${z.now ? z.now + " to do" : ""}${z.now && z.soon ? ", " : ""}${z.soon ? z.soon + " due soon" : ""}${!z.now && !z.soon ? "all good" : ""}`;
    return `<button type="button" class="zone-pill ${cls}" style="left:${c.pin.x}%;top:${c.pin.y}%" data-act="zone" data-cat="${esc(c.id)}" aria-label="${esc(label)}"><span class="sh">${shape(c, 11)}</span>${esc(c.name)}${badges}</button>`;
  }
  function houseVisual(sum) {
    const s = settings(), pic = s.picture || {};
    const pins = cats().filter((c) => c.showOnHouse);
    const usePhoto = pic.kind === "photo" && Store.picture && Store.picture.sha === pic.sha;
    const aspect = usePhoto && pic.aspect ? pic.aspect : 350 / 300;
    const glow = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">
      <defs>${[["todo", "#D9452F", 0.42], ["soon", "#E0A33A", 0.42], ["ok", "#3FAE6A", 0.22]].map(([k, col, o]) => `<radialGradient id="pg-${k}"><stop offset="0" stop-color="${col}" stop-opacity="${o}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`).join("")}</defs>
      ${pins.map((c) => `<ellipse cx="${c.pin.x}" cy="${c.pin.y}" rx="13" ry="11.5" fill="url(#pg-${(sum.zones[c.id] || {}).state || "ok"})"/>`).join("")}</svg>`;
    const picture = usePhoto
      ? `<img class="house-photo" src="${Store.picture.dataUrl}" alt="">`
      : Art.houseSVG({ cats: pic.cats !== false, crows: pic.crows !== false });
    const stage = `<div class="visual-stage ${S.layoutEdit ? "editing" : ""}" id="stage" style="aspect-ratio:${aspect}">${picture}${glow}${pins.map((c) => zonePill(c, sum.zones[c.id])).join("")}</div>`;
    const foot = S.layoutEdit
      ? `<div class="layout-bar"><span>Drag the labels to where they belong.</span><button type="button" class="btn small" data-act="layout-done">Done</button></div>`
      : `<div class="legend"><span class="k"><span class="dot" style="background:var(--red)"></span>To do</span><span class="k"><span class="dot" style="background:var(--amber)"></span>Soon</span><span class="k"><span class="dot" style="background:var(--green)"></span>All good</span><span class="hint"><button type="button" class="sync-chip" data-act="layout-edit">${L("move", 14)}Move labels</button></span></div>`;
    return stage + foot;
  }

  function renderHome() {
    const sum = summary();
    const now = today();
    const nNow = sum.now.length;
    const headline = nNow ? `<span class="hot">${C.plural(nNow, "thing")}</span> need${nNow === 1 ? "s" : ""} doing` : `<span class="calm">All caught up</span>`;
    const bits = [];
    if (sum.soon.length) bits.push(`${sum.soon.length} due soon`);
    bits.push(`${sum.ok.length} on track`);
    if (sum.low.length) bits.push(`${sum.low.length} low priority`);

    let visual, wheel = null;
    if (S.visual === "house") visual = houseVisual(sum);
    else {
      wheel = wheelData(sum);
      visual = `<div class="wheel-stage">${Art.wheelSVG(wheel.byMonth, wheel.current, S.month, wheel.center)}</div>
        <div class="legend">${cats().map((c) => `<span class="k">${shape(c)}${esc(c.name)}</span>`).join("")}<span class="k"><span class="ring"></span>Late</span></div>`;
    }

    const nowRows = sum.now.slice().sort(C.sortRows);
    const soonRows = sum.soon.slice().sort(C.sortRows);
    const lowRows = sum.low.slice().sort(C.sortRows);
    let upcoming = soonRows, upTitle = "Coming up";
    if (!soonRows.length) { upcoming = sum.ok.slice().sort(C.sortRows).slice(0, 2); upTitle = "Next up"; }

    const list = !D().tasks.length
      ? `<section class="card list"><div class="all-clear" style="color:var(--muted)">No tasks yet. Add your first one from the Details tab.</div></section>`
      : wheel && S.month != null ? monthList(wheel) : `<section class="card list" aria-label="Tasks">
      ${nowRows.length ? `<div class="list-head red">Do now</div>${nowRows.map((r) => rowHTML(r)).join("")}` : `<div class="all-clear">Nothing overdue. Nice work.</div>`}
      ${upcoming.length ? `<div class="list-head ${upTitle === "Coming up" ? "amber" : "green"}">${upTitle}</div>${upcoming.map((r) => rowHTML(r)).join("")}` : ""}
      ${lowRows.length ? `<div class="list-head gray">Low priority</div>${lowRows.map((r) => rowHTML(r, { showCad: true })).join("")}` : ""}
    </section>`;

    const banner = Store.sync ? "" : `<div class="banner"><div><b>${D().tasks.some((t) => t.starter) ? "This is a starter list." : "Saved on this device only."}</b>Connect your GitHub data to sync your devices and get reminders.</div><button type="button" class="mini-btn" data-act="goto-sync">Set up</button></div>`;

    return `<main class="screen">
      <header>
        <div class="top-row"><div class="eyebrow">${esc(settings().houseName)} · ${C.WEEKDAY[now.getDay()]} · ${C.fmt(now)}</div>${syncChip()}</div>
        <h1 class="headline">${headline}</h1>
        <p class="subline">${bits.join(" · ")}</p>
      </header>
      ${banner}
      <div class="seg" role="group" aria-label="Home view">
        <button type="button" data-act="visual" data-v="house" aria-pressed="${S.visual === "house"}">House</button>
        <button type="button" data-act="visual" data-v="year" aria-pressed="${S.visual === "year"}">Year</button>
      </div>
      <section class="card visual" id="visual" aria-label="${S.visual === "house" ? "House status" : "Year wheel"}">${visual}</section>
      <div class="pager" aria-hidden="true"><i class="${S.visual === "house" ? "on" : ""}"></i><i class="${S.visual === "year" ? "on" : ""}"></i></div>
      ${list}
    </main>`;
  }

  /* ---------- navigation ---------- */
  const screens = { home: renderHome };
  function render(keepScroll) {
    const root = document.getElementById("app");
    const fn = screens[S.screen] || renderHome;
    const y = window.scrollY;
    root.innerHTML = fn() + tabbar();
    fitPills();
    if (keepScroll) window.scrollTo(0, y);
    renderToast();
    if (App.afterRender) App.afterRender();
  }
  /* Keep house labels fully inside the picture (the saved spot stays as you placed it). */
  function fitPills() {
    const stage = document.getElementById("stage"); if (!stage) return;
    const W = stage.clientWidth, Hh = stage.clientHeight; if (!W) return;
    stage.querySelectorAll(".zone-pill:not(.dragging)").forEach((el) => {
      const c = D().categories.find((x) => x.id === el.dataset.cat); if (!c) return;
      const w = el.offsetWidth, h = el.offsetHeight, pad = 4;
      const cx = Math.min(W - w / 2 - pad, Math.max(w / 2 + pad, (c.pin.x / 100) * W));
      const cy = Math.min(Hh - h / 2 - pad, Math.max(h / 2 + pad, (c.pin.y / 100) * Hh));
      el.style.left = (cx / W) * 100 + "%"; el.style.top = (cy / Hh) * 100 + "%";
    });
  }
  window.addEventListener("resize", fitPills);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPills);

  /* push=true opens a sub-screen that Back returns from. */
  function go(screen, extra, push) {
    if (push) S.stack.push({ screen: S.screen, taskId: S.taskId, catId: S.catId, y: window.scrollY });
    else S.stack = [];
    if (screen !== "home") S.layoutEdit = false;
    Object.assign(S, { screen }, extra || {});
    if (App.beforeGo) App.beforeGo(screen);
    render();
    window.scrollTo(0, 0);
  }
  function back() {
    const p = S.stack.pop();
    if (!p) return go("home");
    Object.assign(S, { screen: p.screen, taskId: p.taskId, catId: p.catId });
    if (App.beforeGo) App.beforeGo(p.screen);
    render();
    window.scrollTo(0, p.y || 0);
  }
  const typing = () => { const el = document.activeElement; return !!(el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.type !== "file"); };
  function safeRender() { if (typing()) { S.pendingRender = true; return; } render(true); }
  document.addEventListener("focusout", () => setTimeout(() => { if (S.pendingRender && !typing()) { S.pendingRender = false; render(true); } }, 50));

  /* ---------- events ---------- */
  const handlers = {
    tab: (el) => go(el.dataset.to),
    back: () => back(),
    visual: (el) => { S.visual = el.dataset.v; S.month = null; S.layoutEdit = false; render(true); },
    month: (el) => { const m = Number(el.dataset.m); S.month = S.month === m ? null : m; render(true); const g = document.querySelector(`[data-act="month"][data-m="${m}"]`); if (g) g.focus({ preventScroll: true }); },
    "month-clear": () => { S.month = null; render(true); },
    open: (el) => go("task", { taskId: el.dataset.id }, true),
    done: (el) => markDone(el.dataset.id),
    zone: (el) => { if (S.layoutEdit) return; go("details", { focusCat: el.dataset.cat }); },
    "layout-edit": () => { S.layoutEdit = true; S.visual = "house"; render(true); },
    "layout-done": () => { S.layoutEdit = false; render(true); showToast("Labels saved"); },
    "goto-sync": () => { go("settings"); const el = document.getElementById("sync"); if (el) el.scrollIntoView({ block: "start" }); },
    "undo-toast": () => { if (!S.toast || !S.toast.undo) return; const u = S.toast.undo; S.toast = null; renderToast(); u(); },
    "alt-toast": () => { if (!S.toast || !S.toast.alt) return; const f = S.toast.alt.fn; S.toast = null; renderToast(); f(); }
  };
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const fn = handlers[el.dataset.act];
    if (fn) fn(el, e);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.closest && e.target.closest('[role="button"][data-act]');
    if (!el || el.tagName === "BUTTON") return;
    e.preventDefault();
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });

  // Swipe between house and year; drag labels when moving them.
  let sx = null, sy = null, drag = null;
  document.addEventListener("pointerdown", (e) => {
    const pill = S.layoutEdit && e.target.closest(".zone-pill");
    if (pill) {
      const stage = document.getElementById("stage");
      drag = { pill, id: pill.dataset.cat, rect: stage.getBoundingClientRect(), moved: false, x: null, y: null };
      pill.setPointerCapture(e.pointerId); pill.classList.add("dragging");
      e.preventDefault();
      return;
    }
    if (!S.layoutEdit && e.target.closest("#visual")) { sx = e.clientX; sy = e.clientY; } else sx = null;
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const x = Math.min(97, Math.max(3, ((e.clientX - drag.rect.left) / drag.rect.width) * 100));
    const y = Math.min(97, Math.max(3, ((e.clientY - drag.rect.top) / drag.rect.height) * 100));
    drag.pill.style.left = x + "%"; drag.pill.style.top = y + "%";
    drag.x = Math.round(x * 10) / 10; drag.y = Math.round(y * 10) / 10; drag.moved = true;
  });
  const endDrag = () => {
    if (!drag) return;
    const d = drag; drag = null;
    d.pill.classList.remove("dragging");
    if (d.moved) updateCategory(d.id, { pin: { x: d.x, y: d.y } }); else fitPills();
  };
  document.addEventListener("pointerup", (e) => {
    if (drag) { endDrag(); return; }
    if (sx == null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    const v = dx < 0 ? "year" : "house";
    if (v !== S.visual) { S.visual = v; S.month = null; render(true); }
  });
  document.addEventListener("pointercancel", endDrag);

  /* Typing into fields: data-bind="task:name", "cat:name" or "set:houseName". Saves quietly. */
  let bindTimer = null;
  document.addEventListener("input", (e) => {
    const b = e.target.dataset && e.target.dataset.bind; if (!b) return;
    const [scope, key] = b.split(":");
    const val = e.target.value;
    let obj = null;
    if (scope === "task") obj = byId(S.taskId);
    else if (scope === "cat") obj = D().categories.find((c) => c.id === S.catId);
    else if (scope === "set") obj = settings();
    if (!obj) return;
    obj[key] = val;
    if (scope === "task" && key === "group" && !val) { delete obj.group; delete obj.short; }
    // Update what's on screen without redrawing it, so the next tap isn't lost.
    if (e.target.dataset.live === "title") { const h = document.querySelector(".hero-name"); if (h) h.textContent = val; }
    if (scope === "task" && key === "group") { const f = document.getElementById("short-field"); if (f) f.hidden = !val; }
    stampIt(obj);
    clearTimeout(bindTimer);
    bindTimer = setTimeout(save, 500);
  });
  const changeHandlers = {};
  document.addEventListener("change", (e) => {
    const k = e.target.dataset && e.target.dataset.change; if (!k) return;
    if (changeHandlers[k]) changeHandlers[k](e.target, e);
  });
  const submitHandlers = {};
  document.addEventListener("submit", (e) => {
    const f = e.target.closest("[data-form]"); if (!f) return;
    e.preventDefault();
    if (submitHandlers[f.dataset.form]) submitHandlers[f.dataset.form](f, e);
  });

  /* Live updates from other devices / sync status. */
  Store.onChange((kind) => {
    if (kind === "remote" || kind === "picture") safeRender();
    else if (kind === "status") {
      const el = document.getElementById("sync-chip");
      if (el) el.outerHTML = syncChip();
      if (App.onStatus) App.onStatus();
    }
  });

  /* ---------- boot ---------- */
  const App = {
    S, C, Store, screens, handlers, changeHandlers, submitHandlers,
    D, today, settings, cats, catOf, byId, statusOf, statusText, tint, tone, esc, L, shape, summary,
    markDone, undoDone, updateTask, addTask, deleteTask, restoreTask, duplicateTask,
    addCategory, updateCategory, deleteCategory, moveCategory, updateSettings, replaceAll, save, stampIt,
    showToast, renderToast, rowHTML, tabbar, syncChip, render, safeRender, go, back
  };
  window.App = App;

  function boot() {
    Store.load();
    render();
    Store.start();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { /* offline support unavailable */ });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* ignore */ });
  }
  // Scripts load with `defer`, so DOMContentLoaded fires after screens.js and settings.js have run.
  if (document.readyState === "complete") setTimeout(boot, 0);
  else document.addEventListener("DOMContentLoaded", boot);
})();
