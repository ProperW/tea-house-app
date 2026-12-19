/* Tea House self-test. Run:  node tests/run.js   (GitHub runs it on every change, see
   .github/workflows/test.yml). Uses only made-up example data: none of your real tasks or
   your floor plan are in this public repo. Needs nothing but Node.js. */
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.join(__dirname, "..");
const C = require(path.join(ROOT, "js/core.js"));
global.window = global; require(path.join(ROOT, "js/art.js")); // the cats and crows drawings
const M = require(path.join(ROOT, "js/map.js")).HouseMap || global.HouseMap;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("✓", name); }
  catch (e) { failed++; console.log("✗", name, "\n   ", e && e.message); }
}

/* ---------- example data ---------- */
const day = (offset) => { const d = C.today(); d.setDate(d.getDate() + offset); return C.iso(d); };
function example() {
  return C.normalize({
    version: 2,
    categories: [
      { id: "water", name: "Water", color: "#0072B2", shape: "circle", updatedAt: "2026-01-01T00:00:00.000Z" },
      { id: "air", name: "Air", color: "#C2689E", shape: "diamond", updatedAt: "2026-01-01T00:00:00.000Z" }
    ],
    tasks: [
      { id: "filter", name: "Air filter", category: "air", cadence: { n: 3, unit: "months" }, priority: "critical", history: [day(-120)], updatedAt: "2026-01-01T00:00:00.000Z" },
      { id: "flush", name: "Flush heater", category: "water", cadence: { n: 1, unit: "years" }, priority: "normal", history: [day(-30)], updatedAt: "2026-01-01T00:00:00.000Z" },
      { id: "vents", name: "Wipe vents", category: "air", cadence: { n: 6, unit: "months" }, priority: "low", history: [day(-400)], updatedAt: "2026-01-01T00:00:00.000Z" },
      { id: "softener", name: "Salt", category: "water", cadence: { n: 2, unit: "months" }, priority: "normal", history: [day(-55)], updatedAt: "2026-01-01T00:00:00.000Z" }
    ],
    settings: { houseName: "Example House", timezone: "America/Los_Angeles", updatedAt: "2026-01-01T00:00:00.000Z" }
  });
}
function exampleMap() {
  return {
    updatedAt: "2026-01-01T00:00:00.000Z",
    view: { rotate: 25, tilt: 50 },
    lot: [[0, 0], [80, 0], [80, 60], [0, 60]],
    ground: [{ kind: "poly", surface: "driveway", pts: [[5, 40], [20, 40], [20, 60], [5, 60]] }],
    walls: [{ pts: [[0, 0], [80, 0]], h: 5 }],
    flowerBeds: [[30, 38, 45, 38]],
    buildings: [{ id: "house", name: "House", outline: [[25, 15], [60, 15], [60, 35], [25, 35]], wallH: 9, roofs: [{ pts: [[24, 14], [61, 14], [61, 36], [24, 36]], z: 9 }], openings: [{ kind: "door", a: [40, 35], b: [43, 35] }, { kind: "window", a: [30, 35], b: [34, 35] }] }],
    items: [{ id: "s", type: "sauna", x: 70, y: 5, rot: 0 }, { id: "t", type: "tree", x: 10, y: 10 }, { id: "c", type: "catBlack", x: 50, y: 45 }]
  };
}

