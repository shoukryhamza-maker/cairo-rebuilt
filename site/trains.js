// Living Cairo Metro & National Railways: ENR Ramses/Giza trains, Metro Lines 1/2/3,
// concrete Line 3 viaduct (w/ BS collision), station canopies, catenary portals, and night lights.
// Self-contained ES module: zero extra dependencies beyond three.js.

// ---- Track sampling (exported for headless Node tests)
export function sampleTrack(pts, cum, s) {
  const n = pts.length;
  const maxS = cum[n - 1];
  const sc = s < 0 ? 0 : s > maxS ? maxS : s;
  let lo = 1, hi = n - 1;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (cum[m] < sc) lo = m + 1; else hi = m;
  }
  const a = pts[lo - 1], b = pts[lo];
  const seg = cum[lo] - cum[lo - 1] || 1;
  const t = (sc - cum[lo - 1]) / seg;
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const dl = Math.hypot(dx, dy) || 1;
  return {
    x: a[0] + dx * t,
    y: a[1] + dy * t,
    z: a[2] + dz * t,
    tx: dx / dl,
    ty: dy / dl,
    pitch: Math.atan2(dz, dl),
  };
}

// Timetable step for a single train along one track (exported for headless Node tests)
export function stepTrain(tr, dt, trackLen, stops) {
  const acc = 1.05, dec = 1.15, vmax = tr.vmax;
  if (tr.dwell > 0) {
    tr.dwell = Math.max(0, tr.dwell - dt);
    tr.v = 0;
    return;
  }
  let dStop = 1e9, stopIdx = -1;
  for (let i = 0; i < stops.length; i++) {
    const d = stops[i] - tr.s;
    if (d > 0.2 && d < dStop) { dStop = d; stopIdx = i; }
  }
  let targetV = vmax;
  if (stopIdx >= 0 && tr.lastStop !== stopIdx) {
    const vBrake = Math.sqrt(Math.max(0, 2 * dec * dStop));
    if (vBrake < targetV) targetV = vBrake;
    if (dStop < Math.max(0.8, tr.v * dt + 0.35)) {
      tr.s = stops[stopIdx];
      tr.v = 0;
      tr.dwell = tr.dwellTime;
      tr.lastStop = stopIdx;
      return;
    }
  }
  if (tr.v < targetV) tr.v = Math.min(targetV, tr.v + acc * dt);
  else tr.v = Math.max(targetV, tr.v - dec * dt);
  tr.s += tr.v * dt;
  const wrapPad = tr.tailLen + 25;
  if (tr.s > trackLen + wrapPad) {
    tr.s = -20;
    tr.lastStop = -1;
    tr.v = Math.max(2, vmax * 0.6);
  }
}

// ---- Building collision filter: drops ONLY exact colliding generic station shells & infill boxes in railData.clear
const PROTECTED_RE = /mosque|masjid|church|museum|palace|cathedral|synagogue|monastery|citadel|hospital|school|faculty|college|hotel|ministry|ramses station|giza railway|pyramid|sphinx|tower/i;
const STATION_SHELL_SET = new Set([
  'cairo university', 'faisal', 'giza', 'sakiat mekki', 'bulaq el-dakroor metro station',
  'sayeda zeinab metro station building', 'al-mounib', 'mar girgis', 'al-malek al-saleh',
  'al-zahraa', 'dar al-salam', 'hadayeq el-maadi', 'omm el misryeen',
]);

function matchesClearBox(b, clear) {
  if (!b || !clear || !clear.length) return false;
  const nm = (b[2] || '').trim().toLowerCase();
  if (nm && !STATION_SHELL_SET.has(nm) && PROTECTED_RE.test(nm)) return false;
  const r = b[4] && b[4][0];
  if (!r || r.length < 6) return false;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < r.length; i += 2) {
    if (r[i] < x0) x0 = r[i]; if (r[i] > x1) x1 = r[i];
    if (r[i + 1] < y0) y0 = r[i + 1]; if (r[i + 1] > y1) y1 = r[i + 1];
  }
  for (let i = 0; i < clear.length; i++) {
    const c = clear[i];
    if (Math.abs(x0 - c[0]) <= 15 && Math.abs(y0 - c[1]) <= 15 && Math.abs(x1 - c[2]) <= 15 && Math.abs(y1 - c[3]) <= 15) {
      return true;
    }
  }
  return false;
}

export function prepRail(BL, railData) {
  if (!BL || !railData?.clear?.length) return 0;
  let removed = 0;
  for (let i = BL.length - 1; i >= 0; i--) {
    if (matchesClearBox(BL[i], railData.clear)) { BL.splice(i, 1); removed++; }
  }
  return removed;
}

export function filterRail(list, railData) {
  if (!list || !railData?.clear?.length) return 0;
  let removed = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    if (matchesClearBox(list[i], railData.clear)) { list.splice(i, 1); removed++; }
  }
  return removed;
}

