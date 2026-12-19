/* map.js — the 3D map of your lot, drawn in the same cute style as the cottage.
   The map itself (lot, house, garage, paving, and the things in the yard) is data in
   your private repo (house.json → "map"), so your floor plan never sits in this public
   code. All measurements are in FEET from the lot's north-west corner (x east, y south).
   This file turns that data into a picture seen from the front yard, up in the air. */
(function (root) {
  "use strict";
  const INK = "#2E2A26";
  const r2 = (n) => Math.round(n * 100) / 100;

  /* ---------- camera ---------- */
  function camera(view) {
    const th = ((view && view.rotate != null ? view.rotate : 25) * Math.PI) / 180;
    const t = ((view && view.tilt != null ? view.tilt : 50) * Math.PI) / 180;
    const c = Math.cos(th), s = Math.sin(th), st = Math.sin(t), ct = Math.cos(t);
    return {
      st, ct, toCam: [s, c],
      P: (x, y, z) => [x * c - y * s, (x * s + y * c) * st - (z || 0) * ct],
      depth: (x, y, z) => (x * s + y * c) * ct + (z || 0) * st,
      // screen point → ground point at height z
      unproject: (sx, sy, z) => { const X = sx, Y = (sy + (z || 0) * ct) / st; return [X * c + Y * s, -X * s + Y * c]; }
    };
  }

  /* ---------- little helpers ---------- */
  function shade(hex, k) { // k < 1 darker, > 1 lighter
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)));
    return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  const LIGHT = (() => { const v = [-0.45, 0.55, 0.9], m = Math.hypot(...v); return v.map((x) => x / m); })();
  function lit(hex, n) { // n = surface normal [x, y, z]
    const m = Math.hypot(...n) || 1, d = (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / m;
    return shade(hex, 0.8 + 0.3 * Math.max(0, d));
  }
  function inside(pt, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function rand(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const rectPts = (b) => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]];

  function makeCtx(cam) {
    const path = (pts3) => "M" + pts3.map(([x, y, z]) => cam.P(x, y, z).map(r2).join(" ")).join("L") + "Z";
    const poly = (pts3, fill, extra) => `<path d="${path(pts3)}" fill="${fill}" ${extra || `stroke="${INK}" stroke-width="0.3" stroke-linejoin="round"`}/>`;
    const at = (x, y, z) => cam.P(x, y, z).map(r2);
    return { cam, path, poly, at };
  }

  /* Faces of an upright box (rotated rect footprint). Returns [{pts, n, side}] for visible sides + top. */
  function boxFaces(cam, cx, cy, w, d, h, rot, z0) {
    const a = ((rot || 0) * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
    const L = (u, v) => [cx + u * ca - v * sa, cy + u * sa + v * ca];
    const c = [L(-w / 2, -d / 2), L(w / 2, -d / 2), L(w / 2, d / 2), L(-w / 2, d / 2)]; // back-left, back-right, front-right, front-left
    const b = z0 || 0, top = b + h, out = [];
    const sides = [["back", 0, 1], ["right", 1, 2], ["front", 2, 3], ["left", 3, 0]];
    for (const [side, i, j] of sides) {
      const [x1, y1] = c[i], [x2, y2] = c[j];
      const mx = (x1 + x2) / 2 - cx, my = (y1 + y2) / 2 - cy;
      if (mx * cam.toCam[0] + my * cam.toCam[1] <= 0) continue;
      out.push({ side, pts: [[x1, y1, b], [x2, y2, b], [x2, y2, top], [x1, y1, top]], n: [mx, my, 0], a: [x1, y1], b2: [x2, y2] });
    }
    out.sort((p, q) => cam.depth(...p.pts[0]) + cam.depth(...p.pts[1]) - cam.depth(...q.pts[0]) - cam.depth(...q.pts[1]));
    out.push({ side: "top", pts: c.map(([x, y]) => [x, y, top]), n: [0, 0, 1] });
    return { faces: out, corners: c, L };
  }
  // A point on a side face: u from 0..1 along the face, z height.
  const onFace = (f, u, z) => [f.a[0] + (f.b2[0] - f.a[0]) * u, f.a[1] + (f.b2[1] - f.a[1]) * u, z];

  function hipRoof(corners, z0, pitch) {
    const [A, B, C, D] = corners;
    const len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
    let [p, q, r, s] = len(A, B) >= len(B, C) ? [A, B, C, D] : [B, C, D, A];
    const long = len(p, q), short = len(q, r), half = short / 2, h = half * pitch;
    const ux = (q[0] - p[0]) / long, uy = (q[1] - p[1]) / long;
    const ox = (A[0] + B[0] + C[0] + D[0]) / 4, oy = (A[1] + B[1] + C[1] + D[1]) / 4;
    const k = Math.max(0, long / 2 - half);
    const R1 = [ox - ux * k, oy - uy * k, z0 + h], R2 = [ox + ux * k, oy + uy * k, z0 + h];
    const P3 = (pt) => [pt[0], pt[1], z0];
    return [[P3(p), P3(q), R2, R1], [P3(r), P3(s), R1, R2], [P3(q), P3(r), R2], [P3(s), P3(p), R1]];
  }
  function normalOf(pts) {
    const [a, b, c] = pts;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[2] < 0) n = n.map((x) => -x);
    return n;
  }
  const centroidDepth = (cam, pts) => pts.reduce((s, p) => s + cam.depth(p[0], p[1], p[2]), 0) / pts.length;

  /* ---------- buildings ---------- */
  function drawBuilding(ctx, b) {
    const { cam, poly } = ctx;
    const H = b.wallH || 9, wall = b.wallColor || "#F8EBDD", roofC = b.roofColor || "#D9785B";
    const out = b.outline;
    let area = 0;
    for (let i = 0; i < out.length; i++) { const [x1, y1] = out[i], [x2, y2] = out[(i + 1) % out.length]; area += x1 * y2 - x2 * y1; }
    const faces = [];
    for (let i = 0; i < out.length; i++) {
      const [x1, y1] = out[i], [x2, y2] = out[(i + 1) % out.length];
      let n = [y2 - y1, -(x2 - x1)]; if (area < 0) n = [-n[0], -n[1]];
      if (n[0] * cam.toCam[0] + n[1] * cam.toCam[1] <= 0) continue;
      faces.push({ a: [x1, y1], b2: [x2, y2], n, pts: [[x1, y1, 0], [x2, y2, 0], [x2, y2, H], [x1, y1, H]] });
    }
    faces.sort((p, q) => centroidDepth(cam, p.pts) - centroidDepth(cam, q.pts));
    let svg = "";
    for (const f of faces) {
      const col = lit(wall, [f.n[0], f.n[1], 0]);
      svg += poly(f.pts, col);
      const len = Math.hypot(f.b2[0] - f.a[0], f.b2[1] - f.a[1]);
      svg += poly([onFace(f, 0, 0), onFace(f, 1, 0), onFace(f, 1, 0.7), onFace(f, 0, 0.7)], shade("#D9CDBD", 0.95), `stroke="none"`);
      for (const o of b.openings || []) {
        // Is this opening on this face?
        const d1 = Math.abs((f.b2[0] - f.a[0]) * (o.a[1] - f.a[1]) - (f.b2[1] - f.a[1]) * (o.a[0] - f.a[0])) / len;
        const d2 = Math.abs((f.b2[0] - f.a[0]) * (o.b[1] - f.a[1]) - (f.b2[1] - f.a[1]) * (o.b[0] - f.a[0])) / len;
        if (d1 > 0.3 || d2 > 0.3) continue;
        const proj = (p) => ((p[0] - f.a[0]) * (f.b2[0] - f.a[0]) + (p[1] - f.a[1]) * (f.b2[1] - f.a[1])) / (len * len);
        let u1 = proj(o.a), u2 = proj(o.b); if (u1 > u2) [u1, u2] = [u2, u1];
        if (u2 < -0.01 || u1 > 1.01) continue;
        const q = (u, z) => onFace(f, u, z);
        const sill = o.sill || 0, head = o.head || 6.67, pad = 0.25 / len;
        if (o.kind === "window") {
          svg += poly([q(u1 - pad, sill - 0.25), q(u2 + pad, sill - 0.25), q(u2 + pad, head + 0.25), q(u1 - pad, head + 0.25)], "#FFFFFF", `stroke="${INK}" stroke-width="0.22"`);
          svg += poly([q(u1, sill), q(u2, sill), q(u2, head), q(u1, head)], "#CFE6F2", `stroke="none"`);
          const um = (u1 + u2) / 2;
          svg += `<path d="${ctx.path([q(um, sill), q(um, head)]).replace("Z", "")}" stroke="#FFFFFF" stroke-width="0.35" fill="none"/>`;
        } else if (o.kind === "garage") {
          svg += poly([q(u1, 0), q(u2, 0), q(u2, head), q(u1, head)], "#EFE8DC", `stroke="${INK}" stroke-width="0.25"`);
          for (let z = 1.2; z < head; z += 1.4) svg += `<path d="M${ctx.at(...q(u1, z)).join(" ")}L${ctx.at(...q(u2, z)).join(" ")}" stroke="#CFC5B5" stroke-width="0.25"/>`;
        } else {
          const glass = o.kind === "glassDoor";
          svg += poly([q(u1, 0), q(u2, 0), q(u2, head), q(u1, head)], glass ? "#CFE6F2" : (o.color || "#8C6E54"), `stroke="${INK}" stroke-width="0.25"`);
          if (glass) { const um = (u1 + u2) / 2; svg += `<path d="M${ctx.at(...q(um, 0)).join(" ")}L${ctx.at(...q(um, head)).join(" ")}" stroke="${INK}" stroke-width="0.2"/>`; }
          else svg += `<circle cx="${ctx.at(...q(u2 - 0.18 * (u2 - u1), 3.1))[0]}" cy="${ctx.at(...q(u2 - 0.18 * (u2 - u1), 3.1))[1]}" r="0.3" fill="#F7C948"/>`;
        }
      }
    }
    // Awnings (flat roofs on posts)
    for (const aw of b.awnings || []) {
      const z = aw.z || 8;
      const [x1, y1, x2, y2] = aw.box;
      for (const [px, py] of [[x1 + 0.3, y1 + 0.3], [x1 + 0.3, y2 - 0.3]]) svg += `<path d="M${ctx.at(px, py, 0).join(" ")}L${ctx.at(px, py, z).join(" ")}" stroke="${INK}" stroke-width="0.35"/>`;
      svg += poly(rectPts(aw.box).map(([x, y]) => [x, y, z]), lit(roofC, [0, 0.2, 1]));
    }
    // Roofs: pieces in the order listed (lower pieces first, so the main roof tucks over them),
    // each piece's faces far to near.
    for (const r of b.roofs || []) {
      const corners = r.pts || rectPts(r.box);
      const rf = hipRoof(corners, r.z != null ? r.z : H - 0.3, r.pitch || b.pitch || 0.35);
      rf.sort((p, q) => centroidDepth(cam, p) - centroidDepth(cam, q));
      for (const pts of rf) {
        svg += poly(pts, lit(roofC, normalOf(pts)), `stroke="${INK}" stroke-width="0.3" stroke-linejoin="round"`);
        // shingle rows: lines parallel to the eave
        const z0 = pts[0][2], top = pts[pts.length - 1][2], rows = 4;
        const lerp = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
        const [P, Q] = [pts[0], pts[1]], [E1, E2] = pts.length === 4 ? [pts[3], pts[2]] : [pts[2], pts[2]];
        for (let k = 1; k <= rows; k++) {
          const f = k / (rows + 1); if (top - z0 < 0.2) break;
          const a = ctx.at(...lerp(P, E1, f)), c = ctx.at(...lerp(Q, E2, f));
          svg += `<path d="M${a.join(" ")}L${c.join(" ")}" stroke="${shade(roofC, 0.78)}" stroke-width="0.18" opacity="0.7"/>`;
        }
      }
    }
    return svg;
  }

  /* ---------- things in the yard ---------- */
  const T = {};
  const cyl = (ctx, x, y, r, h, fill, z0) => {
    const { at, cam } = ctx, b = at(x, y, z0 || 0), t = at(x, y, (z0 || 0) + h), ry = r * cam.st;
    return `<path d="M${r2(b[0] - r)} ${t[1]}V${b[1]}A${r} ${r2(ry)} 0 0 0 ${r2(b[0] + r)} ${b[1]}V${t[1]}Z" fill="${fill}" stroke="${INK}" stroke-width="0.25"/>` +
      `<ellipse cx="${t[0]}" cy="${t[1]}" rx="${r}" ry="${r2(ry)}" fill="${shade(fill.startsWith("#") ? fill : "#FFFFFF", 1.08)}" stroke="${INK}" stroke-width="0.25"/>`;
  };
  const shadow = (ctx, x, y, rx) => { const p = ctx.at(x, y, 0); return `<ellipse cx="${p[0]}" cy="${p[1]}" rx="${rx}" ry="${r2(rx * ctx.cam.st)}" fill="rgba(0,0,0,0.12)"/>`; };

  T.sauna = {
    label: "Cube sauna", w: 7.03, d: 5.92, h: 7.16,
    draw(ctx, it) {
      const { poly, cam } = ctx;
      const w = it.w || this.w, d = it.d || this.d, h = it.h || this.h;
      const { faces } = boxFaces(cam, it.x, it.y, w, d, h, it.rot, 0);
      let s = "";
      const body = "#2B2E33";
      for (const f of faces) {
        if (f.side === "top") continue;
        s += poly(f.pts, lit(body, f.n));
        for (let z = 0.55; z < h; z += 0.55) s += `<path d="M${ctx.at(...onFace(f, 0, z)).join(" ")}L${ctx.at(...onFace(f, 1, z)).join(" ")}" stroke="#454A52" stroke-width="0.12"/>`;
        if (f.side === "front") { // glass door with a warm glow, black frame
          s += poly([onFace(f, 0.12, 0.2), onFace(f, 0.47, 0.2), onFace(f, 0.47, 6.3), onFace(f, 0.12, 6.3)], "#141618", `stroke="none"`);
          s += poly([onFace(f, 0.15, 0.35), onFace(f, 0.44, 0.35), onFace(f, 0.44, 6.15), onFace(f, 0.15, 6.15)], "#F2C46B", `stroke="none" opacity="0.9"`);
          s += poly([onFace(f, 0.15, 3.4), onFace(f, 0.44, 3.4), onFace(f, 0.44, 6.15), onFace(f, 0.15, 6.15)], "#FFE2A3", `stroke="none" opacity="0.6"`);
          s += poly([onFace(f, 0.58, 3.6), onFace(f, 0.88, 3.6), onFace(f, 0.88, 5.6), onFace(f, 0.58, 5.6)], "#141618", `stroke="none"`);
          s += poly([onFace(f, 0.61, 3.75), onFace(f, 0.85, 3.75), onFace(f, 0.85, 5.45), onFace(f, 0.61, 5.45)], "#F2C46B", `stroke="none" opacity="0.75"`);
        } else if (f.side === "left" || f.side === "right") {
          s += poly([onFace(f, 0.3, 4), onFace(f, 0.7, 4), onFace(f, 0.7, 5.6), onFace(f, 0.3, 5.6)], "#141618", `stroke="none"`);
          s += poly([onFace(f, 0.33, 4.15), onFace(f, 0.67, 4.15), onFace(f, 0.67, 5.45), onFace(f, 0.33, 5.45)], "#E9B85E", `stroke="none" opacity="0.7"`);
        }
      }
      const cap = boxFaces(cam, it.x, it.y, w + 0.5, d + 0.5, 0.35, it.rot, h);
      for (const f of cap.faces) s += poly(f.pts, f.side === "top" ? "#3A3E44" : "#1B1D20");
      return s;
    }
  };
  T.gardenBed = {
    label: "Garden bed", w: 16, d: 8, h: 1.6,
    draw(ctx, it) {
      const { poly, cam } = ctx;
      const w = it.w || this.w, d = it.d || this.d, h = it.h || this.h;
      const box = boxFaces(cam, it.x, it.y, w, d, h, it.rot, 0);
      let s = "";
      for (const f of box.faces) {
        if (f.side === "top") { s += poly(f.pts, "#8A623F"); const inner = boxFaces(cam, it.x, it.y, w - 0.8, d - 0.8, h - 0.05, it.rot, 0).faces.find((g) => g.side === "top"); s += poly(inner.pts, "#6B4A32", `stroke="none"`); }
        else { s += poly(f.pts, lit("#B07A52", f.n)); s += `<path d="M${ctx.at(...onFace(f, 0, h / 2)).join(" ")}L${ctx.at(...onFace(f, 1, h / 2)).join(" ")}" stroke="#8A623F" stroke-width="0.15"/>`; }
      }
      // plants in rows
      const rnd = rand(Math.round(it.x * 13 + it.y * 7));
      for (let i = 0; i < Math.round(w * d / 9); i++) {
        const u = -w / 2 + 1.2 + rnd() * (w - 2.4), v = -d / 2 + 1.2 + rnd() * (d - 2.4), p = box.L(u, v), q = ctx.at(p[0], p[1], h + 0.3);
        const big = 0.7 + rnd() * 0.6;
        s += `<circle cx="${q[0]}" cy="${q[1]}" r="${r2(big)}" fill="${["#7FB86A", "#5E9E4F", "#9CCB7C"][i % 3]}" stroke="#4D8A3A" stroke-width="0.12"/>`;
        if (i % 5 === 0) s += `<circle cx="${r2(q[0] + 0.3)}" cy="${r2(q[1] - 0.2)}" r="0.28" fill="#E2574C"/>`;
      }
      if (it.fence !== false) { // deer fence: corner posts, top rails, light netting
        const fh = 6.5;
        const C4 = box.corners;
        for (const [x, y] of C4) s += `<path d="M${ctx.at(x, y, h).join(" ")}L${ctx.at(x, y, h + fh).join(" ")}" stroke="#C8A97E" stroke-width="0.3"/>`;
        s += `<path d="${ctx.path(C4.map(([x, y]) => [x, y, h + fh]))}" fill="rgba(255,255,255,0.12)" stroke="#C8A97E" stroke-width="0.25"/>`;
      }
      return s;
    }
  };
  T.cedar = {
    label: "Cedar tree", w: 10, d: 10, tall: 34,
    draw(ctx, it) {
      const k = (it.size || 1), p = ctx.at(it.x, it.y, 0);
      const crows = it.crows !== false && window.HouseArt && window.HouseArt.crow;
      return shadow(ctx, it.x, it.y, 5 * k) + `<g transform="translate(${p[0]} ${p[1]}) scale(${r2(0.17 * k)})">
        <rect x="-4" y="-44" width="8" height="44" rx="2" fill="#7A5A3C" stroke="${INK}" stroke-width="1.4"/>
        <g stroke="#2E4D3B" stroke-width="1.4" stroke-linejoin="round" transform="translate(-36 -240)">
          <path d="M36 150 L71 204 Q53.5 198 36 204 Q18.5 198 1 204 Z" fill="#3F6B50"/>
          <path d="M36 122 L66 174 Q51 168 36 174 Q21 168 6 174 Z" fill="#4E8062"/>
          <path d="M36 96 L60 144 Q48 138 36 144 Q24 138 12 144 Z" fill="#3F6B50"/>
          <path d="M36 74 L54 116 Q45 110 36 116 Q27 110 18 116 Z" fill="#4E8062"/>
          <path d="M36 54 L47 90 Q41.5 84 36 90 Q30.5 84 25 90 Z" fill="#3F6B50"/>
          <path d="M30 66 l-3 10 M26 92 l-5 14 M22 122 l-6 16 M18 152 l-8 18 M14 180 l-8 16" stroke="#7FB08F" stroke-width="2" stroke-linecap="round" opacity="0.55"/>
          ${crows ? window.HouseArt.crow(37, 48, false) + window.HouseArt.crow(55, 134, true) : ""}
        </g></g>`;
    }
  };
  T.tree = {
    label: "Tree", w: 10, d: 10, tall: 14,
    draw(ctx, it) {
      const k = it.size || 1, p = ctx.at(it.x, it.y, 0);
      return shadow(ctx, it.x, it.y, 5 * k) + `<g transform="translate(${p[0]} ${p[1]}) scale(${r2(k)})">
        <path d="M-0.7 0 L-0.5 -7 L0.5 -7 L0.7 0 Z" fill="#7A5A3C" stroke="${INK}" stroke-width="0.25"/>
        <path d="M-5 -8 a3 3 0 0 1 2 -5 a3.5 3.5 0 0 1 6 0 a3 3 0 0 1 2 5 a2.8 2.8 0 0 1 -3 3 h-4 a2.8 2.8 0 0 1 -3 -3z" fill="#6FA35C" stroke="#3E6B33" stroke-width="0.3"/>
        <circle cx="-1.6" cy="-10.5" r="1.2" fill="#8DBE76"/></g>`;
    }
  };
  T.shrub = {
    label: "Bush", w: 3, d: 3,
    draw(ctx, it) {
      const k = it.size || 1, p = ctx.at(it.x, it.y, 0);
      return `<g transform="translate(${p[0]} ${p[1]}) scale(${r2(k)})"><path d="M-2 0 a1.4 1.4 0 0 1 0 -2 a1.6 1.6 0 0 1 2.4 -1 a1.5 1.5 0 0 1 1.8 1.6 a1.2 1.2 0 0 1 -0.2 1.4 Z" fill="#7FB86A" stroke="#4D8A3A" stroke-width="0.25"/></g>`;
    }
  };
  T.waterHeater = {
    label: "Water heater", w: 2, d: 2, tall: 6,
    draw(ctx, it) {
      const z = 5.2, top = ctx.at(it.x, it.y, z), base = ctx.at(it.x, it.y, 0);
      return shadow(ctx, it.x, it.y, 1.4) + cyl(ctx, it.x, it.y, 1, z, "#EDF1F4") +
        `<rect x="${r2(base[0] - 0.4)}" y="${r2(base[1] - 1.5)}" width="0.8" height="0.6" rx="0.15" fill="${INK}"/><circle cx="${base[0]}" cy="${r2(base[1] - 1.2)}" r="0.18" fill="#F2A33A"/>` +
        `<path d="M${top[0]} ${top[1]}v-0.9" stroke="#9AA3AA" stroke-width="0.45"/>`;
    }
  };
  T.softener = {
    label: "Water softener", w: 2.6, d: 1.6, tall: 5,
    draw(ctx, it) {
      const a = ((it.rot || 0) * Math.PI) / 180, dx = Math.cos(a) * 0.75, dy = Math.sin(a) * 0.75;
      const t = ctx.at(it.x - dx, it.y - dy, 4.4);
      return shadow(ctx, it.x, it.y, 1.6) + cyl(ctx, it.x - dx, it.y - dy, 0.5, 4.4, "#5E7FA3") +
        `<rect x="${r2(t[0] - 0.65)}" y="${r2(t[1] - 0.55)}" width="1.3" height="0.75" rx="0.2" fill="#3E4A57" stroke="${INK}" stroke-width="0.2"/>` +
        cyl(ctx, it.x + dx, it.y + dy, 0.7, 3, "#ECE6DA");
    }
  };
  T.acUnit = {
    label: "AC unit", w: 3, d: 3, h: 2.8,
    draw(ctx, it) {
      const { faces } = boxFaces(ctx.cam, it.x, it.y, 3, 3, 2.8, it.rot, 0);
      let s = "";
      for (const f of faces) {
        s += ctx.poly(f.pts, f.side === "top" ? "#E3E7EA" : lit("#CBD2D8", f.n));
        if (f.side !== "top") for (let u = 0.15; u < 0.9; u += 0.12) s += `<path d="M${ctx.at(...onFace(f, u, 0.3)).join(" ")}L${ctx.at(...onFace(f, u, 2.4)).join(" ")}" stroke="#9AA3AA" stroke-width="0.12"/>`;
      }
      const c = ctx.at(it.x, it.y, 2.8);
      return s + `<ellipse cx="${c[0]}" cy="${c[1]}" rx="1.1" ry="${r2(1.1 * ctx.cam.st)}" fill="#3E4A57"/>`;
    }
  };
  T.trashBins = {
    label: "Trash bins", w: 5, d: 2.5,
    draw(ctx, it) {
      let s = "";
      [["#2F6E3C", -1.6], ["#2E5E9A", 0], ["#3A3E44", 1.6]].forEach(([col, u]) => {
        const a = ((it.rot || 0) * Math.PI) / 180, x = it.x + u * Math.cos(a), y = it.y + u * Math.sin(a);
        const { faces } = boxFaces(ctx.cam, x, y, 1.5, 2, 3.4, it.rot, 0);
        for (const f of faces) s += ctx.poly(f.pts, f.side === "top" ? shade(col, 1.15) : lit(col, f.n));
      });
      return s;
    }
  };
  T.bench = {
    label: "Bench", w: 5, d: 1.6,
    draw(ctx, it) {
      let s = "";
      const legs = boxFaces(ctx.cam, it.x, it.y, 4.4, 1.2, 1.4, it.rot, 0);
      for (const f of legs.faces) if (f.side !== "top") s += ctx.poly(f.pts, lit("#8A623F", f.n));
      const seat = boxFaces(ctx.cam, it.x, it.y, 5, 1.6, 0.25, it.rot, 1.4);
      for (const f of seat.faces) s += ctx.poly(f.pts, f.side === "top" ? "#C99A6B" : "#A27B55");
      return s;
    }
  };
  T.firePit = {
    label: "Fire pit", w: 3.5, d: 3.5,
    draw(ctx, it) {
      const p = ctx.at(it.x, it.y, 1.2);
      return cyl(ctx, it.x, it.y, 1.75, 1.2, "#9C948A") + `<ellipse cx="${p[0]}" cy="${p[1]}" rx="1.2" ry="${r2(1.2 * ctx.cam.st)}" fill="#3E2C1C"/>` +
        `<path d="M${p[0]} ${r2(p[1] - 1.6)} q0.9 0.9 0.5 1.6 q-0.5 0.3 -1 0 q-0.4 -0.7 0.5 -1.6z" fill="#F2A33A"/>`;
    }
  };
  const catSprite = (fn) => ({
    label: fn === "catBlack" ? "Black cat" : "Tabby cat", w: 1.5, d: 1.5, tall: 4,
    draw(ctx, it) {
      const p = ctx.at(it.x, it.y, 0), art = window.HouseArt;
      if (!art || !art[fn]) return "";
      return `<g transform="translate(${p[0]} ${p[1]}) scale(0.1)">${art[fn](0, 0)}</g>`;
    }
  });
  T.catBlack = catSprite("catBlack");
  T.catTabby = catSprite("catTabby");

  /* ---------- the whole map ---------- */
  const GROUND = {
    street: ["#B9BDBF", "#A4A9AC"], sidewalk: ["#E9E6DF", "#D3CEC3"], driveway: ["#E6E0D5", "#CFC6B8"],
    walk: ["#E6E0D5", "#CFC6B8"], slab: ["#DEDAD2", "#C9C3B8"], patio: ["#E2D3C2", "#CDBBA6"], gravel: ["#D8D0C4", "#C2B8A9"], lawn: ["#CFE3C4", "#A8C79A"]
  };

  function footprint(it) {
    const t = T[it.type] || {}, w = it.w || t.w || 2, d = it.d || t.d || 2, a = ((it.rot || 0) * Math.PI) / 180;
    const ca = Math.cos(a), sa = Math.sin(a), L = (u, v) => [it.x + u * ca - v * sa, it.y + u * sa + v * ca];
    return [L(-w / 2, -d / 2), L(w / 2, -d / 2), L(w / 2, d / 2), L(-w / 2, d / 2)];
  }
  // Does a ray from p toward the camera cross polygon poly?
  function blocks(p, poly, toCam) {
    for (let k = 1; k <= 60; k++) { const q = [p[0] + toCam[0] * k, p[1] + toCam[1] * k]; if (inside(q, poly)) return true; }
    return false;
  }

  /* Screen box of an object, for deciding which pairs can overlap on screen. */
  function screenBox(o, cam) {
    let pts;
    if (o.kind === "building") pts = o.foot.flatMap(([x, y]) => [cam.P(x, y, 0), cam.P(x, y, (o.b.wallH || 9) + 7)]);
    else if (o.kind === "wall") pts = [o.p, o.q].flatMap(([x, y]) => [cam.P(x, y, 0), cam.P(x, y, o.h)]);
    else { const t = T[o.it.type] || {}, h = (t.tall || t.h || 3) * (o.it.size || 1); pts = o.foot.flatMap(([x, y]) => [cam.P(x, y, 0), cam.P(x, y, h)]); }
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  /* Far-to-near order. Something whose line of sight to the camera passes through a
     building is drawn before it; otherwise nearer things are drawn later. */
  function drawOrder(objs, cam) {
    const n = objs.length, boxes = objs.map((o) => screenBox(o, cam));
    const after = objs.map(() => []), indeg = new Array(n).fill(0);
    const overlap = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (!overlap(boxes[i], boxes[j])) continue;
      const A = objs[i], B = objs[j];
      let first;
      if (A.kind === "building" && B.kind !== "building") first = blocks(B.c, A.foot, cam.toCam) ? j : i;
      else if (B.kind === "building" && A.kind !== "building") first = blocks(A.c, B.foot, cam.toCam) ? i : j;
      else if (A.kind === "building" && B.kind === "building") first = blocks(A.c, B.foot, cam.toCam) ? i : blocks(B.c, A.foot, cam.toCam) ? j : (A.d <= B.d ? i : j);
      else first = A.d <= B.d ? i : j;
      const second = first === i ? j : i;
      after[first].push(second); indeg[second]++;
    }
    const out = [], done = new Array(n).fill(false);
    while (out.length < n) {
      let pick = -1;
      for (let i = 0; i < n; i++) if (!done[i] && indeg[i] === 0 && (pick < 0 || objs[i].d < objs[pick].d)) pick = i;
      if (pick < 0) for (let i = 0; i < n; i++) if (!done[i] && (pick < 0 || objs[i].d < objs[pick].d)) pick = i; // a loop: fall back to depth
      done[pick] = true; out.push(objs[pick]);
      for (const k of after[pick]) indeg[k]--;
    }
    return out;
  }

  function render(map, opts) {
    opts = opts || {};
    const cam = camera(Object.assign({}, map.view, opts.view || {}));
    const ctx = makeCtx(cam);
    const { poly, at } = ctx;
    // View box: the lot (plus building heights), with a small margin
    const pts = map.lot.map(([x, y]) => cam.P(x, y, 0)).concat((map.buildings || []).flatMap((b) => b.outline.map(([x, y]) => cam.P(x, y, (b.wallH || 9) + 6))));
    const pad = 3;
    let minX = Math.min(...pts.map((p) => p[0])) - pad, maxX = Math.max(...pts.map((p) => p[0])) + pad;
    let minY = Math.min(...pts.map((p) => p[1])) - pad - 8, maxY = Math.max(...pts.map((p) => p[1])) + pad;
    if (map.view && map.view.crop) [minX, minY, maxX, maxY] = map.view.crop;
    // Keep the picture's shape steady while turning (opts.aspect = width / height)
    if (opts.aspect) {
      const w = maxX - minX, h = maxY - minY;
      if (w / h < opts.aspect) { const add = (h * opts.aspect - w) / 2; minX -= add; maxX += add; }
      else { const add = (w / opts.aspect - h) / 2; minY -= add; maxY += add; }
    }
    const full = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    // Zoom in around a spot on the lot (opts.focus, in feet)
    const zoom = Math.max(1, Math.min(6, opts.zoom || 1));
    let vb = full;
    if (zoom > 1) {
      const w = full.w / zoom, h = full.h / zoom;
      let [cx, cy] = opts.focus ? cam.P(opts.focus[0], opts.focus[1], 0) : [full.x + full.w / 2, full.y + full.h / 2];
      cx = Math.min(full.x + full.w - w / 2, Math.max(full.x + w / 2, cx));
      cy = Math.min(full.y + full.h - h / 2, Math.max(full.y + h / 2, cy));
      vb = { x: cx - w / 2, y: cy - h / 2, w, h };
    }

    let s = `<rect x="${r2(full.x - 40)}" y="${r2(full.y - 40)}" width="${r2(full.w + 80)}" height="${r2(full.h + 80)}" fill="#E3ECDD"/>`;
    // ground
    for (const g of map.ground || []) {
      if (g.kind === "circle") {
        const n = 48, c = g.center, r = g.r;
        const ring = Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos((i / n) * 2 * Math.PI), c[1] + r * Math.sin((i / n) * 2 * Math.PI), 0]);
        const [f, st] = GROUND[g.surface] || GROUND.street;
        s += poly(ring, f, `stroke="${st}" stroke-width="0.4"`);
        continue;
      }
      if (g.kind === "lot") { s += poly(g.pts.map(([x, y]) => [x, y, 0]), GROUND.lawn[0], `stroke="${GROUND.lawn[1]}" stroke-width="0.5"`); continue; }
      const [f, st] = GROUND[g.kind] || GROUND.slab;
      s += poly(g.pts.map(([x, y]) => [x, y, 0]), f, `stroke="${st}" stroke-width="0.3"`);
    }
    // grass tufts on open lawn
    const blockedPolys = (map.ground || []).filter((g) => g.pts && g.kind !== "lot").map((g) => g.pts)
      .concat((map.buildings || []).map((b) => b.outline)).concat((map.items || []).map(footprint));
    const rnd = rand(7);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 125, y = rnd() * 95;
      if (!inside([x, y], map.lot) || blockedPolys.some((p) => inside([x, y], p))) continue;
      const p = at(x, y, 0);
      s += `<path d="M${p[0]} ${p[1]} q0.35 -1.1 0.7 0 q0.25 -1.4 0.7 0 q0.35 -1 0.7 0" stroke="#7FAE6A" stroke-width="0.25" fill="none" stroke-linecap="round"/>`;
    }
    // flower beds along the front of buildings
    for (const fb of map.flowerBeds || []) {
      const [x1, y1, x2, y2] = fb, n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 1.6));
      for (let i = 0; i <= n; i++) {
        const x = x1 + ((x2 - x1) * i) / n, y = y1 + ((y2 - y1) * i) / n, p = at(x, y, 0.8), b = at(x, y, 0);
        s += `<path d="M${b[0]} ${b[1]}L${p[0]} ${p[1]}" stroke="#5F9A55" stroke-width="0.25"/><circle cx="${p[0]}" cy="${p[1]}" r="0.55" fill="${["#EF8FAE", "#F7C948", "#B9A3E3", "#FFFFFF"][i % 4]}" stroke="${INK}" stroke-width="0.12"/>`;
      }
    }
    // soft building shadows
    for (const b of map.buildings || []) s += poly(b.outline.map(([x, y]) => [x + 1.6, y + 1.2, 0]), "rgba(0,0,0,0.1)", `stroke="none"`);

    // everything standing up, far to near
    const objs = [];
    for (const b of map.buildings || []) {
      const cx = b.outline.reduce((a, p) => a + p[0], 0) / b.outline.length, cy = b.outline.reduce((a, p) => a + p[1], 0) / b.outline.length;
      objs.push({ kind: "building", b, foot: b.outline, c: [cx, cy], d: cam.depth(cx, cy, 0) });
    }
    for (const w of map.walls || []) {
      for (let i = 0; i + 1 < w.pts.length; i++) {
        const [a, b] = [w.pts[i], w.pts[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.round(len / 6)); // short pieces sort better
        for (let k = 0; k < n; k++) {
          const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], q = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n];
          const c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
          objs.push({ kind: "wall", p, q, h: w.h || 5.5, c, d: cam.depth(c[0], c[1], 0), foot: null });
        }
      }
    }
    for (const it of map.items || []) if (T[it.type]) objs.push({ kind: "item", it, c: [it.x, it.y], d: cam.depth(it.x, it.y, 0), foot: footprint(it) });
    for (const o of drawOrder(objs, cam)) {
      if (o.kind === "building") s += drawBuilding(ctx, o.b);
      else if (o.kind === "wall") {
        const { p, q, h } = o, t = 0.33, dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), nx = (-dy / L) * t, ny = (dx / L) * t;
        const quad = [[p[0] - nx, p[1] - ny], [q[0] - nx, q[1] - ny], [q[0] + nx, q[1] + ny], [p[0] + nx, p[1] + ny]];
        const base = "#D3C9BC";
        for (let i = 0; i < 4; i++) {
          const a = quad[i], b = quad[(i + 1) % 4], mx = (a[0] + b[0]) / 2 - o.c[0], my = (a[1] + b[1]) / 2 - o.c[1];
          if (mx * cam.toCam[0] + my * cam.toCam[1] <= 0) continue;
          s += poly([[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], h], [a[0], a[1], h]], lit(base, [mx, my, 0]), `stroke="#A99E90" stroke-width="0.2"`);
        }
        s += poly(quad.map(([x, y]) => [x, y, h]), "#EDE7DD", `stroke="#A99E90" stroke-width="0.2"`);
      } else {
        const it = o.it, sel = opts.selected === it.id;
        s += `<g data-item="${it.id}" class="map-item${sel ? " sel" : ""}">`;
        if (sel) { const fp = footprint(it); s += poly(fp.map(([x, y]) => [x, y, 0]), "rgba(31,95,139,0.12)", `stroke="#1F5F8B" stroke-width="0.4" stroke-dasharray="1 0.8"`); }
        s += T[it.type].draw(ctx, it);
        if (opts.editing) { const fp = footprint(it); s += poly(fp.map(([x, y]) => [x, y, 0]), "transparent", `stroke="none" class="hit"`); }
        s += `</g>`;
      }
    }
    // category glows (drawn above, soft)
    for (const pin of opts.pins || []) {
      const p = at(pin.x, pin.y, pin.z || 0), col = { todo: "#D9452F", soon: "#E0A33A", ok: "#3FAE6A" }[pin.state] || "#3FAE6A";
      s += `<ellipse cx="${p[0]}" cy="${p[1]}" rx="9" ry="${r2(9 * cam.st)}" fill="${col}" opacity="${pin.state === "ok" ? 0.16 : 0.3}" style="mix-blend-mode:multiply"/>`;
    }
    // compass
    const n0 = cam.P(0, 0, 0), n1 = cam.P(0, -10, 0), ang = (Math.atan2(n1[0] - n0[0], -(n1[1] - n0[1])) * 180) / Math.PI;
    const k = 1 / zoom, cxp = vb.x + vb.w - 6 * k, cyp = vb.y + 6 * k;
    s += `<g transform="translate(${r2(cxp)} ${r2(cyp)}) scale(${r2(k)})"><g transform="rotate(${r2(ang)})"><circle r="3.6" fill="#FFFFFF" stroke="${INK}" stroke-width="0.3"/><path d="M0 -2.6 L1.3 1.6 L0 0.8 L-1.3 1.6 Z" fill="${INK}"/></g><text y="6.6" font-size="2.6" font-weight="800" text-anchor="middle" fill="${INK}" style="font-family:var(--font-body)">N</text></g>`;

    const svg = `<svg viewBox="${r2(vb.x)} ${r2(vb.y)} ${r2(vb.w)} ${r2(vb.h)}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" class="map-svg">${s}</svg>`;
    return {
      svg, vb, full, cam, zoom,
      toPct(x, y, z) { const p = cam.P(x, y, z || 0); return [((p[0] - vb.x) / vb.w) * 100, ((p[1] - vb.y) / vb.h) * 100]; },
      fromPct(px, py, z) { return cam.unproject(vb.x + (px / 100) * vb.w, vb.y + (py / 100) * vb.h, z || 0); }
    };
  }

  function heightAt(map, x, y) {
    for (const b of map.buildings || []) if (inside([x, y], b.outline)) return (b.wallH || 9) + 3;
    return 0;
  }

  /* Nearest open lawn to a spot: inside the lot, off buildings and paving, clear of other things. */
  function freeSpot(map, near, w, d) {
    const r0 = Math.max(w || 2, d || 2) / 2 + 1;
    const taken = (map.items || []).map((it) => [it.x, it.y, Math.max(it.w || (T[it.type] || {}).w || 2, it.d || (T[it.type] || {}).d || 2) / 2]);
    const hard = (map.buildings || []).map((b) => b.outline).concat((map.ground || []).filter((g) => g.pts && g.kind !== "lot").map((g) => g.pts));
    const ok = (x, y) => inside([x, y], map.lot) && [[0, 0], [r0, 0], [-r0, 0], [0, r0], [0, -r0]].every(([dx, dy]) => inside([x + dx, y + dy], map.lot) && !hard.some((p) => inside([x + dx, y + dy], p)))
      && taken.every(([tx, ty, tr]) => Math.hypot(tx - x, ty - y) > tr + r0);
    for (let rad = 0; rad < 90; rad += 2) {
      const steps = Math.max(1, Math.round((2 * Math.PI * rad) / 3));
      for (let k = 0; k < steps; k++) {
        const a = (k / steps) * 2 * Math.PI, x = near[0] + rad * Math.cos(a), y = near[1] + rad * Math.sin(a);
        if (ok(x, y)) return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
      }
    }
    return near;
  }

  root.HouseMap = { render, heightAt, freeSpot, TYPES: T, camera, inside };
})(typeof self !== "undefined" ? self : this);
