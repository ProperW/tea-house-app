/* Living icons (72x72) that change with f = share of the interval used
   (0 = just done, 1 = due, >1 = late). Plus small line icons for list rows. */
(function () {
  const c = (x) => Math.max(0, Math.min(1, x));
  const INK = "#1B1F1D";
  const svg = (inner, size) => `<svg width="${size}" height="${size}" viewBox="0 0 72 72" aria-hidden="true" focusable="false">${inner}</svg>`;
  const specks = (pts, k, color) => pts.slice(0, Math.round(c(k) * pts.length)).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r || 1.5}" fill="${color}"/>`).join("");

  const living = {
    waterFilter(f) {
      const murk = (0.1 + 0.65 * c(f)).toFixed(2), core = (0.2 + 0.7 * c(f)).toFixed(2);
      return `<path d="M2 9h20M50 9h20" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
        <rect x="20" y="4" width="32" height="9" rx="2" fill="#FFFFFF" stroke="${INK}" stroke-width="2"/>
        <path d="M23 13 H49 V60 Q49 68 41 68 H31 Q23 68 23 60 Z" fill="#DCEAF2" stroke="${INK}" stroke-width="2.2"/>
        <path d="M25 16 H47 V60 Q47 66 41 66 H31 Q25 66 25 60 Z" fill="#B59A6E" opacity="${murk}"/>
        <rect x="31" y="17" width="10" height="46" rx="3" fill="#F7F4EE" stroke="${INK}" stroke-width="1"/>
        <rect x="31" y="17" width="10" height="46" rx="3" fill="#6E5236" opacity="${core}"/>
        <path d="M31 25h10M31 33h10M31 41h10M31 49h10M31 57h10" stroke="${INK}" stroke-width="1" opacity="0.35"/>
        ${specks([[28, 30, 1.3], [44, 44, 1.3], [28, 56, 1.1], [44, 24, 1.2]], f, "#3E2C1C")}`;
    },
    softener(f) {
      const level = 1 - c(f), top = 63 - 42 * level;
      const grains = [[27, 60], [37, 58], [45, 61], [31, 52], [42, 50], [26, 44], [37, 42], [46, 36], [30, 30], [40, 26]].filter(([, y]) => y > top + 2);
      return `<rect x="18" y="6" width="36" height="60" rx="7" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>
        <path d="M18 16 H54" stroke="${INK}" stroke-width="1.6"/>
        <rect x="21" y="${top.toFixed(1)}" width="30" height="${(63 - top).toFixed(1)}" rx="4" fill="#E6E8E3"/>
        ${grains.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#FFFFFF" stroke="#B9BDB5"/>`).join("")}
        <path d="M60 21 h5 M60 42 h5 M60 63 h5" stroke="${INK}" stroke-width="1.4"/>`;
    },
    waterHeater(f) {
      const h = 4 + 16 * c(f), y = 58 - h;
      return `<path d="M28 2v6M44 2v6" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="20" y="8" width="32" height="52" rx="8" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>
        <rect x="22" y="18" width="28" height="36" fill="#DCEAF2"/>
        <path d="M22 ${y.toFixed(1)} l4 -3 l4 2 l4 -4 l4 3 l4 -2 l4 3 l4 -2 V51 Q50 58 43 58 H29 Q22 58 22 51 Z" fill="#D5D8D2" stroke="#8F958F" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M36 71 c-4 0 -6 -3 -4 -7 c1 2 2 2 3 1 c0 -3 2 -4 2 -6 c2 3 5 5 3 9 c-1 2 -2 3 -4 3z" fill="#E0A33A"/>`;
    },
    furnaceFilter(f) {
      const dirt = (0.05 + 0.6 * c(f)).toFixed(2);
      return `<rect x="10" y="10" width="52" height="52" rx="6" fill="#F7F4EE" stroke="${INK}" stroke-width="2.5"/>
        <rect x="12" y="12" width="48" height="48" rx="4" fill="#6E5236" opacity="${dirt}"/>
        <path d="M20 12v48M26 12v48M32 12v48M38 12v48M44 12v48M50 12v48" stroke="${INK}" stroke-width="1.4" opacity="0.35"/>
        ${specks([[23, 24, 1.6], [41, 44, 1.6], [50, 22, 1.4], [18, 50, 1.8], [34, 32, 1.5], [52, 52, 1.6]], (f - 0.3) / 0.7, "#3E2C1C")}`;
    },
    purifier(f) {
      const dirt = (0.05 + 0.6 * c(f)).toFixed(2);
      return `<rect x="20" y="4" width="32" height="62" rx="10" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>
        <path d="M28 10h16M28 14h16" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
        <rect x="26" y="22" width="20" height="36" rx="4" fill="#F7F4EE" stroke="${INK}" stroke-width="1.4"/>
        <rect x="27" y="23" width="18" height="34" rx="3" fill="#6E5236" opacity="${dirt}"/>
        <path d="M27 29h18M27 35h18M27 41h18M27 47h18M27 53h18" stroke="${INK}" stroke-width="1" opacity="0.35"/>
        <path d="M24 66v3M48 66v3" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`;
    },
    dryer(f) {
      const k = c(f), lintTop = 54 - 16 * k;
      return `<rect x="8" y="6" width="56" height="60" rx="6" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>
        <path d="M8 18 H64" stroke="${INK}" stroke-width="1.6"/>
        <circle cx="16" cy="12" r="2.4" fill="${INK}"/><circle cx="24" cy="12" r="2.4" fill="${INK}"/>
        <rect x="44" y="9" width="13" height="6" rx="1.5" fill="#DCEAF2" stroke="${INK}" stroke-width="1.2"/>
        <circle cx="36" cy="42" r="17" fill="#F3F4F1" stroke="${INK}" stroke-width="2.2"/>
        ${k > 0.05 ? `<path d="M24.5 ${(lintTop + 4).toFixed(1)} Q28 ${(lintTop - 2).toFixed(1)} 32 ${(lintTop + 1).toFixed(1)} Q36 ${(lintTop - 4).toFixed(1)} 40 ${lintTop.toFixed(1)} Q44 ${(lintTop - 3).toFixed(1)} 47.5 ${(lintTop + 4).toFixed(1)} L 47.5 46 A12 12 0 0 1 24.5 46 Z" fill="#B9BDB5"/>` : ""}
        <circle cx="36" cy="42" r="12" fill="none" stroke="${INK}" stroke-width="1.2" opacity="0.5"/>`;
    },
    bathFan(f) {
      const rows = [18, 26, 34, 42, 50], n = Math.round(c(f) * rows.length);
      return `<rect x="10" y="10" width="52" height="52" rx="6" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>
        <path d="M18 20h36M18 28h36M18 36h36M18 44h36M18 52h36" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
        ${rows.slice(0, n).map((y, i) => `<path d="M${20 + (i % 2) * 14} ${y} q3 -3 6 0 q3 -3 6 0 q3 -3 6 0" stroke="#9A9F99" stroke-width="2.4" fill="none" stroke-linecap="round"/>`).join("")}`;
    },
    acUnit(f) {
      const k = c(f);
      return `<rect x="6" y="14" width="60" height="46" rx="5" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>
        <circle cx="36" cy="37" r="17" fill="#F3F4F1" stroke="${INK}" stroke-width="2"/>
        <path d="M36 37 L36 22 M36 37 L49 44 M36 37 L23 44" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="36" cy="37" r="3" fill="${INK}"/>
        <path d="M10 64 v4 M62 64 v4" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
        ${k > 0.3 ? `<ellipse cx="14" cy="20" rx="5" ry="2.4" fill="#C9893A" transform="rotate(-20 14 20)"/>` : ""}
        ${k > 0.6 ? `<ellipse cx="58" cy="54" rx="5" ry="2.4" fill="#B5651D" transform="rotate(15 58 54)"/>` : ""}
        ${k > 0.85 ? `<ellipse cx="54" cy="20" rx="5" ry="2.4" fill="#8A6A45" transform="rotate(10 54 20)"/>` : ""}`;
    },
    fridge(f) {
      const k = c(f);
      return `<rect x="16" y="4" width="40" height="62" rx="5" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>
        <path d="M36 4 V40 M16 40 H56 M16 56 H56" stroke="${INK}" stroke-width="1.6"/>
        <path d="M32 18 v10 M40 18 v10 M24 47 h24" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
        <path d="M20 60 h32" stroke="${INK}" stroke-width="1.2" stroke-dasharray="2 2"/>
        ${k > 0.2 ? `<path d="M8 68 q3 -6 7 -3 q3 -4 6 0 q2 3 -1 3 h-11 q-2 0 -1 0z" fill="#B9BDB5"/>` : ""}
        ${k > 0.65 ? `<path d="M52 68 q3 -6 7 -3 q3 -4 6 0 q2 3 -1 3 h-11z" fill="#A47A52" opacity="0.8"/>` : ""}`;
    },
    gutters(f) {
      const spots = [[16, 29, -18, "#B5651D"], [30, 27, 14, "#8A6A45"], [44, 29, -8, "#C9893A"], [57, 27, 20, "#6E8B3D"], [24, 23, 30, "#A0522D"], [50, 22, -25, "#B5651D"]];
      const n = Math.round(c(f) * spots.length);
      return `<rect x="2" y="8" width="68" height="14" fill="#E6E8E3" stroke="${INK}" stroke-width="2"/>
        <path d="M6 28 H66 V42 Q66 48 60 48 H12 Q6 48 6 42 Z" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>
        ${spots.slice(0, n).map(([x, y, r, col]) => `<g transform="rotate(${r} ${x} ${y})"><path d="M${x - 7} ${y} q7 -6.5 14 0 q-7 6.5 -14 0z" fill="${col}" stroke="${INK}" stroke-width="0.8"/><path d="M${x - 6} ${y} h12" stroke="${INK}" stroke-width="0.7" opacity="0.5"/></g>`).join("")}
        <rect x="56" y="48" width="8" height="20" fill="#FFFFFF" stroke="${INK}" stroke-width="2"/>
        ${f >= 1 ? `<path d="M16 52 q2 4 0 6 q-2 -2 0 -6z M32 54 q2 4 0 6 q-2 -2 0 -6z" fill="#3B8FB0"/>` : ""}`;
    },
    window(f) {
      return `<rect x="10" y="8" width="52" height="56" rx="3" fill="#DCEAF2" stroke="${INK}" stroke-width="2.4"/>
        <path d="M36 8v56M10 36h52" stroke="${INK}" stroke-width="2.4"/>
        <path d="M16 14 l8 0 M16 18 l4 0" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>
        ${specks([[48, 24, 1.6], [22, 50, 1.4], [52, 54, 1.8], [26, 28, 1.5], [44, 46, 1.6], [18, 40, 1.3], [56, 16, 1.4], [30, 58, 1.5]], f, "rgba(139,107,74,0.65)")}
        <path d="M6 64h60" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
    },
    mosquito(f) {
      const pts = [[27, 22], [41, 20], [33, 31], [46, 33], [26, 41], [39, 44], [30, 53], [45, 52], [36, 57]];
      const n = Math.round(c(f) * pts.length);
      return `<path d="M30 6 a6 6 0 0 1 12 0" stroke="${INK}" stroke-width="2" fill="none"/>
        <rect x="22" y="6" width="28" height="8" rx="3" fill="#FFFFFF" stroke="${INK}" stroke-width="2"/>
        <rect x="20" y="14" width="32" height="46" rx="6" fill="#EEF1F6" stroke="${INK}" stroke-width="2.2"/>
        <path d="M28 14v46M36 14v46M44 14v46M20 26h32M20 38h32M20 50h32" stroke="${INK}" stroke-width="0.8" opacity="0.3"/>
        <rect x="24" y="60" width="24" height="6" rx="2" fill="#FFFFFF" stroke="${INK}" stroke-width="2"/>
        ${pts.slice(0, n).map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.6" ry="2.6" fill="${INK}"/><path d="M${x - 2} ${y - 1}l-3 -2M${x + 2} ${y - 1}l3 -2" stroke="${INK}" stroke-width="0.9"/>`).join("")}`;
    },
    smokeAlarm(f) {
      const k = c(f), led = k < 0.6 ? "#3FAE6A" : k < 1 ? "#E0A33A" : "#D9452F";
      return `<circle cx="36" cy="36" r="27" fill="#FFFFFF" stroke="${INK}" stroke-width="2.2"/>
        <circle cx="36" cy="36" r="17" fill="#F3F4F1" stroke="${INK}" stroke-width="1.4"/>
        <path d="M27 31h18M25 36h22M27 41h18" stroke="${INK}" stroke-width="1.4" stroke-linecap="round" opacity="0.45"/>
        <circle cx="49" cy="22" r="3.2" fill="${led}" stroke="${INK}" stroke-width="1"/>
        ${specks([[20, 26, 1.4], [52, 44, 1.5], [30, 52, 1.3], [44, 16, 1.3]], (f - 0.3) / 0.7, "#8F958F")}
        ${f >= 1 ? `<path d="M58 14 q4 -2 6 -6 M60 20 q5 0 8 -3" stroke="#D9452F" stroke-width="2" fill="none" stroke-linecap="round"/>` : ""}`;
    },
    battery(f) {
      const k = 1 - c(f), w = Math.max(2, 40 * k), col = k > 0.5 ? "#3FAE6A" : k > 0.2 ? "#E0A33A" : "#D9452F";
      return `<rect x="8" y="22" width="50" height="28" rx="5" fill="#FFFFFF" stroke="${INK}" stroke-width="2.4"/>
        <rect x="58" y="30" width="6" height="12" rx="2" fill="${INK}"/>
        <rect x="13" y="27" width="${w.toFixed(1)}" height="18" rx="2.5" fill="${col}"/>`;
    },
    lawn(f) {
      const h = 8 + 26 * c(f);
      const blades = [10, 16, 22, 28, 34, 40, 46, 52, 58].map((x, i) => {
        const hh = h * (0.8 + 0.25 * ((i * 7) % 3) / 2);
        return `<path d="M${x} 60 q${i % 2 ? 2 : -2} ${(-hh / 2).toFixed(1)} ${i % 2 ? -1 : 1} ${(-hh).toFixed(1)}" stroke="#4D8A3A" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      }).join("");
      return `<rect x="4" y="58" width="64" height="10" rx="3" fill="#A27B55" stroke="${INK}" stroke-width="1.6"/>${blades}
        ${f >= 1 ? `<circle cx="20" cy="${(58 - h).toFixed(1)}" r="3" fill="#F7C948" stroke="${INK}" stroke-width="0.8"/><circle cx="48" cy="${(60 - h).toFixed(1)}" r="3" fill="#FFFFFF" stroke="${INK}" stroke-width="0.8"/>` : ""}`;
    },
    bug(f) {
      const pts = [[18, 56], [28, 52], [38, 57], [48, 51], [58, 55], [22, 44], [52, 42], [36, 46]];
      const n = Math.max(0, Math.round(c(f) * pts.length));
      return `<path d="M24 8 h16 v8 h-16 z" fill="#E3E7EA" stroke="${INK}" stroke-width="1.8"/>
        <path d="M40 10 h8 l4 4" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>
        <rect x="22" y="16" width="20" height="26" rx="5" fill="#B9D7A8" stroke="${INK}" stroke-width="2"/>
        <path d="M26 26 h12" stroke="${INK}" stroke-width="1.4" opacity="0.5"/>
        <path d="M4 62 H68" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
        ${pts.slice(0, n).map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="2" fill="${INK}"/><path d="M${x - 2} ${y + 2}l-2 2M${x + 2} ${y + 2}l2 2M${x} ${y - 2}l2 -2" stroke="${INK}" stroke-width="0.9"/>`).join("")}`;
    },
    valve(f) {
      const k = c(f);
      return `<rect x="2" y="40" width="68" height="14" fill="#C9CDD1" stroke="${INK}" stroke-width="2"/>
        <rect x="26" y="34" width="20" height="26" rx="3" fill="#D9A441" stroke="${INK}" stroke-width="2"/>
        <path d="M36 34 v-10" stroke="${INK}" stroke-width="3"/>
        <circle cx="36" cy="18" r="11" fill="none" stroke="#C0392B" stroke-width="4"/>
        <path d="M25 18 h22 M36 7 v22" stroke="#C0392B" stroke-width="2.4"/>
        ${k > 0.35 ? `<circle cx="12" cy="50" r="2.6" fill="#A0522D" opacity="0.8"/>` : ""}
        ${k > 0.65 ? `<circle cx="58" cy="44" r="3" fill="#A0522D" opacity="0.8"/><circle cx="30" cy="56" r="2" fill="#A0522D" opacity="0.8"/>` : ""}
        ${k >= 1 ? `<path d="M50 60 q2 4 0 6 q-2 -2 0 -6z" fill="#3B8FB0"/>` : ""}`;
    },
    lightbulb(f) {
      const k = c(f), glow = (1 - k * 0.85).toFixed(2);
      return `<g stroke="#F2B53A" stroke-width="2.6" stroke-linecap="round" opacity="${glow}"><path d="M36 2v6M10 14l5 4M62 14l-5 4M4 34h6M62 34h6"/></g>
        <path d="M36 12 a18 18 0 0 1 10 33 v7 h-20 v-7 a18 18 0 0 1 10 -33z" fill="#FFF4C2" stroke="${INK}" stroke-width="2.2"/>
        <path d="M36 12 a18 18 0 0 1 10 33 v7 h-20 v-7 a18 18 0 0 1 10 -33z" fill="#8F958F" opacity="${(k * 0.6).toFixed(2)}"/>
        <path d="M30 40 l3 -8 l3 6 l3 -6 l3 8" stroke="${INK}" stroke-width="1.4" fill="none"/>
        <rect x="27" y="52" width="18" height="10" rx="2" fill="#C9CDD1" stroke="${INK}" stroke-width="2"/>
        <path d="M27 57 h18" stroke="${INK}" stroke-width="1"/><path d="M32 66 h8" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
    },
    paint(f) {
      const k = c(f);
      const flakes = [[18, 22, 8, 5], [44, 30, 10, 6], [28, 46, 7, 5], [52, 52, 9, 6], [16, 58, 6, 4]].slice(0, Math.round(k * 5));
      return `<rect x="6" y="8" width="60" height="58" rx="3" fill="#F2D7B6" stroke="${INK}" stroke-width="2.2"/>
        <path d="M6 22h60M6 37h60M6 52h60" stroke="#E0C29C" stroke-width="1.2"/>
        ${flakes.map(([x, y, w, h]) => `<path d="M${x} ${y} l${w} -2 l-2 ${h} l-${w - 3} 1 z" fill="#FFFFFF" stroke="#B89A76" stroke-width="1"/>`).join("")}`;
    },
    sauna(f) {
      const k = c(f);
      return `<rect x="8" y="16" width="56" height="48" rx="3" fill="#2B2E33" stroke="${INK}" stroke-width="2.2"/>
        <rect x="5" y="11" width="62" height="7" rx="2" fill="#1B1D20" stroke="${INK}" stroke-width="2"/>
        <path d="M8 26h56M8 34h56M8 42h56M8 50h56M8 58h56" stroke="#454A52" stroke-width="1"/>
        <rect x="14" y="24" width="20" height="40" fill="#141618"/>
        <rect x="16" y="26" width="16" height="36" fill="#F2C46B"/>
        <rect x="16" y="26" width="16" height="14" fill="#FFE2A3" opacity="0.7"/>
        <rect x="42" y="30" width="16" height="12" fill="#141618"/><rect x="44" y="32" width="12" height="8" fill="#E9B85E"/>
        ${specks([[19, 33, 1.6], [28, 45, 1.8], [22, 54, 1.5], [30, 30, 1.4], [18, 47, 1.6], [26, 58, 1.7]], k, "rgba(90,62,30,0.75)")}
        ${k >= 1 ? `<path d="M20 20 q2 -4 0 -7 M28 20 q2 -4 0 -7" stroke="#B9BDB5" stroke-width="1.6" fill="none" stroke-linecap="round"/>` : ""}`;
    },
    gauge(f) {
      const k = Math.min(1.1, Math.max(0, f));
      const a = Math.PI * (1 - Math.min(1, k)), x = 36 + 22 * Math.cos(a), y = 46 - 22 * Math.sin(a);
      return `<path d="M8 46 a28 28 0 0 1 56 0" fill="none" stroke="#E1E3DE" stroke-width="9" stroke-linecap="round"/>
        <path d="M8 46 a28 28 0 0 1 20 -26.8" fill="none" stroke="#3FAE6A" stroke-width="9" stroke-linecap="round"/>
        <path d="M44 19.2 a28 28 0 0 1 20 26.8" fill="none" stroke="#D9452F" stroke-width="9" stroke-linecap="round"/>
        <path d="M36 46 L${x.toFixed(1)} ${y.toFixed(1)}" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>
        <circle cx="36" cy="46" r="5" fill="${INK}"/>
        <rect x="18" y="56" width="36" height="10" rx="3" fill="#FFFFFF" stroke="${INK}" stroke-width="1.6"/>`;
    }
  };

  // Emoji icons: "emoji:🧯" — the emoji sits in a ring that fills up as the task comes due.
  function emojiIcon(ch, f) {
    const k = Math.max(0, Math.min(1, Number.isFinite(f) ? f : 1));
    const r = 31, len = 2 * Math.PI * r, col = k >= 1 ? "#D9452F" : k > 0.7 ? "#E0A33A" : "#3FAE6A";
    const safe = String(ch).replace(/[<>&"]/g, "");
    return `<circle cx="36" cy="36" r="${r}" fill="#FFFFFF" stroke="#E1E3DE" stroke-width="5"/>
      <circle cx="36" cy="36" r="${r}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(len * k).toFixed(1)} ${len.toFixed(1)}" transform="rotate(-90 36 36)"/>
      <text x="36" y="38" text-anchor="middle" dominant-baseline="middle" font-size="30">${safe}</text>`;
  }

  const line = {
    waterFilter: '<rect x="7" y="3" width="10" height="18" rx="3"/><path d="M12 9.5s2 2.3 2 3.6a2 2 0 0 1-4 0c0-1.3 2-3.6 2-3.6z"/>',
    softener: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    waterHeater: '<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5"/>',
    furnaceFilter: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16"/>',
    purifier: '<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M9.5 9h5M9.5 12h5M9.5 15h5"/>',
    dryer: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 7.5h16"/><circle cx="12" cy="14" r="4.5"/><path d="M7 5.3h.01M9.5 5.3h.01"/>',
    bathFan: '<circle cx="12" cy="12" r="9"/><path d="M12 12c0-4 2-6 4-5M12 12c3 2 4 5 1 6M12 12c-3 1-6 0-5-3"/>',
    acUnit: '<rect x="3" y="5" width="18" height="13" rx="2"/><circle cx="12" cy="11.5" r="4"/><path d="M5 18v2M19 18v2"/>',
    fridge: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 13h12M12 2v11M10 6v3M10 16h4"/>',
    gutters: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
    window: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M12 4v16M4 12h16"/>',
    mosquito: '<ellipse cx="12" cy="14" rx="3" ry="6"/><path d="M12 8V5M9 11L4 8M15 11l5-3M9 15H4M15 15h5"/>',
    smokeAlarm: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M17 6.5h.01"/>',
    battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10.5v3M6 10v4M9 10v4"/>',
    lawn: '<path d="M3 20h18M6 20c0-4 1-7 2-9M10 20c0-5 0-8 1-11M14 20c0-4 1-7 3-9M18 20c0-3 0-5 1-7"/>',
    bug: '<ellipse cx="12" cy="14" rx="5" ry="6"/><path d="M12 8V5M7 12H3M21 12h-4M7 17l-3 2M17 17l3 2M9 6l-2-2M15 6l2-2"/>',
    valve: '<path d="M2 15h20M9 12v6M15 12v6M12 12V7"/><circle cx="12" cy="5" r="3"/>',
    lightbulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V16h8v-2.5A6 6 0 0 0 12 3z"/>',
    paint: '<rect x="4" y="3" width="14" height="7" rx="1.5"/><path d="M18 6.5h2v5h-8v3M11 14.5h2v6h-2z"/>',
    gauge: '<path d="M4 16a8 8 0 0 1 16 0"/><path d="M12 16l4-5"/><circle cx="12" cy="16" r="1.4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 2A3 3 0 0 0 7 18z"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8" r="1.4"/>',
    rotL: '<path d="M4 4v5h5"/><path d="M5.5 14a7 7 0 1 0 1.6-7.3L4 9"/>',
    rotR: '<path d="M20 4v5h-5"/><path d="M18.5 14a7 7 0 1 1-1.6-7.3L20 9"/>',
    minus: '<path d="M5 12h14"/>',
    tilt: '<path d="M3 17l9 4 9-4-9-4z"/><path d="M12 13V3M9 6l3-3 3 3"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    power: '<path d="M12 3v8"/><path d="M6.3 7.3a8 8 0 1 0 11.4 0"/>',
    drop: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
    brush: '<path d="M14 4l6 6-7 7-6-6z"/><path d="M7 11l-3 3a2.5 2.5 0 0 0 3.5 3.5l3-3"/>',
    wrench: '<path d="M14.5 5.5a4 4 0 0 0 4.9 4.9L21 12l-9 9-3-3 9-9 1.6 1.6"/><path d="M3 21l6-6"/>',
    ladder: '<path d="M7 3v18M17 3v18M7 7h10M7 12h10M7 17h10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V16h8v-2.5A6 6 0 0 0 12 3z"/>',
    play: '<path d="M8 5l11 7-11 7z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
    box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
    sauna: '<rect x="4" y="5" width="16" height="15" rx="1.5"/><path d="M3 5h18M8 9h4v11H8z"/><path d="M15 9h2v3h-2z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    log: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>'
  };

  // Picker order + plain-English names.
  const LABELS = {
    waterFilter: "Water filter", softener: "Softener", waterHeater: "Water heater", valve: "Pipes & valves",
    furnaceFilter: "Furnace filter", purifier: "Air purifier", dryer: "Dryer", bathFan: "Fan vent",
    acUnit: "AC unit", fridge: "Fridge", smokeAlarm: "Smoke alarm", battery: "Battery",
    lightbulb: "Light bulb", gutters: "Gutters", window: "Window", lawn: "Lawn & garden", sauna: "Sauna",
    mosquito: "Bug trap", bug: "Pest spray", paint: "Paint & walls", gauge: "General"
  };
  const isEmoji = (key) => typeof key === "string" && key.startsWith("emoji:");

  function livingIcon(key, f, size) {
    if (isEmoji(key)) return svg(emojiIcon(key.slice(6), f), size || 64);
    const fn = living[key] || living.gauge;
    return svg(fn(Number.isFinite(f) ? f : 1), size || 64);
  }
  function lineIcon(key, size, sw) {
    const s = size || 18;
    if (isEmoji(key)) return `<span class="emoji-ico" style="font-size:${Math.round(s * 0.95)}px;line-height:1" aria-hidden="true">${String(key.slice(6)).replace(/[<>&"]/g, "")}</span>`;
    return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${line[key] || line.gauge}</svg>`;
  }

  window.Icons = { livingIcon, lineIcon, keys: Object.keys(LABELS), LABELS, isEmoji };
})();
