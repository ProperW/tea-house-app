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
  function updateMap(fn, quiet) {
    const m = D().map; if (!m) return;
    fn(m); m.updatedAt = C.stamp(); save();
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
    if (nd.map) nd.map.updatedAt = now;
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
  function tabOf() { const root = S.stack.length ? S.stack[0].screen : S.screen; return root === "home" ? "home" : root === "settings" || root === "raw" || root === "versions" ? "settings" : "details"; }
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
  function zonePill(c, z, pos) {
    z = z || { state: "ok", now: 0, soon: 0 };
    const cls = z.state === "todo" ? "todo" : z.state === "soon" ? "soon" : "ok";
    const badges = (z.now ? `<span class="badge red num">${z.now}</span>` : "") + (z.soon ? `<span class="badge amber num">${z.soon}</span>` : "") +
      (!z.now && !z.soon ? `<span class="badge green">${L("check", 11, 3.5)}</span>` : "");
    const label = `${c.name}: ${z.now ? z.now + " to do" : ""}${z.now && z.soon ? ", " : ""}${z.soon ? z.soon + " due soon" : ""}${!z.now && !z.soon ? "all good" : ""}`;
    const at = pos || [c.pin.x, c.pin.y];
    return `<button type="button" class="zone-pill ${cls}" style="left:${at[0]}%;top:${at[1]}%" data-px="${at[0]}" data-py="${at[1]}" data-act="zone" data-cat="${esc(c.id)}" aria-label="${esc(label)}"><span class="sh">${shape(c, 11)}</span>${esc(c.name)}${badges}</button>`;
  }
  /* Where a category's label sits on the 3D map (feet on the lot). */
  function mapPinOf(c, i) {
    const map = D().map;
    if (c.mapPin && Number.isFinite(c.mapPin.x)) return c.mapPin;
    const item = (t) => (map.items || []).find((x) => x.type === t);
    const house = (map.buildings || [])[0];
    const mid = (pts) => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
    const wh = item("waterHeater"), gb = item("gardenBed") || item("cedar");
    const guess = { water: wh && { x: wh.x, y: wh.y - 7 }, air: house && { x: mid(house.outline)[0], y: mid(house.outline)[1] }, outside: gb && { x: gb.x - 5, y: gb.y + 13 } }[c.id];
    if (guess) return guess;
    const lot = mid(map.lot);
    return { x: lot[0] + ((i % 3) - 1) * 14, y: lot[1] + Math.floor(i / 3) * 8 };
  }
  function mapPins(sum) {
    const map = D().map;
    return cats().filter((c) => c.showOnHouse).map((c, i) => {
      const p = mapPinOf(c, i);
      return { c, x: p.x, y: p.y, z: window.HouseMap.heightAt(map, p.x, p.y), state: (sum.zones[c.id] || {}).state || "ok" };
    });
  }
  const MAP_ROTATES = new Set(["sauna", "gardenBed", "softener", "acUnit", "trashBins", "bench"]);
  function mapFooter() {
    const map = D().map, T = window.HouseMap.TYPES;
    if (S.mapAdd) return `<div class="layout-bar" style="flex-direction:column;align-items:stretch"><span>Add to the map:</span>
      <div class="chip-pick">${Object.entries(T).map(([k, t]) => `<button type="button" data-act="map-add-type" data-v="${k}">${esc(t.label)}</button>`).join("")}</div>
      <button type="button" class="btn small" data-act="map-add-cancel">Cancel</button></div>`;
    const it = S.mapSel && (map.items || []).find((x) => x.id === S.mapSel);
    if (it) return `<div class="layout-bar"><span>${esc(it.name || (T[it.type] || {}).label || "Item")}</span><span class="btn-row" style="flex-wrap:nowrap">
      ${MAP_ROTATES.has(it.type) ? `<button type="button" class="btn small" data-act="map-rotate">Turn</button>` : ""}
      <button type="button" class="btn small" style="color:var(--red-ink)" data-act="map-remove">Remove</button>
      <button type="button" class="btn small" data-act="map-deselect">OK</button></span></div>`;
    return `<div class="layout-bar"><span>Drag labels and things in the yard. Tap one for more.</span><span class="btn-row" style="flex-wrap:nowrap"><button type="button" class="btn small" data-act="map-add">${L("plus", 16, 2.4)}Add</button><button type="button" class="btn small" data-act="layout-done">Done</button></span></div>`;
  }
  /* How you're looking at the map on this device: turn, tilt, zoom, and the spot zoomed in on. */
  const MAPVIEW_KEY = "teahouse.mapview.v1";
  function mapView() {
    if (!S.mapView) {
      const base = (D().map && D().map.view) || {};
      let saved = null; try { saved = JSON.parse(localStorage.getItem(MAPVIEW_KEY)); } catch (e) { /* none */ }
      S.mapView = Object.assign({ rotate: base.rotate != null ? base.rotate : 25, tilt: base.tilt != null ? base.tilt : 50, zoom: 1, focus: null }, saved || {});
    }
    return S.mapView;
  }
  let viewSaveTimer = null;
  function writeView() { clearTimeout(viewSaveTimer); viewSaveTimer = null; if (S.mapView) { try { localStorage.setItem(MAPVIEW_KEY, JSON.stringify(S.mapView)); } catch (e) { /* ignore */ } } }
  function saveView() { clearTimeout(viewSaveTimer); viewSaveTimer = setTimeout(writeView, 400); }
  window.addEventListener("pagehide", () => { if (viewSaveTimer) writeView(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && viewSaveTimer) writeView(); });
  function renderMap(pins) {
    const map = D().map, v = mapView();
    const key = JSON.stringify(map.view || {});
    if (!S._mapAspect || S._mapAspectKey !== key) { const R0 = window.HouseMap.render(map, {}); S._mapAspect = R0.vb.w / R0.vb.h; S._mapAspectKey = key; }
    return window.HouseMap.render(map, { pins, editing: S.layoutEdit, selected: S.mapSel, view: { rotate: v.rotate, tilt: v.tilt }, zoom: v.zoom, focus: v.focus, aspect: S._mapAspect });
  }
  function mapPillsHTML(pins, R, sum) {
    return pins.map((p) => {
      const at = R.toPct(p.x, p.y, p.z).map((v) => Math.round(v * 10) / 10);
      if (at[0] < -2 || at[0] > 102 || at[1] < -2 || at[1] > 102) return "";
      return zonePill(p.c, sum.zones[p.c.id], at);
    }).join("");
  }
  function mapControls() {
    const v = mapView(), b = (act, v2, icon, label) => `<button type="button" data-act="${act}" ${v2 != null ? `data-v="${v2}"` : ""} aria-label="${label}" title="${label}">${L(icon, 16, 2.2)}</button>`;
    return `<div class="map-ctl" aria-label="Map view">${b("map-rot", -45, "rotL", "Turn left")}${b("map-rot", 45, "rotR", "Turn right")}${b("map-tilt", null, "tilt", "Change the angle")}${b("map-zoom", 0.7, "minus", "Zoom out")}${b("map-zoom", 1.45, "plus", "Zoom in")}${v.zoom > 1.01 || v.rotate !== ((D().map.view || {}).rotate ?? 25) || v.tilt !== ((D().map.view || {}).tilt ?? 50) ? b("map-reset", null, "target", "Back to the starting view") : ""}</div>`;
  }
  /* Redraw just the map and its labels (for zooming, turning and dragging). */
  function refreshMapStage() {
    const stage = document.getElementById("stage"); if (!stage || !S._map) return;
    const sum = summary(), pins = mapPins(sum), R = renderMap(pins);
    S._map = R;
    const old = stage.querySelector("svg.map-svg"); if (old) old.outerHTML = R.svg;
    stage.querySelectorAll(".zone-pill").forEach((el) => el.remove());
    stage.insertAdjacentHTML("beforeend", mapPillsHTML(pins, R, sum));
    const ctl = stage.querySelector(".map-ctl"); if (ctl) ctl.outerHTML = mapControls();
    stage.classList.toggle("zoomed", mapView().zoom > 1.01);
    fitPills();
  }
  let viewAnim = 0;
  function animateView(target, ms) {
    const v = mapView(), from = Object.assign({}, v), t0 = performance.now(), dur = ms || 320;
    cancelAnimationFrame(viewAnim);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      for (const key of ["rotate", "tilt", "zoom"]) if (target[key] != null) v[key] = from[key] + (target[key] - from[key]) * e;
      refreshMapStage();
      if (k < 1) viewAnim = requestAnimationFrame(step);
      else { for (const key of ["rotate", "tilt", "zoom"]) if (target[key] != null) v[key] = target[key]; v.rotate = ((v.rotate % 360) + 360) % 360; if (v.zoom <= 1.01) { v.zoom = 1; v.focus = null; } refreshMapStage(); saveView(); }
    };
    viewAnim = requestAnimationFrame(step);
  }

  function mapVisual(sum) {
    const pins = mapPins(sum);
    const R = renderMap(pins);
    S._map = R;
    const pills = mapPillsHTML(pins, R, sum);
    const stage = `<div class="visual-stage map ${S.layoutEdit ? "editing" : ""} ${mapView().zoom > 1.01 ? "zoomed" : ""}" id="stage" style="aspect-ratio:${(R.vb.w / R.vb.h).toFixed(3)}">${R.svg}${mapControls()}${pills}</div>`;
    const foot = S.layoutEdit ? mapFooter()
      : `<div class="legend"><span class="k"><span class="dot" style="background:var(--red)"></span>To do</span><span class="k"><span class="dot" style="background:var(--amber)"></span>Soon</span><span class="k"><span class="dot" style="background:var(--green)"></span>All good</span><span class="hint"><button type="button" class="sync-chip" data-act="layout-edit">${L("edit", 14)}Edit map</button></span></div>`;
    return stage + foot;
  }
  function houseVisual(sum) {
    const s = settings(), pic = s.picture || {};
    if (pic.kind === "map" && D().map && window.HouseMap) {
      try { const out = mapVisual(sum); S.mapProblem = null; return out; }
      catch (e) { // something in the map data is off: show the cottage instead of breaking Home
        console.error(e);
        S._map = null; S.mapProblem = e.message || String(e);
      }
    }
    S._map = null;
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
    const problem = S.mapProblem && pic.kind === "map" ? `<p class="field-help" style="color:var(--red-ink);margin:8px 4px 0">The 3D map couldn't be drawn (${esc(S.mapProblem)}), so here's the cottage. Something in the map data looks off; Settings → Backup → Earlier versions can bring back a version that worked.</p>` : "";
    const foot = problem + (S.layoutEdit
      ? `<div class="layout-bar"><span>Drag the labels to where they belong.</span><button type="button" class="btn small" data-act="layout-done">Done</button></div>`
      : `<div class="legend"><span class="k"><span class="dot" style="background:var(--red)"></span>To do</span><span class="k"><span class="dot" style="background:var(--amber)"></span>Soon</span><span class="k"><span class="dot" style="background:var(--green)"></span>All good</span><span class="hint"><button type="button" class="sync-chip" data-act="layout-edit">${L("move", 14)}Move labels</button></span></div>`);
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
      ${banner}<div id="health-banners" class="health-banners">${App.healthBanner ? App.healthBanner() : ""}</div>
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
  /* If a screen can't be drawn (e.g. something odd in hand-edited data), show a way out
     instead of a blank app. Your data is untouched. */
  function rescueHTML(e) {
    return `<main class="screen"><header><h1 class="headline">Something went wrong</h1>
      <p class="subline">This screen couldn't be shown. Your data is safe on this device and on GitHub.</p></header>
      <section class="card panel"><p class="field-help" style="color:var(--red-ink)">${esc(e && e.message ? e.message : String(e))}</p>
      <div class="btn-row"><button type="button" class="btn small" data-act="tab" data-to="home">Go to Home</button><button type="button" class="btn small" data-act="tab" data-to="settings">Settings</button><button type="button" class="btn small" data-act="app-reload">Reload</button></div>
      <p class="panel-note">If it keeps happening, something in your data may be off. In Settings → Backup → <b>Earlier versions</b> you can restore a version from before it started.</p></section></main>`;
  }
  function render(keepScroll) {
    const root = document.getElementById("app");
    const fn = screens[S.screen] || renderHome;
    const y = window.scrollY;
    let html;
    try { html = fn(); }
    catch (e) {
      console.error(e);
      html = rescueHTML(e);
      if (S.screen === "home" && S.visual === "house") { // try Home again with the year wheel
        try { S.visual = "year"; html = fn(); } catch (e2) { html = rescueHTML(e2); }
      }
    }
    root.innerHTML = html + tabbar();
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
      const px = Number(el.dataset.px), py = Number(el.dataset.py); if (!Number.isFinite(px)) return;
      const w = el.offsetWidth, h = el.offsetHeight, pad = 4;
      const cx = Math.min(W - w / 2 - pad, Math.max(w / 2 + pad, (px / 100) * W));
      const cy = Math.min(Hh - h / 2 - pad, Math.max(h / 2 + pad, (py / 100) * Hh));
      el.style.left = (cx / W) * 100 + "%"; el.style.top = (cy / Hh) * 100 + "%";
    });
  }
  window.addEventListener("resize", fitPills);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPills);

  /* push=true opens a sub-screen that Back returns from. */
  function go(screen, extra, push) {
    if (push) S.stack.push({ screen: S.screen, taskId: S.taskId, catId: S.catId, y: window.scrollY });
    else S.stack = [];
    if (screen !== "home") { S.layoutEdit = false; S.mapSel = null; S.mapAdd = false; }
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
    "layout-edit": () => { S.layoutEdit = true; S.visual = "house"; S.mapSel = null; S.mapAdd = false; render(true); },
    "layout-done": () => { S.layoutEdit = false; S.mapSel = null; S.mapAdd = false; render(true); showToast(S._map ? "Map saved" : "Labels saved"); },
    "map-add": () => { S.mapAdd = true; S.mapSel = null; render(true); },
    "map-add-cancel": () => { S.mapAdd = false; render(true); },
    "map-add-type": (el) => {
      const type = el.dataset.v, R = S._map; if (!R) return;
      const t = window.HouseMap.TYPES[type] || {};
      const [x, y] = window.HouseMap.freeSpot(D().map, R.fromPct(50, 62, 0), t.w, t.d);
      const it = { id: C.uid("item"), type, x, y, rot: 0 };
      updateMap((m) => { m.items = (m.items || []).concat(it); }, true);
      S.mapAdd = false; S.mapSel = it.id; render(true);
      showToast(`Added. Drag it where it goes.`);
    },
    "map-rotate": () => updateMap((m) => { const it = m.items.find((x) => x.id === S.mapSel); if (it) it.rot = ((it.rot || 0) + 90) % 360; }),
    "map-remove": () => {
      const it = D().map.items.find((x) => x.id === S.mapSel); if (!it) return;
      updateMap((m) => { m.items = m.items.filter((x) => x.id !== it.id); }, true);
      S.mapSel = null; render(true);
      showToast(`Removed ${(window.HouseMap.TYPES[it.type] || {}).label || "it"}`, () => { updateMap((m) => { m.items = m.items.concat(it); }); });
    },
    "map-deselect": () => { S.mapSel = null; render(true); },
    "map-rot": (el) => animateView({ rotate: mapView().rotate + Number(el.dataset.v) }),
    "map-tilt": () => { const t = mapView().tilt, next = t < 41 ? 50 : t < 61 ? 72 : 32; animateView({ tilt: next }); },
    "map-zoom": (el) => { const v = mapView(); if (!v.focus && S._map) v.focus = S._map.fromPct(50, 50, 0); animateView({ zoom: Math.max(1, Math.min(6, v.zoom * Number(el.dataset.v))) }, 220); },
    "map-reset": () => { const base = D().map.view || {}; animateView({ rotate: base.rotate ?? 25, tilt: base.tilt ?? 50, zoom: 1 }); },
    "goto-sync": () => { go("settings"); const el = document.getElementById("sync"); if (el) el.scrollIntoView({ block: "start" }); },
    "undo-toast": () => { if (!S.toast || !S.toast.undo) return; const u = S.toast.undo; S.toast = null; renderToast(); u(); },
    "alt-toast": () => { if (!S.toast || !S.toast.alt) return; const f = S.toast.alt.fn; S.toast = null; renderToast(); f(); }
  };
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    if (S._noClick && Date.now() - S._noClick < 350 && el.closest("#stage") && !el.closest(".map-ctl")) return;
    const fn = handlers[el.dataset.act];
    if (!fn) return;
    try {
      const out = fn(el, e);
      if (out && typeof out.catch === "function") out.catch(oops);
    } catch (err) { oops(err); }
  });
  function oops(err) { console.error(err); showToast(`That didn't work: ${err && err.message ? err.message : err}`); }
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.closest && e.target.closest('[role="button"][data-act]');
    if (!el || el.tagName === "BUTTON") return;
    e.preventDefault();
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });

  // Swipe between house and year; drag labels when moving them.
  let sx = null, sy = null, drag = null;
  const stagePct = (e) => { const r = document.getElementById("stage").getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100]; };
  let itemDrag = null;
  function redrawMap() {
    const stage = document.getElementById("stage"); if (!stage || !S._map) return;
    const R = renderMap(mapPins(summary()));
    S._map = R;
    const old = stage.querySelector("svg.map-svg"); if (old) old.outerHTML = R.svg;
  }
  /* Pinch to zoom and drag to look around (map only). */
  const touches = new Map(); let gesture = null;
  const pctOf = (x, y) => { const r = document.getElementById("stage").getBoundingClientRect(); return [((x - r.left) / r.width) * 100, ((y - r.top) / r.height) * 100]; };
  function startGesture() {
    const pts = Array.from(touches.values()), v = mapView();
    if (!S._map) return;
    if (pts.length >= 2) {
      const [a, b] = pts, mid = pctOf((a.x + b.x) / 2, (a.y + b.y) / 2);
      gesture = { kind: "pinch", d0: Math.hypot(a.x - b.x, a.y - b.y), z0: v.zoom, ground: S._map.fromPct(mid[0], mid[1], 0) };
    } else if (pts.length === 1 && v.zoom > 1.01) {
      const p = pctOf(pts[0].x, pts[0].y);
      gesture = { kind: "pan", ground: S._map.fromPct(p[0], p[1], 0), moved: false };
    } else gesture = null;
  }
  function moveGesture() {
    if (!gesture || !S._map) return;
    const v = mapView(), pts = Array.from(touches.values());
    if (gesture.kind === "pinch" && pts.length >= 2) {
      const [a, b] = pts, mid = pctOf((a.x + b.x) / 2, (a.y + b.y) / 2);
      v.zoom = Math.max(1, Math.min(6, gesture.z0 * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, gesture.d0)));
      if (!v.focus) v.focus = gesture.ground.slice();
      for (let k = 0; k < 2; k++) { // keep the spot between your fingers under your fingers
        const R = renderMap([]), now = R.fromPct(mid[0], mid[1], 0);
        v.focus = [v.focus[0] + gesture.ground[0] - now[0], v.focus[1] + gesture.ground[1] - now[1]];
      }
    } else if (gesture.kind === "pan" && pts.length === 1) {
      const p = pctOf(pts[0].x, pts[0].y), now = S._map.fromPct(p[0], p[1], 0);
      v.focus = v.focus || S._map.fromPct(50, 50, 0);
      v.focus = [v.focus[0] + gesture.ground[0] - now[0], v.focus[1] + gesture.ground[1] - now[1]];
      gesture.moved = true;
    }
    if (v.zoom <= 1.01) { v.zoom = 1; }
    if (!gesture.raf) gesture.raf = requestAnimationFrame(() => { if (gesture) gesture.raf = 0; refreshMapStage(); });
  }
  document.addEventListener("pointerdown", (e) => {
    const onMap = S._map && e.target.closest("#stage") && !e.target.closest(".map-ctl");
    if (!onMap || e.target.closest(".zone-pill") && S.layoutEdit || (S.layoutEdit && e.target.closest("[data-item]"))) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size >= 2 || mapView().zoom > 1.01) { sx = null; startGesture(); }
  }, true);
  document.addEventListener("pointermove", (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture) { e.preventDefault(); moveGesture(); }
  }, { passive: false });
  const liftTouch = (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.delete(e.pointerId);
    if (gesture) {
      const v = mapView();
      if (v.zoom <= 1.01) { v.zoom = 1; v.focus = null; }
      saveView();
      if (gesture.kind === "pinch" || gesture.moved) { S._noClick = Date.now(); sx = null; }
      gesture = null;
      if (touches.size) startGesture(); else refreshMapStage();
    }
  };
  document.addEventListener("pointerup", liftTouch, true);
  document.addEventListener("pointercancel", liftTouch, true);
  document.addEventListener("wheel", (e) => {
    if (!S._map || !e.target.closest("#stage")) return;
    e.preventDefault();
    const v = mapView(), p = pctOf(e.clientX, e.clientY), ground = S._map.fromPct(p[0], p[1], 0);
    v.zoom = Math.max(1, Math.min(6, v.zoom * Math.exp(-e.deltaY * 0.0022)));
    v.focus = v.focus || ground.slice();
    const R = renderMap([]), now = R.fromPct(p[0], p[1], 0);
    v.focus = [v.focus[0] + ground[0] - now[0], v.focus[1] + ground[1] - now[1]];
    if (v.zoom <= 1.01) { v.zoom = 1; v.focus = null; }
    refreshMapStage(); saveView();
  }, { passive: false });

  document.addEventListener("pointerdown", (e) => {
    const itemEl = S.layoutEdit && S._map && !e.target.closest(".zone-pill") && e.target.closest("[data-item]");
    if (itemEl) {
      const it = D().map.items.find((x) => x.id === itemEl.dataset.item); if (!it) return;
      const [px, py] = stagePct(e), g = S._map.fromPct(px, py, 0);
      itemDrag = { it, dx: it.x - g[0], dy: it.y - g[1], moved: false, raf: 0 };
      if (S.mapSel !== it.id) { S.mapSel = it.id; const foot = document.querySelector(".layout-bar"); if (foot) foot.outerHTML = mapFooter(); }
      e.preventDefault();
      return;
    }
    const pill = S.layoutEdit && e.target.closest(".zone-pill");
    if (pill) {
      const stage = document.getElementById("stage");
      drag = { pill, id: pill.dataset.cat, rect: stage.getBoundingClientRect(), moved: false, x: null, y: null };
      pill.setPointerCapture(e.pointerId); pill.classList.add("dragging");
      e.preventDefault();
      return;
    }
    if (!S.layoutEdit && e.target.closest("#visual") && !e.target.closest(".map-ctl") && !(S._map && (mapView().zoom > 1.01 || touches.size > 1))) { sx = e.clientX; sy = e.clientY; } else sx = null;
  });
  document.addEventListener("pointermove", (e) => {
    if (itemDrag) {
      const [px, py] = stagePct(e), g = S._map.fromPct(px, py, 0);
      const x = Math.round((g[0] + itemDrag.dx) * 10) / 10, y = Math.round((g[1] + itemDrag.dy) * 10) / 10;
      if (Math.abs(x - itemDrag.it.x) + Math.abs(y - itemDrag.it.y) < 0.05) return;
      itemDrag.it.x = x; itemDrag.it.y = y; itemDrag.moved = true;
      if (!itemDrag.raf) itemDrag.raf = requestAnimationFrame(() => { if (itemDrag) itemDrag.raf = 0; redrawMap(); });
      return;
    }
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
    if (d.moved && S._map) {
      // On the map, a label is stored as a spot on the lot (feet); lift it onto roofs.
      let g = S._map.fromPct(d.x, d.y, 0);
      for (let k = 0; k < 2; k++) g = S._map.fromPct(d.x, d.y, window.HouseMap.heightAt(D().map, g[0], g[1]));
      updateCategory(d.id, { mapPin: { x: Math.round(g[0] * 10) / 10, y: Math.round(g[1] * 10) / 10 } });
    } else if (d.moved) updateCategory(d.id, { pin: { x: d.x, y: d.y } }); else fitPills();
  };
  const endItemDrag = () => {
    if (!itemDrag) return;
    const d = itemDrag; itemDrag = null;
    if (d.raf) cancelAnimationFrame(d.raf);
    if (d.moved) updateMap(() => {}); else render(true);
  };
  document.addEventListener("pointerup", (e) => {
    if (itemDrag) { endItemDrag(); return; }
    if (drag) { endDrag(); return; }
    if (sx == null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    const v = dx < 0 ? "year" : "house";
    if (v !== S.visual) { S.visual = v; S.month = null; render(true); }
  });
  document.addEventListener("pointercancel", () => { endDrag(); endItemDrag(); });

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
    if (e.target.dataset.live === "title") {
      const h = document.querySelector(".hero-name"); if (h) h.textContent = val;
      if (scope === "task") document.querySelectorAll("a[data-yt]").forEach((a) => { a.href = "https://www.youtube.com/results?search_query=" + encodeURIComponent("how to " + val.replace(/[·&]/g, " ")); });
    }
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
      // A sync problem starting or ending changes the Home banners: update just those.
      const bad = Store.status.state === "error";
      if (bad !== S.lastStatusBad) { S.lastStatusBad = bad; if (App.refreshHealth) App.refreshHealth(); }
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
    addCategory, updateCategory, deleteCategory, moveCategory, updateSettings, updateMap, replaceAll, save, stampIt,
    showToast, renderToast, rowHTML, tabbar, syncChip, render, safeRender, go, back
  };
  window.App = App;

  function boot() {
    Store.load();
    render();
    Store.start();
    if (window.Health) window.Health.start();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { /* offline support unavailable */ });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* ignore */ });
  }
  // Scripts load with `defer`, so DOMContentLoaded fires after screens.js and settings.js have run.
  if (document.readyState === "complete") setTimeout(boot, 0);
  else document.addEventListener("DOMContentLoaded", boot);
})();
