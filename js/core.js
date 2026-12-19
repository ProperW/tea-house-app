/* core.js — shared by the web app (in the browser) and the reminder bot (on GitHub).
   Holds the data model, date math, the "what's due" rules, how two copies of the
   data are combined, and the reminder message. Change a rule here and both the
   app and the reminders follow it. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HouseCore = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------- choices offered in the app ---------- */
  // Colors chosen to stay distinct with red-green color blindness (Okabe-Ito based).
  const PALETTE = [
    { hex: "#0072B2", name: "Blue" }, { hex: "#C2689E", name: "Pink" }, { hex: "#8A6A45", name: "Brown" },
    { hex: "#E69F00", name: "Orange" }, { hex: "#009E73", name: "Green" }, { hex: "#56B4E9", name: "Sky" },
    { hex: "#D55E00", name: "Rust" }, { hex: "#6B4FA8", name: "Purple" }, { hex: "#4D5B57", name: "Slate" },
    { hex: "#B8860B", name: "Gold" }
  ];
  const SHAPES = ["circle", "diamond", "triangle", "square", "star", "hexagon"];
  const UNITS = ["days", "weeks", "months", "years"];
  const PRIORITIES = ["critical", "normal", "low"];
  const PIN_SPOTS = [[50.6, 42.7], [88.3, 46.7], [13.4, 94.3], [50, 70], [72, 92], [30, 62], [86, 18], [30, 20]];

  /* ---------- dates (plain calendar days, no time of day) ---------- */
  const DAY = 86400000;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONTH_NAME = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

  function today() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function parse(s) { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); }
  function iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
  function addCad(d, cad) {
    const r = new Date(d.getTime());
    const n = Math.max(1, Math.round(Number(cad && cad.n) || 1));
    const unit = cad && cad.unit;
    if (unit === "days") r.setDate(r.getDate() + n);
    else if (unit === "weeks") r.setDate(r.getDate() + 7 * n);
    else {
      const months = unit === "years" ? 12 * n : n;
      const day = r.getDate();
      r.setDate(1); r.setMonth(r.getMonth() + months);
      const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
      r.setDate(Math.min(day, last));
    }
    return r;
  }
  function fmt(d, withYear) { return `${MON[d.getMonth()]} ${d.getDate()}${withYear ? ", " + d.getFullYear() : ""}`; }
  function plural(n, w) { return `${n} ${w}${n === 1 ? "" : "s"}`; }
  function cadLabel(c) {
    const n = Math.max(1, Number(c && c.n) || 1);
    const unit = (c && c.unit) || "months";
    return n === 1 ? `Every ${unit.replace(/s$/, "")}` : `Every ${n} ${unit}`;
  }

  /* ---------- defaults ---------- */
  const DEFAULT_SETTINGS = {
    houseName: "My House",
    soonDays: 21,
    timezone: "America/Los_Angeles",
    appUrl: "",
    picture: { kind: "cottage", cats: true, crows: true, sha: "", aspect: 0 },
    reminders: { enabled: true, frequency: "weekly", weekday: 6, hour: 8, lookaheadDays: 7, includeLow: false },
    updatedAt: ""
  };

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const isObj = (o) => o && typeof o === "object" && !Array.isArray(o);
  function withDefaults(obj, defs) {
    const out = isObj(obj) ? Object.assign({}, obj) : {};
    for (const k of Object.keys(defs)) {
      if (isObj(defs[k])) out[k] = withDefaults(out[k], defs[k]);
      else if (out[k] === undefined || out[k] === null) out[k] = defs[k];
    }
    return out;
  }
  function uid(prefix) { return `${prefix || "id"}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; }
  function stamp() { return new Date().toISOString(); }
  const clamp = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };
  const HEX_RE = /^#[0-9a-fA-F]{6}$/;

  /* ---------- clean up / upgrade a data file ---------- */
  const LEGACY_CATS = {
    water: { name: "Water", color: "#0072B2", shape: "circle", pin: { x: 88.3, y: 46.7 } },
    air: { name: "Air & vents", color: "#C2689E", shape: "diamond", pin: { x: 50.6, y: 42.7 } },
    outside: { name: "Outside", color: "#8A6A45", shape: "triangle", pin: { x: 13.4, y: 94.3 } }
  };

  function normalizeCategory(c, i) {
    const spot = PIN_SPOTS[i % PIN_SPOTS.length];
    const pin = isObj(c.pin) ? c.pin : {};
    return Object.assign({}, c, {
      id: String(c.id),
      name: String(c.name || "Category"),
      color: HEX_RE.test(c.color) ? c.color : PALETTE[i % PALETTE.length].hex,
      shape: SHAPES.includes(c.shape) ? c.shape : SHAPES[i % SHAPES.length],
      pin: { x: clamp(pin.x, 2, 98, spot[0]), y: clamp(pin.y, 2, 98, spot[1]) },
      showOnHouse: c.showOnHouse !== false,
      order: Number.isFinite(Number(c.order)) && c.order !== null && c.order !== "" ? Number(c.order) : i,
      updatedAt: c.updatedAt || ""
    });
  }

  function normalizeTask(t, fallbackCat) {
    const cad = isObj(t.cadence) ? t.cadence : {};
    const hist = Array.from(new Set((Array.isArray(t.history) ? t.history : []).filter((d) => ISO_RE.test(d)))).sort();
    const out = Object.assign({}, t, {
      id: String(t.id),
      name: String(t.name || "Untitled task"),
      category: String(t.category || fallbackCat || ""),
      icon: String(t.icon || "gauge"),
      cadence: { n: Math.round(clamp(cad.n, 1, 999, 6)), unit: UNITS.includes(cad.unit) ? cad.unit : "months" },
      priority: PRIORITIES.includes(t.priority) ? t.priority : "normal",
      history: hist,
      notes: String(t.notes || ""),
      remind: t.remind !== false,
      updatedAt: t.updatedAt || ""
    });
    if (!ISO_RE.test(out.firstDue || "")) delete out.firstDue;
    if (!out.group) { delete out.group; delete out.short; }
    return out;
  }

  function normalize(input) {
    let doc = input;
    if (Array.isArray(doc)) doc = { tasks: doc };
    doc = isObj(doc) ? clone(doc) : {};
    const tasksIn = Array.isArray(doc.tasks) ? doc.tasks.filter((t) => isObj(t) && t.id) : [];
    let cats = Array.isArray(doc.categories) ? doc.categories.filter((c) => isObj(c) && c.id) : null;
    if (!cats) {
      const ids = Array.from(new Set(tasksIn.map((t) => t.category).filter(Boolean)));
      cats = ids.map((id, i) => Object.assign({ id, order: i }, LEGACY_CATS[id] || { name: id }));
    }
    cats = cats.map(normalizeCategory).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    const catIds = new Set(cats.map((c) => c.id));
    const out = {
      version: 2,
      settings: withDefaults(doc.settings, DEFAULT_SETTINGS),
      categories: cats,
      tasks: tasksIn.map((t) => {
        const n = normalizeTask(t, cats.length ? cats[0].id : "");
        if (cats.length && !catIds.has(n.category)) n.category = cats[0].id; // category was removed elsewhere
        return n;
      }),
      deleted: isObj(doc.deleted) ? doc.deleted : {},
      updatedAt: doc.updatedAt || ""
    };
    out.settings.soonDays = Math.round(clamp(out.settings.soonDays, 0, 120, 21));
    const r = out.settings.reminders;
    r.weekday = Math.round(clamp(r.weekday, 0, 6, 6));
    r.hour = Math.round(clamp(r.hour, 0, 23, 8));
    r.lookaheadDays = Math.round(clamp(r.lookaheadDays, 0, 60, 7));
    if (r.frequency !== "daily") r.frequency = "weekly";
    for (const k of Object.keys(doc)) if (!(k in out)) out[k] = doc[k]; // keep anything extra
    return out;
  }

  /* ---------- starter list (used before you connect your own data) ---------- */
  function starterDoc() {
    const cats = [
      { id: "starter-water", name: "Water", color: "#0072B2", shape: "circle", pin: { x: 88.3, y: 46.7 }, order: 0, starter: true },
      { id: "starter-air", name: "Air & vents", color: "#C2689E", shape: "diamond", pin: { x: 50.6, y: 42.7 }, order: 1, starter: true },
      { id: "starter-outside", name: "Outside", color: "#8A6A45", shape: "triangle", pin: { x: 13.4, y: 94.3 }, order: 2, starter: true }
    ];
    const t = (id, name, category, icon, n, unit, priority) => ({ id: "starter-" + id, name, category: "starter-" + category, icon, cadence: { n, unit }, priority: priority || "normal", history: [], notes: "", remind: true, starter: true });
    return normalize({
      starter: true,
      settings: { houseName: "My House" },
      categories: cats,
      tasks: [
        t("water-heater", "Flush water heater", "water", "waterHeater", 12, "months"),
        t("water-filter", "Replace water filter", "water", "waterFilter", 6, "months"),
        t("furnace", "Change furnace filter", "air", "furnaceFilter", 3, "months", "critical"),
        t("dryer", "Clean dryer vent", "air", "dryer", 12, "months"),
        t("smoke", "Test smoke & CO alarms", "air", "smokeAlarm", 6, "months", "critical"),
        t("gutters", "Clean gutters", "outside", "gutters", 12, "months"),
        t("windows", "Wash outside windows", "outside", "window", 6, "months", "low")
      ]
    });
  }

  /* ---------- status rules ---------- */
  function statusOf(t, now, settings) {
    now = now || today();
    const soonMax = settings && Number.isFinite(Number(settings.soonDays)) ? Number(settings.soonDays) : 21;
    const hist = (t.history || []).slice().sort();
    const last = hist.length ? parse(hist[hist.length - 1]) : null;
    let next, never = false;
    if (last) next = addCad(last, t.cadence);
    else if (t.firstDue) next = parse(t.firstDue);
    else { never = true; next = now; }
    const intervalDays = Math.max(1, Math.round((addCad(now, t.cadence) - now) / DAY));
    const days = Math.round((next - now) / DAY);
    let f;
    if (last) f = (now - last) / Math.max(DAY, next - last);
    else if (t.firstDue) f = Math.max(0, 1 - days / intervalDays);
    else f = 1;
    const soonWin = Math.min(soonMax, Math.round(intervalDays * 0.3));
    const state = never ? "never" : days < 0 ? "late" : days <= soonWin ? "soon" : "ok";
    const low = t.priority === "low";
    let bucket = state === "never" || state === "late" ? (low ? "low" : "now") : state === "soon" ? (low ? "low" : "soon") : "ok";
    if (t.priority === "critical" && state === "soon" && days <= 0) bucket = "now";
    return { last, next, days, f, state, low, bucket, never, intervalDays };
  }
  function statusText(st, now) {
    now = now || today();
    if (st.state === "never") return "Never done";
    if (st.state === "late") return `${plural(-st.days, "day")} late`;
    if (st.days === 0) return "Due today";
    if (st.days === 1) return "Due tomorrow";
    if (st.state === "soon") return `Due in ${plural(st.days, "day")}`;
    return `Next ${fmt(st.next, st.next.getFullYear() !== now.getFullYear())}`;
  }
  const sortRows = (a, b) => (a.st.never === b.st.never ? a.st.days - b.st.days : a.st.never ? -1 : 1);

  /* ---------- combining two copies (this device + GitHub) ----------
     Each task/category keeps the newest version (by updatedAt). Deletions are
     remembered in `deleted` so a removed item doesn't come back. */
  function mergeList(la, lb, kind, deleted) {
    const map = new Map();
    for (const it of la || []) map.set(it.id, it);
    for (const it of lb || []) {
      const cur = map.get(it.id);
      if (!cur || (it.updatedAt || "") > (cur.updatedAt || "")) map.set(it.id, it);
    }
    return Array.from(map.values()).filter((it) => {
      const del = deleted[`${kind}:${it.id}`];
      return !del || (it.updatedAt || "") > del;
    });
  }
  function merge(a, b) {
    a = normalize(a); b = normalize(b);
    const deleted = Object.assign({}, a.deleted);
    for (const [k, v] of Object.entries(b.deleted)) if (!deleted[k] || v > deleted[k]) deleted[k] = v;
    const settings = (b.settings.updatedAt || "") > (a.settings.updatedAt || "") ? b.settings : a.settings;
    const extra = Object.assign({}, b, a);
    const mapA = a.map, mapB = b.map;
    if (mapA || mapB) extra.map = !mapA ? mapB : !mapB ? mapA : (mapB.updatedAt || "") > (mapA.updatedAt || "") ? mapB : mapA;
    return normalize(Object.assign(extra, {
      settings,
      categories: mergeList(a.categories, b.categories, "cat", deleted),
      tasks: mergeList(a.tasks, b.tasks, "task", deleted),
      deleted,
      updatedAt: [a.updatedAt || "", b.updatedAt || ""].sort().pop()
    }));
  }
  function stable(v) {
    if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
    if (isObj(v)) return `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",")}}`;
    return JSON.stringify(v);
  }
  function sameData(a, b) {
    const c = (d) => { const n = normalize(d); n.tasks.sort((x, y) => x.id.localeCompare(y.id)); delete n.updatedAt; return stable(n); };
    return c(a) === c(b);
  }

  /* ---------- reminder message ---------- */
  function whenText(st, now) {
    if (st.days === 0) return "today";
    if (st.days === 1) return "tomorrow";
    if (st.days < 7) return WEEKDAY[st.next.getDay()].slice(0, 3);
    return fmt(st.next, st.next.getFullYear() !== now.getFullYear());
  }
  function digest(doc, now, opts) {
    const s = doc.settings || DEFAULT_SETTINGS;
    const o = Object.assign({ lookaheadDays: 7, includeLow: false }, opts || {});
    const rows = (doc.tasks || []).filter((t) => t.remind !== false).map((t) => ({ t, st: statusOf(t, now, s) }));
    const ok = (r) => !r.st.low || o.includeLow;
    const late = rows.filter((r) => ok(r) && (r.st.state === "late" || r.st.state === "never")).sort(sortRows);
    const lateIds = new Set(late.map((r) => r.t.id));
    const due = rows.filter((r) => ok(r) && !lateIds.has(r.t.id) && r.st.days >= 0 && r.st.days <= o.lookaheadDays).sort(sortRows);
    return { late, due };
  }
  function digestText(doc, now, opts) {
    const { late, due } = digest(doc, now, opts);
    const n = late.length + due.length;
    if (!n) return null;
    const house = (doc.settings && doc.settings.houseName) || "Home";
    const parts = [];
    if (late.length) parts.push("Overdue: " + late.map((r) => `${r.t.name}${r.st.never ? "" : ` (${plural(-r.st.days, "day")})`}`).join(", "));
    if (due.length) parts.push("Coming up: " + due.map((r) => `${r.t.name} (${whenText(r.st, now)})`).join(", "));
    return { title: `${house}: ${plural(n, "thing")} to do`, body: parts.join(". ") + ".", count: n };
  }

  /* ---------- reminder schedule (in your chosen time zone) ---------- */
  function zonedParts(tz, date) {
    let f;
    try { f = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", weekday: "short", hourCycle: "h23" }); }
    catch (e) { f = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", weekday: "short", hourCycle: "h23" }); }
    const o = {};
    for (const p of f.formatToParts(date || new Date())) o[p.type] = p.value;
    return { y: +o.year, m: +o.month, d: +o.day, h: (+o.hour) % 24, min: +o.minute, wd: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(o.weekday) };
  }
  // The most recent scheduled reminder time (the bot sends it once, if it's not too late).
  function lastSlot(r, tz, now) {
    const p = zonedParts(tz, now);
    const day = new Date(p.y, p.m - 1, p.d);
    if (r.frequency === "daily") { if (p.h < r.hour) day.setDate(day.getDate() - 1); }
    else { let back = (p.wd - r.weekday + 7) % 7; if (back === 0 && p.h < r.hour) back = 7; day.setDate(day.getDate() - back); }
    const nowWall = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
    const slotWall = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), r.hour, 0);
    return { day, key: `${iso(day)}@${r.hour}`, hoursSince: (nowWall - slotWall) / 3600000 };
  }
  // The next scheduled reminder time (for the preview in Settings).
  function nextSlot(r, tz, now) {
    const p = zonedParts(tz, now);
    const day = new Date(p.y, p.m - 1, p.d);
    const passed = p.h >= r.hour;
    if (r.frequency === "daily") { if (passed) day.setDate(day.getDate() + 1); }
    else { let add = (r.weekday - p.wd + 7) % 7; if (add === 0 && passed) add = 7; day.setDate(day.getDate() + add); }
    return day;
  }
  function hourLabel(h) { return h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`; }

  return {
    PALETTE, SHAPES, UNITS, PRIORITIES, PIN_SPOTS, DEFAULT_SETTINGS, DAY, MON, MONTH_NAME, WEEKDAY,
    today, parse, iso, addCad, fmt, plural, cadLabel, uid, stamp, clone,
    normalize, normalizeTask, starterDoc, statusOf, statusText, sortRows,
    merge, sameData, digest, digestText, zonedParts, lastSlot, nextSlot, hourLabel
  };
});