/* ---------- the rules (shared with the reminder robot) ---------- */
test("tidying data twice changes nothing", () => { const a = example(); assert.ok(C.sameData(a, C.normalize(a))); assert.ok(C.sameData(C.normalize(JSON.parse(JSON.stringify(a))), a)); });
test("unknown fields are kept (the guide, the map, future additions)", () => {
  const raw = JSON.parse(JSON.stringify(example())); raw.tasks[0].guide = { steps: ["a"] }; raw.map = exampleMap(); raw.futureThing = 1;
  const n = C.normalize(raw); assert.deepStrictEqual(n.tasks[0].guide, { steps: ["a"] }); assert.ok(n.map && n.map.items.length === 3);
});
test("a new device's starter list never changes your real data", () => {
  const starter = C.starterDoc(); const s = JSON.parse(JSON.stringify(starter)); delete s.starter;
  s.tasks = s.tasks.filter((t) => !(t.starter && !t.updatedAt)); s.categories = s.categories.filter((c) => !(c.starter && !c.updatedAt));
  assert.ok(C.sameData(C.merge(s, example()), example()));
});
test("changes on two devices both survive, in either order", () => {
  const a = example(), phone = C.clone(a), laptop = C.clone(a);
  const p = phone.tasks.find((t) => t.id === "filter"); p.history.push(day(0)); p.updatedAt = "2026-06-01T00:00:00.000Z";
  const l = laptop.tasks.find((t) => t.id === "flush"); l.notes = "use vinegar"; l.updatedAt = "2026-06-01T00:01:00.000Z";
  const m1 = C.merge(phone, laptop), m2 = C.merge(laptop, phone);
  assert.ok(C.sameData(m1, m2));
  assert.ok(m1.tasks.find((t) => t.id === "filter").history.includes(day(0)));
  assert.strictEqual(m1.tasks.find((t) => t.id === "flush").notes, "use vinegar");
});
test("a deletion sticks across devices", () => {
  const a = example(), d = C.clone(a);
  d.tasks = d.tasks.filter((t) => t.id !== "vents"); d.deleted["task:vents"] = "2026-06-01T00:00:00.000Z";
  assert.ok(!C.merge(a, d).tasks.some((t) => t.id === "vents")); assert.ok(!C.merge(d, a).tasks.some((t) => t.id === "vents"));
});
test("newest settings and newest map win", () => {
  const a = example(), b = C.clone(a);
  b.settings.houseName = "Renamed"; b.settings.updatedAt = "2026-06-01T00:00:00.000Z";
  a.map = exampleMap(); b.map = exampleMap(); b.map.items.push({ id: "x", type: "bench", x: 5, y: 5 }); b.map.updatedAt = "2026-06-01T00:00:00.000Z";
  const m = C.merge(a, b); assert.strictEqual(m.settings.houseName, "Renamed"); assert.strictEqual(m.map.items.length, 4);
});
test("late / soon / fine / low priority are worked out right", () => {
  const a = example(), now = C.today(), s = a.settings;
  const st = (id) => C.statusOf(a.tasks.find((t) => t.id === id), now, s);
  assert.strictEqual(st("filter").bucket, "now"); assert.ok(st("filter").days < 0);
  assert.strictEqual(st("flush").bucket, "ok");
  assert.ok(st("vents").low);
  assert.strictEqual(st("softener").bucket, "soon");
});
test("months are added the calendar way (Jan 31 + 1 month = end of Feb)", () => {
  const d = C.addCad(new Date(2027, 0, 31), { n: 1, unit: "months" });
  assert.strictEqual(C.iso(d), "2027-02-28");
});
test("the reminder message lists what's late and what's coming", () => {
  const m = C.digestText(example(), C.today(), { lookaheadDays: 14, includeLow: false });
  assert.ok(/Example House: \d+ things? to do/.test(m.title), m.title);
  assert.ok(/Air filter/.test(m.body) && /Salt/.test(m.body) && !/Wipe vents/.test(m.body), m.body);
});
test("nothing due means no message", () => {
  const a = example(); a.tasks.forEach((t) => { t.history = [day(0)]; });
  assert.strictEqual(C.digestText(a, C.today(), { lookaheadDays: 7, includeLow: true }), null);
});
test("reminder times follow Los Angeles time, across daylight saving", () => {
  const r = { enabled: true, frequency: "weekly", weekday: 6, hour: 8 };
  for (const iso of ["2027-03-13T20:00:00Z", "2027-03-14T20:00:00Z", "2027-11-06T20:00:00Z", "2027-11-07T20:00:00Z"]) {
    const s = C.lastSlot(r, "America/Los_Angeles", new Date(iso));
    assert.strictEqual(s.day.getDay(), 6, iso);
    assert.ok(s.hoursSince >= 0 && s.hoursSince < 24 * 7, iso);
  }
  const sat = C.lastSlot(r, "America/Los_Angeles", new Date("2027-03-13T16:30:00Z")); // Sat 8:30 AM PST
  assert.strictEqual(sat.key, "2027-03-13@8"); assert.ok(Math.abs(sat.hoursSince - 0.5) < 0.01);
  const daily = C.lastSlot({ frequency: "daily", hour: 21 }, "America/Los_Angeles", new Date("2027-07-04T03:00:00Z")); // Jul 3, 8 PM PDT
  assert.strictEqual(daily.key, "2027-07-02@21");
});
test("works for years: dates far ahead behave", () => {
  const t = { id: "x", name: "x", category: "air", cadence: { n: 1, unit: "years" }, history: ["2040-02-29"] };
  const st = C.statusOf(C.normalize({ tasks: [t], categories: [{ id: "air", name: "Air" }] }).tasks[0], new Date(2041, 1, 20), {});
  assert.ok(st.next instanceof Date && !isNaN(st.next) && st.next.getFullYear() === 2041);
});
test("an old-format list still imports", () => {
  const n = C.normalize([{ id: "a", name: "Old task", category: "Water", every: 3, unit: "months", history: [] }]);
  assert.ok(n.tasks.length === 1 && n.categories.length >= 1);
});

