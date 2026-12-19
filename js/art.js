/* House illustration + year wheel. Both return SVG strings.
   Categories are "pins" placed anywhere on the picture (x/y in percent); each pin
   gets a soft glow in its status color. Drag pins in the app to move them. */
(function () {
  const GLOW = { todo: "#D9452F", soon: "#E0A33A", ok: "#3FAE6A" };
  const INK = "#2E2A26";

  function crow(x, y, flip) {
    return `<g transform="translate(${x} ${y})${flip ? " scale(-1 1)" : ""}">
      <path d="M-7 2 L-13 6.5 L-6 5.5 Z" fill="#1F2124"/>
      <ellipse cx="0" cy="0" rx="7.5" ry="5.5" fill="#1F2124"/>
      <path d="M-4 -1 q4 -3 8 0" stroke="#3A3F46" stroke-width="1.4" fill="none" stroke-linecap="round"/>
      <circle cx="6" cy="-5" r="4.3" fill="#1F2124"/>
      <path d="M9.8 -5.8 L14 -4.2 L9.8 -3.2 Z" fill="#7C838B"/>
      <circle cx="7.3" cy="-6" r="1.15" fill="#FFFFFF"/><circle cx="7.6" cy="-6" r="0.5" fill="#1F2124"/>
      <path d="M-1 5.2 v3 M2 5.2 v3" stroke="#1F2124" stroke-width="1.2" stroke-linecap="round"/></g>`;
  }

  function catBlack(x, y) {
    return `<g transform="translate(${x} ${y})">
      <ellipse cx="0" cy="1" rx="13" ry="2.5" fill="rgba(0,0,0,0.12)"/>
      <path d="M8 -2 q11 0 10 -12 q-1 -5 3 -7" stroke="#1B1D1F" stroke-width="3.6" fill="none" stroke-linecap="round"/>
      <path d="M-10 0 Q-12 -20 0 -22 Q12 -20 10 0 Z" fill="#1B1D1F"/>
      <path d="M-3.5 -19 q1.5 3 3.5 1 q2 2 3.5 -1 q0 5 -3.5 9 q-3.5 -4 -3.5 -9 z" fill="#FFFFFF"/>
      <circle cx="0" cy="-27" r="9" fill="#1B1D1F"/>
      <path d="M-8.5 -30 L-7 -40 L-1.5 -34 Z M8.5 -30 L7 -40 L1.5 -34 Z" fill="#1B1D1F"/>
      <path d="M-6.6 -32 L-6.2 -37 L-3.6 -34 Z M6.6 -32 L6.2 -37 L3.6 -34 Z" fill="#E79AB0"/>
      <ellipse cx="-3.5" cy="-28" rx="2" ry="2.5" fill="#D9E36A"/><ellipse cx="3.5" cy="-28" rx="2" ry="2.5" fill="#D9E36A"/>
      <path d="M-3.5 -29.7 v3.4 M3.5 -29.7 v3.4" stroke="#1B1D1F" stroke-width="1"/>
      <circle cx="-2.8" cy="-29" r="0.6" fill="#FFFFFF"/><circle cx="4.2" cy="-29" r="0.6" fill="#FFFFFF"/>
      <path d="M-1.2 -24.2 h2.4 l-1.2 1.4 z" fill="#E79AB0"/>
      <path d="M-4 -23 h-7 M-4 -22 l-6 2 M4 -23 h7 M4 -22 l6 2" stroke="#FFFFFF" stroke-width="0.7" opacity="0.75"/></g>`;
  }

  function catTabby(x, y) {
    return `<g transform="translate(${x} ${y}) scale(0.8)">
      <ellipse cx="0" cy="1.5" rx="15" ry="3" fill="rgba(0,0,0,0.12)"/>
      <path d="M-8 -2 q-12 0 -11 -12 q1 -5 -3 -7" stroke="#A47A52" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M-17 -12 l-3 -1 M-18 -7 l-3 0" stroke="#6E4A2C" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M-11 0 Q-14 -10 -10 -14 Q-13 -18 -8 -20 Q-5 -24 0 -23 Q5 -24 8 -20 Q13 -18 10 -14 Q14 -10 11 0 Z" fill="#A47A52"/>
      <path d="M-4 -20 q4 3 8 0 q-1 6 -4 9 q-3 -3 -4 -9 z" fill="#E6CFAE"/>
      <path d="M-8 -12 q-2 1 -1 3 M8 -12 q2 1 1 3 M-9 -6 q-2 1 -1 3 M9 -6 q2 1 1 3" stroke="#6E4A2C" stroke-width="1.4" fill="none" stroke-linecap="round"/>
      <path d="M-10 -26 l-3 1 l2 2 l-3 2 l3 1 M10 -26 l3 1 l-2 2 l3 2 l-3 1" stroke="#A47A52" stroke-width="2" fill="#A47A52" stroke-linejoin="round"/>
      <circle cx="0" cy="-27" r="9" fill="#A47A52"/>
      <path d="M-8.5 -30 L-7 -40 L-1.5 -34 Z M8.5 -30 L7 -40 L1.5 -34 Z" fill="#A47A52"/>
      <path d="M-6.6 -32 L-6.2 -37 L-3.6 -34 Z M6.6 -32 L6.2 -37 L3.6 -34 Z" fill="#E79AB0"/>
      <path d="M-3 -35 v3 M0 -36 v3.5 M3 -35 v3 M-8.5 -27 h2.5 M8.5 -27 h-2.5" stroke="#6E4A2C" stroke-width="1.3" stroke-linecap="round"/>
      <ellipse cx="-3.5" cy="-27" rx="1.8" ry="2.4" fill="#3E2C1C"/><ellipse cx="3.5" cy="-27" rx="1.8" ry="2.4" fill="#3E2C1C"/>
      <circle cx="-3" cy="-27.9" r="0.7" fill="#FFFFFF"/><circle cx="4" cy="-27.9" r="0.7" fill="#FFFFFF"/>
      <ellipse cx="-6" cy="-23.5" rx="1.8" ry="1" fill="#E79AB0" opacity="0.6"/><ellipse cx="6" cy="-23.5" rx="1.8" ry="1" fill="#E79AB0" opacity="0.6"/>
      <path d="M-2.5 -22.5 q2.5 2 5 0" fill="#E6CFAE"/>
      <path d="M-1.2 -24.2 h2.4 l-1.2 1.4 z" fill="#E79AB0"/></g>`;
  }

  function cloud(x, y, s) {
    return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M6 22 a7 7 0 0 1 1 -14 a10 10 0 0 1 19 -3 a8 8 0 0 1 14 7 a6 6 0 0 1 -1 10 Z" fill="#FFFFFF" stroke="#D3E2EC" stroke-width="1.4" stroke-linejoin="round"/></g>`;
  }

  function windowAt(x, y) {
    const flowers = [[x + 2, "#EF8FAE"], [x + 9, "#F7C948"], [x + 16, "#FFFFFF"], [x + 23, "#EF8FAE"], [x + 30, "#F7C948"]]
      .map(([fx, c]) => `<circle cx="${fx}" cy="${y + 30}" r="3" fill="${c}" stroke="${INK}" stroke-width="0.8"/>`).join("");
    return `<rect x="${x - 8}" y="${y}" width="7" height="30" rx="1.5" fill="#8FB59A" stroke="${INK}" stroke-width="1.5"/>
      <rect x="${x + 33}" y="${y}" width="7" height="30" rx="1.5" fill="#8FB59A" stroke="${INK}" stroke-width="1.5"/>
      <path d="M${x - 6} ${y + 8}h3M${x - 6} ${y + 14}h3M${x - 6} ${y + 20}h3M${x + 35} ${y + 8}h3M${x + 35} ${y + 14}h3M${x + 35} ${y + 20}h3" stroke="${INK}" stroke-width="0.9" opacity="0.5"/>
      <rect x="${x}" y="${y}" width="32" height="30" rx="3" fill="#FFFFFF" stroke="${INK}" stroke-width="1.8"/>
      <rect x="${x + 3}" y="${y + 3}" width="26" height="24" rx="1.5" fill="#CFE6F2"/>
      <path d="M${x + 16} ${y + 3}v24M${x + 3} ${y + 15}h26" stroke="#FFFFFF" stroke-width="2.4"/>
      <path d="M${x + 6} ${y + 10} l5 -4 M${x + 6} ${y + 14} l3 -2.4" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity="0.9"/>
      <path d="M${x + 1} ${y + 28} q-1 -4 3 -3 M${x + 31} ${y + 28} q1 -4 -3 -3" stroke="#5F9A55" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      ${flowers}
      <rect x="${x - 2}" y="${y + 31}" width="36" height="7" rx="2" fill="#B07A52" stroke="${INK}" stroke-width="1.5"/>`;
  }

  function tuft(x, y) {
    return `<path d="M${x} ${y} q1.5 -5 3 0 q1 -6.5 3 0 q1.5 -4.5 3 0" stroke="#6E9E5A" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  /* opts: { pins: [{x, y, state: 'todo'|'soon'|'ok'}], cats: bool, crows: bool } */
  function glows(pins) {
    return (pins || []).map((p) => `<ellipse cx="${(p.x * 3.5).toFixed(1)}" cy="${(p.y * 3).toFixed(1)}" rx="46" ry="34" fill="url(#hs-glow-${p.state})"/>`).join("");
  }
  function houseSVG(opts) {
    opts = opts || {};
    return `<svg viewBox="0 0 350 300" aria-hidden="true" focusable="false">
      <defs>
        ${Object.entries(GLOW).map(([k, c]) => `<radialGradient id="hs-glow-${k}"><stop offset="0" stop-color="${c}" stop-opacity="${k === "ok" ? 0.22 : 0.4}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("")}
        <linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sky-top)"/><stop offset="1" style="stop-color:var(--sky)"/></linearGradient>
        <pattern id="hs-shingle" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 6 a6 6 0 0 0 12 0 M-6 12 a6 6 0 0 0 12 0 M6 12 a6 6 0 0 0 12 0" fill="none" stroke="#B4553C" stroke-width="1.3" opacity="0.75"/></pattern>
        <pattern id="hs-siding" width="8" height="9" patternUnits="userSpaceOnUse"><path d="M0 8.5 H8" stroke="#E5D2BC" stroke-width="1"/></pattern>
      </defs>
      <rect x="0" y="0" width="350" height="240" fill="url(#hs-sky)"/>
      <g stroke="#F2B53A" stroke-width="2.6" stroke-linecap="round"><path d="M318 14v-6M318 70v6M290 42h-6M346 42h6M298 22l-4-4M338 62l4 4M298 62l-4 4M338 22l4-4"/></g>
      <circle cx="318" cy="42" r="14" fill="#F7C948" stroke="#E9A93A" stroke-width="1.5"/>
      ${cloud(108, 18, 1)}${cloud(250, 80, 0.75)}
      <ellipse cx="70" cy="240" rx="140" ry="24" style="fill:var(--hill)"/>
      <ellipse cx="300" cy="242" rx="110" ry="18" style="fill:var(--hill)"/>
      <rect x="0" y="236" width="350" height="64" style="fill:var(--grass)"/>
      ${tuft(204, 262)}${tuft(236, 290)}${tuft(268, 258)}${tuft(318, 284)}${tuft(112, 248)}${tuft(330, 252)}

      <!-- Outside: cedar, garden bed, downspout -->
      <ellipse cx="36" cy="240" rx="26" ry="4" fill="rgba(0,0,0,0.12)"/>
      <rect x="32" y="196" width="8" height="44" rx="2" fill="#7A5A3C" stroke="${INK}" stroke-width="1.4"/>
      <g stroke="#2E4D3B" stroke-width="1.4" stroke-linejoin="round">
        <path d="M36 150 L71 204 Q53.5 198 36 204 Q18.5 198 1 204 Z" fill="#3F6B50"/>
        <path d="M36 122 L66 174 Q51 168 36 174 Q21 168 6 174 Z" fill="#4E8062"/>
        <path d="M36 96 L60 144 Q48 138 36 144 Q24 138 12 144 Z" fill="#3F6B50"/>
        <path d="M36 74 L54 116 Q45 110 36 116 Q27 110 18 116 Z" fill="#4E8062"/>
        <path d="M36 54 L47 90 Q41.5 84 36 90 Q30.5 84 25 90 Z" fill="#3F6B50"/>
      </g>
      <path d="M30 66 l-3 10 M26 92 l-5 14 M22 122 l-6 16 M18 152 l-8 18 M14 180 l-8 16" stroke="#7FB08F" stroke-width="2" stroke-linecap="round" opacity="0.55"/>
      ${opts.crows === false ? "" : crow(37, 48, false) + crow(55, 134, true)}

      <rect x="6" y="250" width="76" height="16" rx="3" fill="#A27B55" stroke="${INK}" stroke-width="1.5"/>
      <rect x="8" y="251.5" width="72" height="4" rx="1.5" fill="#6B4A32"/>
      <path d="M44 252 v14" stroke="${INK}" stroke-width="1" opacity="0.4"/>
      <g fill="#8CC07A" stroke="#4D8A3A" stroke-width="1"><circle cx="16" cy="248" r="5"/><circle cx="27" cy="247" r="5.5"/></g>
      <path d="M38 252 v-12 M38 246 l-4 -2 M38 242 l4 -2" stroke="#4D8A3A" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <circle cx="35" cy="246.5" r="2.4" fill="#E2574C"/><circle cx="41" cy="243.5" r="2.4" fill="#E2574C"/>
      <path d="M54 252 l-2 -8 M58 252 v-9 M62 252 l2 -8 M68 252 l-2 -8 M72 252 v-9 M76 252 l2 -8" stroke="#5F9A55" stroke-width="1.8" stroke-linecap="round"/>

      <!-- house -->
      <ellipse cx="177" cy="238" rx="94" ry="5" fill="rgba(0,0,0,0.12)"/>
      <rect x="212" y="76" width="16" height="40" fill="#C9694F" stroke="${INK}" stroke-width="2"/>
      <path d="M212 86h16M212 96h16M212 106h16M220 76v10M216 86v10M224 86v10M220 96v10" stroke="#A9553E" stroke-width="1"/>
      <rect x="209" y="72" width="22" height="7" rx="2" fill="#8C4A36" stroke="${INK}" stroke-width="2"/>
      <g fill="#FFFFFF" stroke="#D3E2EC" stroke-width="1.2"><circle cx="224" cy="62" r="5"/><circle cx="233" cy="52" r="6"/><circle cx="244" cy="41" r="7.5"/></g>

      <polygon points="84,145 177,60 270,145" fill="#D9785B"/>
      <polygon points="84,145 177,60 270,145" fill="url(#hs-shingle)" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="104,142 177,80 250,142" fill="#F6E9DA" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="177" cy="104" r="9.5" fill="#FFFFFF" stroke="${INK}" stroke-width="1.6"/>
      <path d="M170 101h14M169 105h16M170 109h14" stroke="${INK}" stroke-width="1" opacity="0.55"/>

      <rect x="102" y="142" width="150" height="94" fill="#F8EBDD" stroke="${INK}" stroke-width="2"/>
      <rect x="103" y="143" width="148" height="85" fill="url(#hs-siding)"/>
      <rect x="102" y="228" width="150" height="8" fill="#D9CDBD" stroke="${INK}" stroke-width="1.5"/>
      ${windowAt(116, 160)}${windowAt(206, 160)}
      <path d="M160 236 V194 a17 17 0 0 1 34 0 V236 Z" fill="#5B8E91" stroke="${INK}" stroke-width="2"/>
      <rect x="165" y="212" width="24" height="18" rx="2" fill="none" stroke="#3F6E70" stroke-width="1.2"/>
      <circle cx="177" cy="197" r="5.5" fill="#CFE6F2" stroke="${INK}" stroke-width="1.3"/>
      <circle cx="188" cy="215" r="2" fill="#F7C948" stroke="${INK}" stroke-width="1"/>
      <rect x="154" y="234" width="46" height="6" rx="2" fill="#D9D2C7" stroke="${INK}" stroke-width="1.5"/>

      <rect x="80" y="141" width="18" height="7" rx="3" fill="#E3E7EA" stroke="${INK}" stroke-width="1.5"/>
      <rect x="256" y="141" width="14" height="7" rx="3" fill="#E3E7EA" stroke="${INK}" stroke-width="1.5"/>
      <rect x="86" y="148" width="6" height="82" fill="#E3E7EA" stroke="${INK}" stroke-width="1.4"/>
      <path d="M86 228 h6 v5 q0 3 -3 3 h-13 v-6 h10 z" fill="#E3E7EA" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
      <rect x="66" y="237" width="14" height="4" rx="1" fill="#CFC8BC" stroke="${INK}" stroke-width="1"/>

      <g>${[108, 120, 132, 144, 212, 224, 236, 246].map((fx, i) => `<path d="M${fx} 242 v-6" stroke="#5F9A55" stroke-width="1.5"/><circle cx="${fx}" cy="235" r="2.8" fill="${["#EF8FAE", "#F7C948", "#B9A3E3", "#EF8FAE"][i % 4]}" stroke="${INK}" stroke-width="0.8"/>`).join("")}</g>
      <g fill="#E8DCC8" stroke="#D2C3AB" stroke-width="1"><ellipse cx="177" cy="249" rx="11" ry="4"/><ellipse cx="170" cy="263" rx="11" ry="4"/><ellipse cx="180" cy="278" rx="11" ry="4"/><ellipse cx="172" cy="293" rx="11" ry="4"/></g>

      <!-- Water: water heater + softener outside on the right -->
      <ellipse cx="306" cy="240" rx="40" ry="3" fill="rgba(0,0,0,0.12)"/>
      <rect x="266" y="232" width="78" height="8" rx="3" fill="#D6D0C6" stroke="${INK}" stroke-width="1.2"/>
      <rect x="283" y="161" width="6" height="10" fill="#B9BDB5" stroke="${INK}" stroke-width="1.3"/>
      <rect x="280" y="158" width="12" height="4" rx="1" fill="#9AA3AA" stroke="${INK}" stroke-width="1.2"/>
      <rect x="273" y="170" width="26" height="63" rx="9" fill="#EDF1F4" stroke="${INK}" stroke-width="2"/>
      <path d="M273 186h26M273 218h26" stroke="${INK}" stroke-width="1" opacity="0.35"/>
      <rect x="281" y="221" width="10" height="7" rx="2" fill="${INK}"/>
      <path d="M286 227 c-2 0 -3 -1.5 -2 -3.5 c0.8 0.8 1 0.8 1.4 0 c0 -1.3 0.8 -2 0.8 -2.6 c1 1.4 2.4 2.4 1.6 4.4 c-0.4 1 -1 1.7 -1.8 1.7z" fill="#F2A33A"/>
      <rect x="304" y="186" width="13" height="47" rx="6" fill="#5E7FA3" stroke="${INK}" stroke-width="2"/>
      <rect x="302" y="179" width="17" height="9" rx="3" fill="#3E4A57" stroke="${INK}" stroke-width="1.5"/>
      <circle cx="310.5" cy="183.5" r="1.3" fill="#7FE0A0"/>
      <rect x="320" y="201" width="22" height="32" rx="4" fill="#ECE6DA" stroke="${INK}" stroke-width="2"/>
      <rect x="318" y="196" width="26" height="6" rx="2" fill="#D9D1C2" stroke="${INK}" stroke-width="1.5"/>

      ${opts.cats === false ? "" : catBlack(118, 290) + catTabby(144, 291)}
      ${glows(opts.pins)}
    </svg>`;
  }

  /* ---------- Year wheel ---------- */
  const CX = 170, CY = 170, R_OUT = 150, R_IN = 112;
  const pt = (r, deg) => [CX + r * Math.cos(deg * Math.PI / 180), CY + r * Math.sin(deg * Math.PI / 180)];
  const f1 = (n) => n.toFixed(1);
  function segPath(m) {
    const a0 = -90 + m * 30 + 1.2, a1 = -90 + (m + 1) * 30 - 1.2;
    const p0 = pt(R_OUT, a0), p1 = pt(R_OUT, a1), p2 = pt(R_IN, a1), p3 = pt(R_IN, a0);
    return `M${f1(p0[0])} ${f1(p0[1])} A${R_OUT} ${R_OUT} 0 0 1 ${f1(p1[0])} ${f1(p1[1])} L${f1(p2[0])} ${f1(p2[1])} A${R_IN} ${R_IN} 0 0 0 ${f1(p3[0])} ${f1(p3[1])} Z`;
  }
  function marker(x, y, r, shape, color) {
    const st = `style="fill:${color};stroke:var(--surface)" stroke-width="2" stroke-linejoin="round"`;
    if (shape === "diamond") { const k = r * 1.25; return `<path d="M${f1(x)} ${f1(y - k)} L${f1(x + k)} ${f1(y)} L${f1(x)} ${f1(y + k)} L${f1(x - k)} ${f1(y)} Z" ${st}/>`; }
    if (shape === "triangle") { const k = r * 1.3; return `<path d="M${f1(x)} ${f1(y - k)} L${f1(x + k * 0.95)} ${f1(y + k * 0.7)} L${f1(x - k * 0.95)} ${f1(y + k * 0.7)} Z" ${st}/>`; }
    if (shape === "square") { const k = r * 0.95; return `<rect x="${f1(x - k)}" y="${f1(y - k)}" width="${f1(2 * k)}" height="${f1(2 * k)}" rx="1.5" ${st}/>`; }
    if (shape === "star" || shape === "hexagon") return `<path d="${shapePath(shape, x, y, r * (shape === "star" ? 1.45 : 1.15))}" ${st}/>`;
    return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" ${st}/>`;
  }
  function shapePath(shape, x, y, R) {
    const pts = [];
    if (shape === "star") for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.48 : R; pts.push([x + rr * Math.cos(a), y + rr * Math.sin(a)]); }
    else for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; pts.push([x + R * Math.cos(a), y + R * Math.sin(a)]); }
    return "M" + pts.map(([a, b]) => `${f1(a)} ${f1(b)}`).join(" L") + " Z";
  }
  // Small standalone shape (legends, pickers, pills).
  function shapeIcon(shape, color, size) {
    const s = size || 12, h = 6;
    let p;
    if (shape === "diamond") p = '<path d="M6 0.5 L11.5 6 L6 11.5 L0.5 6 Z"/>';
    else if (shape === "triangle") p = '<path d="M6 0.8 L11.5 10.8 L0.5 10.8 Z"/>';
    else if (shape === "square") p = '<rect x="1" y="1" width="10" height="10" rx="1.5"/>';
    else if (shape === "star" || shape === "hexagon") p = `<path d="${shapePath(shape, h, h, shape === "star" ? 6 : 5.7)}"/>`;
    else p = '<circle cx="6" cy="6" r="5.5"/>';
    return `<svg width="${s}" height="${s}" viewBox="0 0 12 12" aria-hidden="true" focusable="false" style="fill:${color};flex-shrink:0">${p}</svg>`;
  }
  const MONTH_LETTERS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  const MONTH_ABBR = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const MONTH_NAME = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  /* byMonth: array[12] (calendar month) of [{color, shape, late}]; current: calendar month;
     selected: calendar month or null; center: {title, line1, line2} */
  function wheelSVG(byMonth, current, selected, center) {
    let groups = "", rings = "";
    for (let m = 0; m < 12; m++) {
      const active = selected == null ? m === current : m === selected;
      const fill = active ? "var(--fg)" : m === current ? "var(--gray-bar)" : "var(--line-2)";
      const [lx, ly] = pt(162, -90 + m * 30 + 15);
      const items = byMonth[m] || [];
      const n = items.length, mid = -90 + m * 30 + 15;
      let placed = [];
      if (n && n <= 3) placed = (n === 1 ? [0] : n === 2 ? [-6, 6] : [-9, 0, 9]).map((o) => pt(131, mid + o));
      else if (n) {
        const top = Math.ceil(n / 2), bottom = n - top;
        const spread = (k) => k === 1 ? [0] : Array.from({ length: k }, (_, i) => -10 + (20 * i) / (k - 1));
        placed = spread(top).map((o) => pt(141, mid + o)).concat(spread(bottom).map((o) => pt(122, mid + o * 0.7)));
      }
      const r = n > 6 ? 4.5 : 6;
      const marks = items.map((it, i) => {
        const [x, y] = placed[i];
        if (it.late) rings += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r + 3.5}" fill="none" stroke="#FF6B5B" stroke-width="2.2" pointer-events="none"/>`;
        return marker(x, y, r, it.shape, it.color);
      }).join("");
      groups += `<g class="wm" data-act="month" data-m="${m}" role="button" tabindex="0" aria-pressed="${selected === m}" aria-label="${MONTH_NAME[m]}: ${n} task${n === 1 ? "" : "s"}">
        <path class="wm-seg" d="${segPath(m)}" style="fill:${fill}"/>
        <text x="${f1(lx)}" y="${f1(ly)}" style="fill:${active ? "var(--fg)" : "var(--muted)"}" font-weight="${active ? 800 : 600}">${MONTH_LETTERS[m]}</text>
        ${marks}</g>`;
    }
    return `<svg viewBox="0 0 340 340" role="group" aria-label="Year wheel. Tap a month to list its tasks.">
      <g font-family="var(--font-body)" font-size="12" text-anchor="middle" dominant-baseline="middle">${groups}</g>
      ${rings}
      <circle cx="170" cy="170" r="98" style="fill:var(--surface);stroke:var(--line)" stroke-width="1.5" stroke-dasharray="4 5" pointer-events="none"/>
      <text x="170" y="152" text-anchor="middle" font-size="40" font-weight="800" style="fill:var(--fg);font-family:var(--font-display)" pointer-events="none">${center.title}</text>
      <text x="170" y="182" text-anchor="middle" font-size="14" font-weight="700" style="fill:var(--fg);font-family:var(--font-body)" pointer-events="none">${center.line1}</text>
      ${center.line2 ? `<text x="170" y="203" text-anchor="middle" font-size="12" style="fill:var(--muted);font-family:var(--font-body)" pointer-events="none">${center.line2}</text>` : ""}
    </svg>`;
  }

  window.HouseArt = { houseSVG, wheelSVG, shapeIcon, crow, catBlack, catTabby, MONTH_ABBR, MONTH_NAME };
})();