// ---- Lean procedural geometry builder (position, normal, aC Uint8 RGBA, aM Uint8 matID)
// Local car coordinates: X = width (right), Y = height (up from railhead at Y=0.14m), Z = length (+Z forward)
function MeshBuilder() {
  const p = [], n = [], c = [], m = [], ix = [];
  const pushV = (x, y, z, nx, ny, nz, col, mat, ao = 240) => {
    p.push(x, y, z);
    n.push(nx, ny, nz);
    c.push(col[0], col[1], col[2], ao);
    m.push(mat);
    return (p.length / 3) - 1;
  };
  const quad = (a, b, d, e, col, mat, ao0 = 240, ao1 = ao0) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const k = p.length / 3;
    pushV(a[0], a[1], a[2], nx, ny, nz, col, mat, ao0);
    pushV(b[0], b[1], b[2], nx, ny, nz, col, mat, ao0);
    pushV(d[0], d[1], d[2], nx, ny, nz, col, mat, ao1);
    pushV(e[0], e[1], e[2], nx, ny, nz, col, mat, ao1);
    ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const box = (cx, cy, cz, sx, sy, sz, col, mat, aoBot = 200, aoTop = 248) => {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy, z0 = cz - hz, z1 = cz + hz;
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, mat, aoBot, aoTop); // +Z
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, mat, aoBot, aoTop); // -Z
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, mat, aoBot, aoTop); // +X
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, mat, aoBot, aoTop); // -X
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, mat, aoTop, aoTop); // +Y
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, mat, aoBot, aoBot); // -Y
  };
  const prismZ = (z0, z1, y0, y1, w0b, w0t, w1b, w1t, col, mat, ao = 235) => {
    const a = [-w0b, y0, z0], b = [w0b, y0, z0], d = [w0t, y1, z0], e = [-w0t, y1, z0];
    const f = [-w1b, y0, z1], g = [w1b, y0, z1], h = [w1t, y1, z1], k = [-w1t, y1, z1];
    quad(f, g, h, k, col, mat, ao);
    quad(b, a, e, d, col, mat, ao);
    quad(g, b, d, h, col, mat, ao);
    quad(a, f, k, e, col, mat, ao);
    quad(k, h, d, e, col, mat, ao);
    quad(a, b, g, f, col, mat, 185);
  };
  // Wheel cylinder aligned along X axis (rolling cleanly on rails at Y = cy - r)
  const wheelSet = (y, z, r, wTrack, col) => {
    for (const sx of [-1, 1]) {
      box(sx * (wTrack * 0.5), y, z, 0.16, r * 1.9, r * 1.9, col, 2, 120, 185);
      box(sx * (wTrack * 0.5 + 0.09), y, z, 0.06, r * 0.9, r * 0.9, COL.steel, 5, 160, 220);
    }
    box(0, y, z, wTrack - 0.1, 0.18, 0.18, COL.dark, 2, 120, 160);
  };
  const toGeo = T => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n), 3));
    g.setAttribute('aC', new T.BufferAttribute(new Uint8Array(c), 4, true));
    g.setAttribute('aM', new T.BufferAttribute(new Uint8Array(m), 1));
    g.setIndex(new T.BufferAttribute(p.length / 3 > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 1));
    g.computeBoundingSphere();
    return g;
  };
  return { quad, box, prismZ, wheelSet, toGeo };
}

// Materials: 0 paint, 1 window (night glow), 2 metal/bogie, 3 headlight, 4 concrete/ballast, 5 steel/rail, 6 taillight, 7 station/LED glow, 8 tactile yellow
const COL = {
  enrRed: [182, 32, 36],
  enrCream: [232, 226, 214],
  enrGold: [224, 174, 48],
  enrTeal: [20, 108, 126],
  m1Steel: [192, 198, 206],
  m1Orange: [216, 76, 34],
  m1Blue: [24, 68, 146],
  m2White: [232, 235, 240],
  m2Blue: [20, 62, 142],
  m2Red: [194, 42, 48],
  m3White: [240, 242, 240],
  m3Green: [14, 134, 92],
  m3Gold: [208, 180, 88],
  dark: [36, 40, 48],
  rubber: [28, 30, 34],
  roof: [128, 134, 142],
  glass: [22, 34, 50],
  door: [158, 164, 172],
  head: [255, 244, 212],
  amber: [255, 186, 56],
  tail: [235, 36, 30],
  conc: [172, 166, 152],
  concDk: [130, 125, 114],
  ballast: [112, 106, 98],
  rail: [132, 130, 126],
  steel: [108, 116, 126],
  stGlow: [255, 228, 174],
  tactile: [218, 182, 38],
};

// Railhead height offset (wheels rest squarely on top of 0.14m rails!)
const RH = 0.14;

function addBogies(mb, zOff, axles = 2, w = 1.98, thirdRail = false) {
  const r = 0.40;
  for (const s of [1, -1]) {
    const z = zOff * s;
    const bogLen = axles === 3 ? 3.8 : 2.55;
    mb.box(0, RH + r + 0.18, z, w, 0.34, bogLen, COL.dark, 2, 130, 185);
    const offs = axles === 3 ? [-1.35, 0, 1.35] : [-0.85, 0.85];
    for (const ax of offs) mb.wheelSet(RH + r, z + ax, r, 1.44, COL.dark);
    if (thirdRail) {
      mb.box(1.16, RH + 0.24, z, 0.22, 0.10, 0.7, COL.m2Red, 2);
      mb.box(-1.16, RH + 0.24, z, 0.22, 0.10, 0.7, COL.m2Red, 2);
    }
  }
}

function addSideWindows(mb, hw, y, h, zList, wLen) {
  for (const z of zList) {
    mb.box(hw + 0.015, y, z, 0.04, h, wLen, COL.glass, 1, 215, 245);
    mb.box(-hw - 0.015, y, z, 0.04, h, wLen, COL.glass, 1, 215, 245);
  }
}

function addSideDoors(mb, hw, yBot, h, zList, wLen, col) {
  for (const z of zList) {
    mb.box(hw + 0.012, yBot + h * 0.5, z, 0.045, h, wLen, col, 2, 180, 225);
    mb.box(-hw - 0.012, yBot + h * 0.5, z, 0.045, h, wLen, col, 2, 180, 225);
    // Center seam
    mb.box(hw + 0.024, yBot + h * 0.5, z, 0.025, h, 0.06, COL.dark, 2);
    mb.box(-hw - 0.024, yBot + h * 0.5, z, 0.025, h, 0.06, COL.dark, 2);
    // Door upper window
    mb.box(hw + 0.028, yBot + h * 0.68, z, 0.025, h * 0.36, wLen * 0.68, COL.glass, 1);
    mb.box(-hw - 0.028, yBot + h * 0.68, z, 0.025, h * 0.36, wLen * 0.68, COL.glass, 1);
  }
}

function addGangway(mb, zEnd, h = 2.05) {
  mb.box(0, RH + 1.05 + h * 0.5, zEnd, 1.48, h, 0.55, COL.rubber, 2, 120, 170);
}