/* ---------- the 3D map ---------- */
test("the map draws (no broken numbers) from every angle", () => {
  for (const rotate of [0, 25, 70, 115, 205, 300]) for (const tilt of [32, 50, 72]) {
    const out = M.render(exampleMap(), { view: { rotate, tilt }, pins: [], zoom: 1 });
    assert.ok(/^<svg/.test(out.svg) && !/NaN|undefined|Infinity/.test(out.svg), `rotate ${rotate} tilt ${tilt}`);
  }
});
test("zoomed and focused map draws", () => {
  const out = M.render(exampleMap(), { zoom: 4, focus: [70, 5] });
  assert.ok(!/NaN/.test(out.svg)); const [px, py] = out.toPct(70, 5, 0); assert.ok(Number.isFinite(px) && Number.isFinite(py));
});
test("an unknown thing in the yard is skipped, not a crash", () => {
  const m = exampleMap(); m.items.push({ id: "?", type: "spaceship", x: 40, y: 50 });
  assert.ok(/^<svg/.test(M.render(m, {}).svg));
});
test("new things land on open lawn, not on the house", () => {
  const m = exampleMap(); const s = M.freeSpot(m, [40, 25], 4, 4);
  assert.ok(!(s[0] > 23 && s[0] < 62 && s[1] > 13 && s[1] < 37), JSON.stringify(s));
});
test("labels on the house sit on the roof", () => { assert.ok(M.heightAt(exampleMap(), 40, 25) > 8); assert.strictEqual(M.heightAt(exampleMap(), 5, 50), 0); });

/* ---------- the app's files ---------- */
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
test("every app file has valid JavaScript", () => {
  for (const f of ["config.js", "sw.js"].concat(fs.readdirSync(path.join(ROOT, "js")).map((x) => "js/" + x))) new vm.Script(read(f), { filename: f });
});
test("the page loads every script, and each one exists", () => {
  const html = read("index.html");
  const scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(scripts.length >= 10);
  for (const s of scripts) assert.ok(fs.existsSync(path.join(ROOT, s)), s);
  assert.ok(!/fonts\.googleapis|cdn\.|unpkg|jsdelivr/.test(html), "the app should not depend on outside servers");
});
test("the offline copy includes every file the app needs", () => {
  const sw = read("sw.js"); const files = JSON.parse(sw.slice(sw.indexOf("["), sw.indexOf("]") + 1).replace(/,\s*\]/, "]"));
  for (const f of files) if (f !== "./") assert.ok(fs.existsSync(path.join(ROOT, f)), "missing " + f);
  const html = read("index.html");
  for (const m of html.matchAll(/(?:src|href)="((?:js|css|fonts|icons)\/[^"]+|config\.js|manifest\.webmanifest)"/g)) assert.ok(files.includes(m[1]), m[1] + " is not in sw.js FILES");
});
test("the fonts are stored in the app", () => {
  const css = read("fonts/fonts.css");
  for (const m of css.matchAll(/url\(([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(ROOT, "fonts", m[1])), m[1]);
});
test("no real house data in this public repo", () => {
  const cfg = read("config.js");
  assert.ok(!fs.existsSync(path.join(ROOT, "data")), "a data folder belongs in the private repo");
  assert.ok(/dataRepo/.test(cfg));
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