function addPantograph(mb, yRoof, z = 0) {
  // Base insulator frame
  mb.box(0, yRoof + 0.08, z, 1.15, 0.14, 1.35, COL.dark, 2);
  // Lower arm rising backward
  mb.box(0, yRoof + 0.48, z - 0.32, 0.18, 0.08, 1.05, COL.steel, 5);
  // Upper arm + contact shoe reaching up toward ~5.5m overhead wire
  mb.box(0, yRoof + 0.96, z + 0.05, 0.16, 0.07, 1.25, COL.steel, 5);
  mb.box(0, yRoof + 1.18, z + 0.05, 1.55, 0.07, 0.22, COL.steel, 5);
  // Vertical elbow struts
  mb.box(0.45, yRoof + 0.58, z - 0.05, 0.07, 0.96, 0.07, COL.steel, 5);
  mb.box(-0.45, yRoof + 0.58, z - 0.05, 0.07, 0.96, 0.07, COL.steel, 5);
}

// Build 8 authentic instanced archetypes:
// ENR: enrLoco (Co-Co), enrCoach
// Metro: m1Cab/m1Car (stainless + orange/blue + pantograph), m2Cab/m2Car (white + blue/red + 3rd rail), m3Cab/m3Car (Hyundai Rotem streamliner emerald/gold)
export function buildTrainGeometries(T) {
  // 1. ENR Co-Co Diesel Locomotive (19.6 m)
  const loco = MeshBuilder();
  const L = 19.6, W = 2.98, hw = W * 0.5;
  addBogies(loco, 6.2, 3);
  // Underframe & center fuel tank
  loco.box(0, RH + 1.05, 0, W - 0.12, 0.34, L - 0.5, COL.dark, 2, 150, 195);
  loco.box(0, RH + 0.62, 0, 2.25, 0.62, 5.4, COL.dark, 2, 120, 170);
  // Main carbody in ENR cream/crimson/gold
  loco.box(0, RH + 2.40, 0, W, 2.38, L - 2.6, COL.enrCream, 0, 208, 248);
  loco.box(0, RH + 1.62, 0, W + 0.04, 0.94, L - 2.4, COL.enrRed, 0, 202, 240);
  loco.box(0, RH + 2.15, 0, W + 0.06, 0.18, L - 2.3, COL.enrGold, 0, 232, 246);
  // Sloped cab noses + anti-glare brow
  loco.prismZ(L * 0.5 - 1.35, L * 0.5, RH + 1.22, RH + 3.44, hw, hw * 0.92, hw * 0.86, hw * 0.74, COL.enrRed, 0);
  loco.prismZ(-L * 0.5, -L * 0.5 + 1.35, RH + 1.22, RH + 3.44, hw * 0.86, hw * 0.74, hw, hw * 0.92, COL.enrRed, 0);
  // Buffer beams + cowcatcher plows
  for (const s of [1, -1]) {
    loco.box(0, RH + 0.92, s * (L * 0.5 + 0.06), W - 0.08, 0.36, 0.24, COL.dark, 2);
    loco.prismZ(s > 0 ? L * 0.5 - 0.1 : -L * 0.5 - 0.3, s > 0 ? L * 0.5 + 0.3 : -L * 0.5 + 0.1, RH + 0.22, RH + 0.78, hw * 0.72, hw * 0.90, hw * 0.55, hw * 0.82, COL.dark, 2);
    loco.box(0, RH + 2.94, s * (L * 0.5 - 0.36), 2.18, 0.70, 0.18, COL.glass, 1);
    loco.box(0, RH + 2.94, s * (L * 0.5 - 0.34), 0.10, 0.72, 0.20, COL.dark, 2); // split mullion
  }
  // Roof cooling grilles & exhaust stack
  loco.prismZ(-L * 0.5 + 1.3, L * 0.5 - 1.3, RH + 3.59, RH + 3.98, hw, hw * 0.76, hw, hw * 0.76, COL.roof, 2);
  for (const z of [-4.2, -0.4, 3.6]) loco.box(0, RH + 4.04, z, 1.65, 0.26, 2.5, COL.dark, 2);
  loco.box(0, RH + 4.22, -1.6, 0.65, 0.24, 0.9, COL.dark, 2);
  // Side cab windows & louver vents
  addSideWindows(loco, hw, RH + 2.94, 0.72, [-6.6, -4.6, 4.6, 6.6], 1.25);
  loco.box(hw + 0.015, RH + 2.75, 0, 0.04, 0.85, 5.2, COL.dark, 2);
  loco.box(-hw - 0.015, RH + 2.75, 0, 0.04, 0.85, 5.2, COL.dark, 2);
  // LED headlights + upper marker + rear tail markers
  for (const sx of [-0.74, 0.74]) {
    loco.box(sx, RH + 1.68, L * 0.5 + 0.06, 0.36, 0.24, 0.08, COL.head, 3);
    loco.box(sx, RH + 1.68, -L * 0.5 - 0.06, 0.30, 0.20, 0.08, COL.tail, 6);
  }
  loco.box(0, RH + 3.44, L * 0.5 - 0.14, 0.44, 0.26, 0.10, COL.head, 3);

  // 2. ENR Express Passenger Coach (21.6 m)
  const coach = MeshBuilder();
  const cL = 21.6;
  addBogies(coach, 7.6, 2);
  coach.box(0, RH + 1.00, 0, W - 0.16, 0.32, cL - 0.6, COL.dark, 2, 150, 195);
  coach.box(0, RH + 2.38, 0, W, 2.38, cL - 0.75, COL.enrCream, 0, 208, 248);
  coach.box(0, RH + 1.52, 0, W + 0.04, 0.72, cL - 0.72, COL.enrTeal, 0, 202, 238);
  coach.box(0, RH + 1.96, 0, W + 0.05, 0.16, cL - 0.72, COL.enrRed, 0, 224, 242);
  coach.prismZ(-cL * 0.5 + 0.38, cL * 0.5 - 0.38, RH + 3.57, RH + 3.96, hw, hw * 0.78, hw, hw * 0.78, COL.roof, 2);
  for (const z of [-6.0, 6.0]) coach.box(0, RH + 4.00, z, 1.80, 0.24, 2.9, COL.enrCream, 2);
  addGangway(coach, cL * 0.5 - 0.16);
  addGangway(coach, -cL * 0.5 + 0.16);
  addSideDoors(coach, hw, RH + 1.24, 2.08, [-9.4, 9.4], 1.15, COL.enrTeal);
  addSideWindows(coach, hw, RH + 2.64, 0.84, [-7.2, -5.3, -3.4, -1.5, 0.4, 2.3, 4.2, 6.1, 7.6], 1.32);

  // Metro builder: isCab = aerodynamic front (+Z) w/ headlights & amber LED header, gangway on -Z only!
  const buildMetro = (len, wd, bodyCol, stripe1, stripe2, raked, panto, thirdRail, isCab) => {
    const mb = MeshBuilder();
    const h = wd * 0.5;
    addBogies(mb, len * 0.34, 2, wd - 0.82, thirdRail);
    mb.box(0, RH + 0.96, 0, wd - 0.18, 0.28, len - 0.55, COL.dark, 2, 150, 195);
    const zStart = -len * 0.5 + 0.36;
    const zBodyEnd = isCab ? len * 0.5 - (raked ? 1.85 : 1.05) : len * 0.5 - 0.36;
    const bLen = zBodyEnd - zStart;
    const bMid = (zStart + zBodyEnd) * 0.5;
    mb.box(0, RH + 2.28, bMid, wd, 2.34, bLen, bodyCol, 0, 212, 248);
    mb.box(0, RH + 1.54, bMid, wd + 0.04, 0.54, bLen + 0.02, stripe1, 0, 208, 240);
    mb.box(0, RH + 1.88, bMid, wd + 0.05, 0.15, bLen + 0.02, stripe2, 0, 224, 244);
    mb.prismZ(zStart + 0.1, zBodyEnd - 0.05, RH + 3.45, RH + 3.74, h, h * 0.80, h, h * 0.80, COL.roof, 2);
    // Streamlined HVAC pods
    for (const z of [-len * 0.24, len * 0.20]) mb.box(0, RH + 3.78, z, 1.65, 0.22, 2.3, bodyCol, 2);
    if (panto) addPantograph(mb, RH + 3.72, -0.4);
    // Gangway on coupled ends
    addGangway(mb, -len * 0.5 + 0.18, 2.02);
    if (!isCab) {
      addGangway(mb, len * 0.5 - 0.18, 2.02);
    } else {
      const nW = raked ? 0.72 : 0.90;
      mb.prismZ(zBodyEnd, len * 0.5, RH + 1.12, RH + 3.42, h, h * 0.86, h * nW, h * 0.72, bodyCol, 0);
      mb.box(0, RH + 1.48, len * 0.5 - 0.18, wd * (raked ? 0.78 : 0.92), 0.54, 0.52, stripe1, 0);
      // Wrap-around dark windshield + amber LED destination banner + twin LED headlights
      mb.box(0, RH + 2.66, len * 0.5 - (raked ? 0.42 : 0.16), wd * (raked ? 0.68 : 0.78), 0.82, 0.28, COL.glass, 1);
      mb.box(0, RH + 3.22, len * 0.5 - (raked ? 0.55 : 0.20), 1.32, 0.22, 0.12, COL.amber, 7);
      for (const sx of [-0.66, 0.66]) {
        mb.box(sx, RH + 1.56, len * 0.5 + 0.04, 0.34, 0.20, 0.08, COL.head, 3);
      }
      if (raked) {
        // Hyundai Rotem signature LED lightbar sweep
        mb.box(0, RH + 1.42, len * 0.5 + 0.06, 1.45, 0.10, 0.08, COL.head, 3);
      }
    }
    // Recessed double sliding doors + passenger windows
    const doors = [-len * 0.30, 0, len * 0.28].filter(z => z < zBodyEnd - 1.1);
    addSideDoors(mb, h, RH + 1.18, 2.02, doors, 1.36, COL.door);
    const wins = [];
    for (let z = -len * 0.40; z <= zBodyEnd - 0.95; z += 1.9) {
      if (doors.every(d => Math.abs(d - z) > 1.35)) wins.push(z);
    }
    addSideWindows(mb, h, RH + 2.54, 0.90, wins, 1.32);
    return mb.toGeo(T);
  };

  return {
    enrLoco: loco.toGeo(T),
    enrCoach: coach.toGeo(T),
    m1Cab: buildMetro(17.8, 2.86, COL.m1Steel, COL.m1Orange, COL.m1Blue, false, false, false, true),
    m1Car: buildMetro(17.4, 2.86, COL.m1Steel, COL.m1Orange, COL.m1Blue, false, true, false, false),
    m2Cab: buildMetro(17.8, 2.86, COL.m2White, COL.m2Blue, COL.m2Red, false, false, true, true),
    m2Car: buildMetro(17.4, 2.86, COL.m2White, COL.m2Blue, COL.m2Red, false, false, true, false),
    m3Cab: buildMetro(18.8, 2.92, COL.m3White, COL.m3Green, COL.m3Gold, true, false, true, true),
    m3Car: buildMetro(18.4, 2.92, COL.m3White, COL.m3Green, COL.m3Gold, true, false, true, false),
  };
}

// ---- Main initializer
export async function initTrains(w) {
  const { T, S, U, shade, wp, phone, gy, get, mons, BS, world } = w;
  const data = w.data || await get('rail.json');
  const tracks = data.tracks.map(t => {
    const pts = [], cum = [0];
    for (let i = 0; i < t.p.length; i += 3) pts.push([t.p[i] / 10, t.p[i + 1] / 10, t.p[i + 2] / 10]);
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { ...t, pts, cum, len: cum[cum.length - 1] };
  });
  const trackById = Object.fromEntries(tracks.map(t => [t.id, t]));
  const stopsByTrack = {};
  for (const t of tracks) stopsByTrack[t.id] = [];
  for (const st of data.stations) {
    for (const [tid, s] of Object.entries(st.stops || {})) {
      if (stopsByTrack[tid]) stopsByTrack[tid].push(s);
    }
  }
  for (const tid in stopsByTrack) stopsByTrack[tid].sort((a, b) => a - b);

  // ---- Shared PBR material (cars, ballast+sleepers, rails, viaduct, canopies, lights, tactile yellow)
  const makeMat = inst => {
    const VH = 'attribute vec4 aC;attribute float aM;varying vec4 vC;varying float vM;\n';
    const VB = inst
      ? 'vC=aC;vM=aM;vP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;'
      : 'vC=aC;vM=aM;' + wp;
    const FH = 'varying vec4 vC;varying float vM;float gE=0.;vec3 gEc=vec3(0.);\n';
    const FB = `int m=int(vM+.5);vec3 c=vC.rgb;float n=ns(vP.xz*.55+vP.y*.3);
      if(m==0){c*=.94+.08*n;gR=.34;gM=.22;}
      else if(m==1){gR=.08;gM=.45;gE=uNight*1.65;gEc=vec3(1.,.82,.48);}
      else if(m==2){c*=.88+.14*n;gR=.42;gM=.58;}
      else if(m==3){gR=.18;gM=0.;gE=.45+uNight*3.8;gEc=vec3(1.,.94,.78);}
      else if(m==4){c*=.84+.24*n;c=mix(c,vec3(.34,.28,.20),smoothstep(2.2,0.,vP.y)*.28);gR=.92;gM=0.;}
      else if(m==5){c*=.88+.22*n;gR=.36;gM=.72;}
      else if(m==6){gR=.2;gM=0.;gE=.28+uNight*2.6;gEc=vec3(1.,.12,.08);}
      else if(m==8){c*=.92+.10*n;gR=.78;gM=0.;}
      else if(m==9){float sl=step(.72,fract((vP.x*0.95+vP.z*0.31)*1.45));c=mix(vec3(.24,.21,.18)*(.85+.3*n),vec3(.42,.39,.35),sl*.55);gR=.95;gM=0.;}
      else{gR=.22;gM=0.;gE=.16+uNight*2.8;gEc=vec3(1.,.82,.50);}
      diffuseColor.rgb=c*mix(.50,1.,vC.a);`;
    const FE = 'if(gE>0.)totalEmissiveRadiance+=gEc*gE;';
    return shade(new T.MeshStandardMaterial({ roughness: 0.48, metalness: 0.16 }), VH, VB, FH, FB, FE);
  };
  const matStatic = makeMat(false);
  const matInst = makeMat(true);

  // ---- Static rail geometry: ballast+sleepers + dual shiny steel rails + Line 3 viaduct + realistic stations
  const st = MeshBuilder();
  const addStrip = (pts, hw, h0, h1, col, mat) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
      if (l < 0.05) continue;
      const nx = -dy / l, ny = dx / l;
      const A = (o, h) => [a[0] + nx * o, a[2] + h, -(a[1] + ny * o)];
      const B = (o, h) => [b[0] + nx * o, b[2] + h, -(b[1] + ny * o)];
      st.quad(A(-hw, h1), A(hw, h1), B(hw, h1), B(-hw, h1), col, mat);
      if (h1 > h0) {
        st.quad(A(hw, h0), B(hw, h0), B(hw, h1), A(hw, h1), col, mat, 185, 235);
        st.quad(B(-hw, h0), A(-hw, h0), A(-hw, h1), B(-hw, h1), col, mat, 185, 235);
        st.quad(B(-hw, h0), B(hw, h0), A(hw, h0), A(-hw, h0), col, mat, 160);
      }
    }
  };

  for (const t of tracks) {
    // Ballast + procedural concrete sleepers (mat 9) + dual standard-gauge (1.435m) steel rails
    addStrip(t.pts, 1.48, -0.14, 0.0, COL.ballast, 9);
    for (const s of [-0.72, 0.72]) {
      const off = t.pts.map((p, i) => {
        const a = t.pts[Math.max(0, i - 1)], b = t.pts[Math.min(t.pts.length - 1, i + 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        return [p[0] - dy / l * s, p[1] + dx / l * s, p[2]];
      });
      addStrip(off, 0.075, 0.0, RH, COL.rail, 5);
    }
  }

  // Cairo Metro Line 3 Concrete Box-Girder Viaduct + Tapered Portal Piers + BS collision
  const vPts = [];
  for (let i = 0; i < data.viaduct.length; i += 3) {
    vPts.push([data.viaduct[i] / 10, data.viaduct[i + 1] / 10, data.viaduct[i + 2] / 10]);
  }
  const vCum = [0];
  for (let i = 1; i < vPts.length; i++) vCum.push(vCum[i - 1] + Math.hypot(vPts[i][0] - vPts[i - 1][0], vPts[i][1] - vPts[i - 1][1]));
  if (vPts.length >= 2) {
    addStrip(vPts, 4.95, -1.6, -0.12, COL.conc, 4);
    for (const sd of [-1, 1]) {
      const par = vPts.map((p, i) => {
        const a = vPts[Math.max(0, i - 1)], b = vPts[Math.min(vPts.length - 1, i + 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        return [p[0] - dy / l * sd * 4.78, p[1] + dx / l * sd * 4.78, p[2]];
      });
      addStrip(par, 0.24, -0.12, 1.12, COL.conc, 4);
      // Emerald line trim strip along outside of viaduct parapet
      addStrip(par.map(p => [p[0], p[1], p[2]]), 0.27, 0.45, 0.82, COL.m3Green, 0);
    }
    for (let i = 1; i < vPts.length; i++) {
      const a = vPts[i - 1], b = vPts[i];
      BS?.deckSeg?.(a[0], a[1], a[2] - 0.12, a[2] - 1.6, b[0], b[1], b[2] - 0.12, b[2] - 1.6, 4.95, 4.95, 4.95, 4.95, 0);
    }
    for (let s = 14; s < vCum[vCum.length - 1] - 10; s += 28) {
      const q = sampleTrack(vPts, vCum, s);
      const gz = gy(q.x, q.y) - 0.5;
      const hTop = q.z - 1.6;
      if (hTop - gz < 2.0) continue;
      const nx = -q.ty, ny = q.tx;
      const mkBox = (ox, hw, hl, y0, y1, col) => {
        const cx = q.x + nx * ox, cy = q.y + ny * ox;
        const c = (u, v, y) => [cx + nx * u * hw + q.tx * v * hl, y, -(cy + ny * u * hw + q.ty * v * hl)];
        st.quad(c(-1, 1, y0), c(1, 1, y0), c(1, 1, y1), c(-1, 1, y1), col, 4, 185, 235);
        st.quad(c(1, -1, y0), c(-1, -1, y0), c(-1, -1, y1), c(1, -1, y1), col, 4, 185, 235);
        st.quad(c(1, 1, y0), c(1, -1, y0), c(1, -1, y1), c(1, 1, y1), col, 4, 185, 235);
        st.quad(c(-1, -1, y0), c(-1, 1, y0), c(-1, 1, y1), c(-1, -1, y1), col, 4, 185, 235);
        st.quad(c(-1, 1, y1), c(1, 1, y1), c(1, -1, y1), c(-1, -1, y1), col, 4, 240);
      };
      mkBox(0, 1.35, 0.85, gz, hTop - 0.9, COL.concDk);
      mkBox(0, 3.95, 1.05, hTop - 0.9, hTop, COL.conc);
      BS?.pier?.(q.x, q.y, q.tx, q.ty, 0.95, 1.45, gz, hTop);
    }
  }

  // Realistic Cairo Metro Stations: exact platform-to-train clearance (hs + 1.56m), yellow tactile strip,
  // perimeter wall, cantilevered canopy + backlit line fascia, elevated M3 concourse box underneath
  const canopyCenters = [];
  const addStation = s => {
    canopyCenters.push([s.x, s.y, s.elev ? 68 : 58]);
    const ux = Math.sin(s.a), uy = -Math.cos(s.a);
    const nx = -uy, ny = ux;
    const len = s.elev ? 110 : 94;
    const hl = len * 0.5;
    const hs = s.hs || 2.15;
    const innerEdge = hs + 1.56; // crisp 0.10m train-to-platform clearance!
    const platW = 3.2;
    const outerEdge = innerEdge + platW;
    const midOff = innerEdge + platW * 0.5;
    const c = (u, v, y) => [s.x + nx * u + ux * v, s.z + y, -(s.y + ny * u + uy * v)];
    const rBox = (u0, u1, v0, v1, y0, y1, col, mat) => {
      st.quad(c(u0, v1, y0), c(u1, v1, y0), c(u1, v1, y1), c(u0, v1, y1), col, mat);
      st.quad(c(u1, v0, y0), c(u0, v0, y0), c(u0, v0, y1), c(u1, v0, y1), col, mat);
      st.quad(c(u1, v1, y0), c(u1, v0, y0), c(u1, v0, y1), c(u1, v1, y1), col, mat);
      st.quad(c(u0, v0, y0), c(u0, v1, y0), c(u0, v1, y1), c(u0, v0, y1), col, mat);
      st.quad(c(u0, v1, y1), c(u1, v1, y1), c(u1, v0, y1), c(u0, v0, y1), col, mat);
      st.quad(c(u0, v0, y0), c(u1, v0, y0), c(u1, v1, y0), c(u0, v1, y0), col, mat, 175);
    };
    const roofCol = s.line === 'M3' ? COL.m3Green : s.line === 'M2' ? COL.m2Blue : COL.m1Orange;
    const accentCol = s.line === 'M3' ? COL.m3Gold : s.line === 'M2' ? COL.m2Red : COL.m1Blue;
    for (const sd of [-1, 1]) {
      const uA = sd * innerEdge, uB = sd * outerEdge;
      const u0 = Math.min(uA, uB), u1 = Math.max(uA, uB);
      // Raised concrete platform + yellow tactile safety edge strip
      rBox(u0, u1, -hl, hl, -0.15, 1.08, COL.conc, 4);
      const t0 = sd > 0 ? u0 : u1 - 0.34, t1 = sd > 0 ? u0 + 0.34 : u1;
      rBox(t0, t1, -hl, hl, 1.08, 1.12, COL.tactile, 8);
      // Low station parapet wall on outer edge
      const w0 = sd > 0 ? u1 - 0.22 : u0, w1 = sd > 0 ? u1 : u0 + 0.22;
      rBox(w0, w1, -hl, hl, 1.08, 2.35, COL.concDk, 4);
      // Cantilevered canopy deck + line-colored fascia + accent trim
      rBox(u0 - 0.25, u1 + 0.25, -hl + 2, hl - 2, 4.45, 4.78, s.elev ? COL.m3White : COL.conc, 5);
      const f0 = sd > 0 ? u1 + 0.15 : u0 - 0.42, f1 = sd > 0 ? u1 + 0.42 : u0 - 0.15;
      rBox(f0, f1, -hl + 2, hl - 2, 4.30, 4.92, roofCol, 0);
      rBox(f0, f1, -hl + 2, hl - 2, 4.20, 4.30, accentCol, 0);
      // Warm LED light strip underneath canopy
      rBox(sd * midOff - 0.26, sd * midOff + 0.26, -hl + 6, hl - 6, 4.34, 4.45, COL.stGlow, 7);
      // Tapered steel support columns
      for (let v = -hl + 10; v <= hl - 10; v += 18) {
        rBox(sd * midOff - 0.16, sd * midOff + 0.16, v - 0.16, v + 0.16, 1.08, 4.45, COL.steel, 5);
        rBox(sd * midOff - 0.30, sd * midOff + 0.30, v - 0.30, v + 0.30, 1.08, 1.38, COL.concDk, 4);
      }
    }
    if (s.elev) {
      // Cross-roof truss linking elevated M3 station + concourse box beneath viaduct
      rBox(-outerEdge - 0.35, outerEdge + 0.35, -hl + 2, hl - 2, 5.20, 5.55, COL.m3White, 5);
      for (const v of [-hl + 18, -16, 16, hl - 18]) {
        rBox(-outerEdge - 0.25, outerEdge + 0.25, v - 0.32, v + 0.32, 4.78, 5.20, COL.steel, 5);
      }
      // Concourse glass/concrete box sitting cleanly under tracks (y = -4.2 to -1.6)
      rBox(-outerEdge + 0.6, outerEdge - 0.6, -24, 24, -4.4, -1.6, COL.conc, 4);
      rBox(-outerEdge + 0.5, outerEdge - 0.5, -22, 22, -3.7, -2.2, COL.glass, 1);
    }
  };
  for (const s of data.stations) if (s.canopy) addStation(s);

  const staticGeo = st.toGeo(T);
  const staticMesh = new T.Mesh(staticGeo, matStatic);
  staticMesh.receiveShadow = true;
  staticMesh.castShadow = !phone;
  staticMesh.renderOrder = 18;
  staticMesh.name = 'rail_infrastructure';
  staticMesh.userData.name = 'Cairo Metro Line 3 Viaduct';
  S.add(staticMesh);
  mons.push(staticMesh);

  // ---- Fixed M1 overhead catenary portals: centered EXACTLY at midpoint between M1_S and M1_N!
  let catMesh = null;
  if (!phone && trackById.M1_S && trackById.M1_N) {
    const m1s = trackById.M1_S, m1n = trackById.M1_N;
    const cm = MeshBuilder();
    // Portal width covers both tracks cleanly: masts at ±4.4m, knee braces, crossbeam, twin insulator drops
    cm.box(-4.4, 3.05, 0, 0.24, 6.2, 0.24, COL.steel, 5);
    cm.box(4.4, 3.05, 0, 0.24, 6.2, 0.24, COL.steel, 5);
    cm.box(0, 5.95, 0, 9.1, 0.22, 0.22, COL.steel, 5);
    // Upper registration wire support + ceramic insulators over each track
    for (const ox of [-2.1, 2.1]) {
      cm.box(ox, 5.45, 0, 0.14, 0.85, 0.14, COL.dark, 2);
      cm.box(ox, 5.15, 0, 0.42, 0.08, 0.08, COL.steel, 5);
    }
    const maxCat = Math.floor(m1s.len / 52) + 4;
    catMesh = new T.InstancedMesh(cm.toGeo(T), matInst, Math.max(1, maxCat));
    catMesh.count = 0;
    const M4 = new T.Matrix4(), Q4 = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), V = new T.Vector3(), ONE = new T.Vector3(1, 1, 1);
    const closestOn = (trk, x, y) => {
      let bestD = 1e9, bx = x, by = y, bz = 0.14;
      for (let i = 0; i < trk.pts.length - 1; i++) {
        const a = trk.pts[i], b = trk.pts[i + 1];
        const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
        const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
        const px = a[0] + dx * u, py = a[1] + dy * u, d = Math.hypot(x - px, y - py);
        if (d < bestD) { bestD = d; bx = px; by = py; bz = a[2] + (b[2] - a[2]) * u; }
      }
      return { x: bx, y: by, z: bz, d: bestD };
    };
    for (let s = 30; s < m1s.len - 30 && catMesh.count < maxCat; s += 52) {
      const q = sampleTrack(m1s.pts, m1s.cum, s);
      const q2 = closestOn(m1n, q.x, q.y);
      if (q2.d > 14) continue;
      const mx = (q.x + q2.x) * 0.5, my = (q.y + q2.y) * 0.5, mz = Math.max(q.z, q2.z);
      // Skip if overlapping any station canopy
      if (canopyCenters.some(([cx, cy, r]) => Math.hypot(mx - cx, my - cy) < r)) continue;
      // Compute perpendicular orientation across the pair vector
      const sepX = q2.x - q.x, sepY = q2.y - q.y, sl = Math.hypot(sepX, sepY) || 1;
      const sxScale = Math.max(0.95, Math.min(1.5, (sl + 4.4) / 8.8));
      const yaw = Math.atan2(q.tx, -q.ty);
      Q4.setFromAxisAngle(UP, yaw);
      M4.compose(V.set(mx, mz - 0.14, -my), Q4, ONE.set(sxScale, 1, 1));
      catMesh.setMatrixAt(catMesh.count++, M4);
    }
    catMesh.instanceMatrix.needsUpdate = true;
    catMesh.computeBoundingSphere();
    catMesh.renderOrder = 19;
    S.add(catMesh);
  }

  // ---- Build articulated train fleet (8 InstancedMesh archetypes: cab + middle cars!)
  const geos = buildTrainGeometries(T);
  const fleet = [];
  const addConsist = (tid, arch, carLen, count, s0, vmax, dwellTime) => {
    const trk = trackById[tid];
    if (!trk) return;
    const cars = [];
    for (let i = 0; i < count; i++) {
      let kind, flip = false;
      if (arch === 'ENR') {
        kind = i === 0 ? 'enrLoco' : 'enrCoach';
      } else {
        const cabK = arch + 'Cab', midK = arch + 'Car';
        if (i === 0) kind = cabK;
        else if (i === count - 1) { kind = cabK; flip = true; }
        else kind = midK;
      }
      cars.push({ kind, flip, off: i * (carLen + 0.52) + carLen * 0.5, len: carLen });
    }
    fleet.push({
      tid, trk, stops: stopsByTrack[tid] || [],
      s: s0 % Math.max(1, trk.len), v: vmax * 0.7, vmax, dwell: 0, dwellTime, lastStop: -1,
      tailLen: count * (carLen + 0.52), cars,
      name: trk.line === 'M1' ? 'Cairo Metro Line 1' : trk.line === 'M2' ? 'Cairo Metro Line 2'
        : trk.line === 'M3' ? 'Cairo Metro Line 3' : 'Egyptian National Railways',
    });
  };

  addConsist('ENR_R_E', 'ENR', 21.6, 5, 420, 10, 16);
  if (!phone) addConsist('ENR_R_W', 'ENR', 21.6, 5, 220, 10, 16);
  const egCount = phone ? 2 : 4;
  for (let i = 0; i < egCount; i++) {
    addConsist(i % 2 === 0 ? 'ENR_G_N' : 'ENR_G_S', 'ENR', 21.6, 6, (i * 5800 + 1200) % 11600, 20, 14);
  }
  const m1Count = phone ? 3 : 6;
  for (let i = 0; i < m1Count; i++) {
    addConsist(i % 2 === 0 ? 'M1_S' : 'M1_N', 'm1', 17.6, 5, (i * 2750 + 600) % 8500, 18, 10);
  }
  const m2Count = phone ? 2 : 4;
  for (let i = 0; i < m2Count; i++) {
    addConsist(i % 2 === 0 ? 'M2_S' : 'M2_N', 'm2', 17.6, 5, (i * 2650 + 400) % 5700, 18, 10);
  }
  addConsist('M3_S', 'm3', 18.6, 4, 280, 17, 12);
  addConsist('M3_N', 'm3', 18.6, 4, 240, 17, 12);

  const counts = { enrLoco: 0, enrCoach: 0, m1Cab: 0, m1Car: 0, m2Cab: 0, m2Car: 0, m3Cab: 0, m3Car: 0 };
  for (const tr of fleet) for (const c of tr.cars) counts[c.kind]++;
  const meshes = {};
  const labelFor = {
    enrLoco: 'Egyptian National Railways', enrCoach: 'Egyptian National Railways',
    m1Cab: 'Cairo Metro Line 1', m1Car: 'Cairo Metro Line 1',
    m2Cab: 'Cairo Metro Line 2', m2Car: 'Cairo Metro Line 2',
    m3Cab: 'Cairo Metro Line 3', m3Car: 'Cairo Metro Line 3',
  };
  for (const k in counts) {
    const m = new T.InstancedMesh(geos[k], matInst, Math.max(1, counts[k]));
    m.count = 0;
    m.frustumCulled = false;
    m.castShadow = !phone;
    m.receiveShadow = true;
    m.renderOrder = 22;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.userData.name = labelFor[k];
    S.add(m);
    mons.push(m);
    meshes[k] = m;
  }

  // Night headlight cones + station platform pools
  const headPos = [];
  if (world?.lights?.add) {
    world.lights.add((x, z, R, emit) => {
      for (const h of headPos) {
        if (Math.abs(h.x - x) < R + 16 && Math.abs(h.z - z) < R + 16) {
          emit([h.x, h.z, h.y + 1.5, phone ? 18 : 26, 48, 40, 26, h.dx, h.dz, -0.08, 0.72, 1.5]);
        }
      }
      for (const s of data.stations) {
        if (!s.canopy) continue;
        const sz = -s.y;
        if (Math.abs(s.x - x) < R + 40 && Math.abs(sz - z) < R + 40) {
          emit([s.x, sz, s.z + 4.1, phone ? 22 : 30, 32, 24, 14, 0, 0, 1, 0, 4.1]);
        }
      }
    });
  }

  const M4 = new T.Matrix4(), Q4 = new T.Quaternion(), E4 = new T.Euler(0, 0, 0, 'YXZ');
  const P4 = new T.Vector3(), SC = new T.Vector3(1, 1, 1);
  const maxDist = phone ? 1600 : 2800;
  let lastT = U.uTime.value;

  const frame = cam => {
    const nowT = U.uTime.value;
    const dt = Math.min(0.1, Math.max(0, nowT - lastT));
    lastT = nowT;
    const cx = cam.position.x, cz = cam.position.z;
    for (const k in meshes) meshes[k].count = 0;
    headPos.length = 0;

    for (const tr of fleet) {
      if (dt > 0) stepTrain(tr, dt, tr.trk.len, tr.stops);
      const hq = sampleTrack(tr.trk.pts, tr.trk.cum, Math.max(0, Math.min(tr.trk.len, tr.s)));
      if (Math.hypot(hq.x - cx, -hq.y - cz) > maxDist + tr.tailLen) continue;
      if (tr.s > 0 && tr.s < tr.trk.len) {
        headPos.push({ x: hq.x + hq.tx * 2.5, y: hq.z, z: -(hq.y + hq.ty * 2.5), dx: hq.tx, dz: -hq.ty });
      }
      for (const c of tr.cars) {
        const sc = tr.s - c.off;
        if (sc < -c.len * 0.5 || sc > tr.trk.len + c.len * 0.5) continue;
        const f = sampleTrack(tr.trk.pts, tr.trk.cum, sc + c.len * 0.35);
        const r = sampleTrack(tr.trk.pts, tr.trk.cum, sc - c.len * 0.35);
        const mx = (f.x + r.x) * 0.5, my = (f.y + r.y) * 0.5, mz = (f.z + r.z) * 0.5;
        const dx = f.x - r.x, dy = f.y - r.y, dz = f.z - r.z;
        const dl = Math.hypot(dx, dy) || 1;
        const yaw = Math.atan2(dx, -dy) + (c.flip ? Math.PI : 0);
        const rx = -Math.atan2(dz, dl) * (c.flip ? -1 : 1);
        E4.set(rx, yaw, 0);
        Q4.setFromEuler(E4);
        const edge = Math.min(sc + c.len * 0.5, tr.trk.len + c.len * 0.5 - sc);
        const kVis = Math.min(1, Math.max(0.01, edge / 8));
        M4.compose(P4.set(mx, mz, -my), Q4, SC.set(1, 1, kVis));
        const im = meshes[c.kind];
        im.setMatrixAt(im.count++, M4);
      }
    }
    for (const k in meshes) {
      const im = meshes[k];
      im.visible = im.count > 0;
      if (im.count > 0) im.instanceMatrix.needsUpdate = true;
    }
  };

  return {
    frame, fleet, tracks, stations: data.stations, meshes, staticMesh,
    setTrainPos(idx, s) { const tr = fleet[idx]; if (tr) { tr.s = s; tr.v = 0; tr.dwell = 5; } },
    get stats() {
      return {
        trains: fleet.length,
        tracks: tracks.length,
        stations: data.stations.length,
        visibleCars: Object.values(meshes).reduce((a, m) => a + m.count, 0),
      };
    },
  };
}
