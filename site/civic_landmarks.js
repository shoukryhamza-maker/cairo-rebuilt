// Civic & Cultural Landmarks of Central Cairo — Photo-faithful Architecture:
//   - Abdeen Palace (BL[23482], 50 outer verts + 8 open courtyard holes)
//   - Museum of Islamic Art (BL[3587]) & Dar Al-Kutub / Egyptian National Library (BL[3576])
//   - Maspero Radio & TV Building / ERTU (BL[9] curved drum podium + BL[8] 100 m slab tower; suppresses BL[19885])
//
// Self-contained ES module:
// - Zero top-level bare imports (pure headless `buildCivicGeos` usable in Node tests).
// - Reuses landmarks.js's shared `marks.mat` (zero new building shader compiles; uses M.PAINT=21 for shutters/pools/flag/spire).
// - Emits `m=14` warm lanterns at `y <= 9 m` automatically picked up by light.js.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const FALLBACK = {
  abdeen: {
    idx: 23482,
    h: 14.5,
    name: 'Abdeen Palace',
    info: 'Historic Khedivial palace completed in 1874 beside Abdeen Square, now one of Egypt’s official presidential palaces and museums. Real 50-vertex footprint and eight open courtyards mapped; WNW parade facade with central avant-corps, green-shuttered windows, classical balustrade, rooftop skylights, royal gates, east wrought-iron marquee, and courtyard gardens modelled.',
    rings: [
      [[596.9,-749.8],[611.5,-755.4],[614.0,-749.9],[617.9,-751.7],[621.3,-744.0],[617.4,-742.3],[633.5,-706.7],[638.4,-709.1],[640.4,-704.7],[657.3,-712.6],[667.7,-688.9],[662.5,-686.9],[666.5,-677.9],[671.6,-680.2],[678.6,-664.2],[661.3,-656.4],[669.4,-640.0],[664.4,-637.3],[674.9,-613.1],[647.7,-601.8],[641.6,-616.4],[629.7,-611.6],[635.9,-597.0],[606.5,-584.8],[602.9,-593.2],[600.8,-592.3],[598.0,-599.0],[600.2,-599.8],[591.9,-620.5],[588.2,-619.2],[569.2,-665.5],[572.1,-666.6],[556.3,-703.7],[508.6,-682.5],[506.2,-687.7],[501.7,-685.5],[499.5,-690.3],[491.0,-686.5],[486.2,-696.6],[493.9,-700.2],[488.6,-712.9],[495.3,-715.9],[489.6,-732.8],[454.1,-842.9],[469.9,-864.1],[558.0,-888.6],[572.3,-853.8],[547.1,-843.2],[567.6,-799.4],[573.8,-802.4]],
      [[554.8,-873.5],[545.2,-869.6],[550.3,-857.1],[560.0,-861.0]],
      [[532.7,-864.5],[523.9,-860.8],[529.0,-848.6],[537.9,-852.3]],
      [[555.7,-811.3],[530.1,-799.3],[536.1,-786.7],[561.7,-798.6]],
      [[510.0,-725.6],[537.2,-737.5],[527.5,-759.2],[535.1,-762.4],[530.6,-771.9],[534.2,-773.6],[530.5,-781.3],[534.5,-783.3],[526.4,-802.1],[521.7,-800.1],[500.7,-849.4],[478.6,-840.9],[478.1,-842.6],[474.9,-841.3],[477.7,-832.3],[480.9,-833.4],[481.9,-830.0],[478.7,-828.9],[481.1,-821.0],[484.3,-822.1],[486.6,-814.7],[483.3,-813.6],[490.3,-790.7],[511.5,-798.4],[519.9,-777.6],[496.8,-769.1]],
      [[595.6,-745.7],[582.6,-740.1],[588.4,-726.7],[601.4,-732.3]],
      [[608.1,-725.4],[591.7,-718.2],[597.3,-705.5],[613.7,-712.6]],
      [[639.2,-688.3],[648.1,-667.4],[666.3,-675.1],[657.4,-696.0]],
      [[606.0,-669.9],[599.0,-667.1],[601.1,-662.0],[597.5,-660.5],[610.0,-630.0],[614.2,-631.7],[619.5,-618.7],[623.7,-620.4],[625.1,-617.0],[648.6,-626.6],[646.9,-630.8],[649.6,-631.9],[620.9,-701.4],[591.8,-689.5],[597.1,-676.5],[602.4,-678.6]],
    ],
  },
  mia: {
    idx: 3587,
    h: 24.0,
    name: 'Museum of Islamic Art',
    info: 'World-renowned museum of Islamic art on Port Said Street & Bab El-Khalq Square, opened in 1903. Footprint mapped; Neo-Mamluk pale-buff limestone facades, towering central carved pishtaq portal pavilion with subtle ablaq voussoirs, paired arched colonnette gallery windows with oculus medallions, stepped trefoil crenellations, and north mashrabiya bays modelled.',
    rings: [
      [[1124.1,-530.2],[1158.9,-443.7],[1129.2,-433.8],[1102.1,-490.0],[1116.0,-502.0],[1126.1,-506.6],[1116.9,-527.0]],
    ],
  },
  darAlKutub: {
    idx: 3576,
    h: 26.2,
    name: 'Dar Al-Kutub (Egyptian National Library)',
    info: 'Historic Bab El-Khalq wing of the Egyptian National Library and Archives, sharing its monumental 1903 Neo-Mamluk building with the Museum of Islamic Art. Footprint mapped; paired arched windows with colonnettes, subtle ablaq accents, carved portal, and stepped crenellations modelled.',
    rings: [
      [[1074.5,-491.5],[1086.5,-530.1],[1114.8,-540.0],[1124.1,-530.2],[1116.9,-527.0],[1126.1,-506.6],[1116.0,-502.0],[1102.1,-490.0],[1096.7,-487.0]],
    ],
  },
  masperoPodium: {
    idx: 9,
    h: 33.0,
    name: 'Maspero Radio & TV Building',
    info: 'Iconic curved riverside broadcast headquarters of Egyptian Radio and Television (ERTU) on the Nile Corniche, opened in 1960. Footprint mapped; horizontal modernist concrete ribbon bands, recessed Nile colonnade marquee, stepped glazed rooftop gallery, satellite dishes, and warm golden night floodlighting modelled.',
    rings: [
      [[-917.4,595.6],[-1016.0,499.9],[-1017.5,501.8],[-1019.4,499.9],[-1016.9,497.6],[-1023.1,490.9],[-1029.6,477.7],[-1030.7,464.7],[-1028.6,449.3],[-1023.5,438.8],[-1014.7,428.9],[-1006.7,422.9],[-996.4,419.4],[-985.2,417.5],[-967.5,422.3],[-955.9,431.2],[-953.6,428.7],[-952.5,429.6],[-953.6,431.0],[-945.4,439.3],[-866.7,509.3],[-892.1,536.7],[-877.1,550.5]],
    ],
  },
  masperoTower: {
    idx: 8,
    h: 100.0,
    name: 'Maspero Radio & TV Building',
    info: 'The 100 m modernist broadcast tower of Maspero (ERTU) rising above the Nile Corniche since 1960. Footprint and height mapped; dense concrete brise-soleil egg-crate grid, solid shear end walls, cantilevered glazed penthouse crown, 40 m steel lattice mast with microwave dishes, red-and-white spire, and aviation beacons modelled.',
    rings: [
      [[-916.1,516.6],[-931.0,532.8],[-986.7,481.0],[-971.8,464.9]],
    ],
  },
  masperoOverlap: {
    idx: 19885,
    h: 29.5,
    name: '',
    rings: [
      [[-870.8,538.7],[-864.9,544.2],[-887.2,569.7],[-891.0,566.1],[-877.0,550.5],[-881.2,546.7],[-879.0,544.4],[-877.7,545.8]],
    ],
  },
};

export const LANDMARK_INFO = {
  abdeen: { name: FALLBACK.abdeen.name, info: FALLBACK.abdeen.info },
  mia: { name: FALLBACK.mia.name, info: FALLBACK.mia.info },
  darAlKutub: { name: FALLBACK.darAlKutub.name, info: FALLBACK.darAlKutub.info },
  maspero: { name: FALLBACK.masperoPodium.name, info: FALLBACK.masperoPodium.info },
};

// Material IDs matching landmarks.js `marks.mat` (+32 sets `uq=true` to tone down night floodlighting on masonry)
const M = {
  STONE: 0,
  PLASTER: 1,
  MARBLE: 2,
  IRON: 3,
  GLASS: 4,
  BRASS: 5,
  WOOD: 6,
  BRONZE: 7,
  ABLAQ: 10,
  FAIENCE: 11,
  PAVING: 12,
  LANTERN: 14,
  BRICK: 15,
  VEIN: 18,
  PAINT: 21,
  SKYLIGHT: 22,
  SCREEN: 31,
};
const UQ = 32;

// Calibrated palette (landmarks.js multiplies aC.rgb by 2.32 -> 110 is neutral 1.0)
const C = {
  cream: [134, 128, 116],
  creamDark: [114, 108, 97],
  creamTrim: [144, 138, 126],
  buff: [126, 118, 104],
  buffDark: [104, 96, 84],
  buffTrim: [138, 130, 116],
  roofGravel: [112, 106, 96],
  marble: [128, 126, 122],
  marbleDark: [72, 74, 78],
  paving: [122, 118, 110],
  ablaqSubtle: [108, 102, 95],
  iron: [62, 66, 70],
  ironDark: [44, 48, 52],
  glass: [92, 98, 106],
  glassTeal: [84, 98, 108],
  wood: [138, 116, 94],
  mahogany: [106, 72, 54],
  bronze: [124, 130, 120],
  brass: [148, 132, 92],
  concrete: [132, 128, 120],
  concreteDark: [104, 102, 97],
  concreteRib: [138, 134, 126],
  shutterGreen: [32, 58, 42],
  lawn: [44, 78, 32],
  poolBlue: [28, 72, 106],
  flagRed: [158, 30, 34],
  flagWhite: [218, 216, 210],
  flagBlack: [32, 32, 34],
  spireRed: [168, 36, 36],
  spireWhite: [228, 226, 220],
  lantern: [255, 202, 118],
  beacon: [255, 68, 48],
};

// ---- 2D polygon helpers

function signedArea2D(pts) {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a * 0.5;
}

function ensureCCW(pts) {
  const out = pts.map((p) => [p[0], p[1]]);
  if (signedArea2D(out) < 0) out.reverse();
  return out;
}

function ensureCW(pts) {
  const out = pts.map((p) => [p[0], p[1]]);
  if (signedArea2D(out) > 0) out.reverse();
  return out;
}

function ringCentroid(pts) {
  let sx = 0, sy = 0;
  for (const [x, y] of pts) { sx += x; sy += y; }
  return [sx / pts.length, sy / pts.length];
}

// ---- Footprint lookup & city suppression

function locateBuilding(BL, fb) {
  if (!Array.isArray(BL)) return -1;
  const r0 = fb.rings[0];
  const x0 = Math.round(r0[0][0] * 10), y0 = Math.round(r0[0][1] * 10);
  const nv = r0.length;
  const matchAt = (b) => {
    const r = b?.[4]?.[0];
    if (!r) return false;
    const n = r.length / 2;
    if (Math.abs(n - nv) > 2) return false;
    return Math.hypot(r[0] - x0, r[1] - y0) < 40;
  };
  if (BL[fb.idx] && matchAt(BL[fb.idx])) return fb.idx;
  for (let i = 0; i < BL.length; i++) {
    if (matchAt(BL[i])) return i;
  }
  return -1;
}

function buildMeta(BL, fb) {
  const idx = locateBuilding(BL, fb);
  let rings = fb.rings.map((r) => r.map((p) => [p[0], p[1]]));
  let h = fb.h;
  if (idx >= 0) {
    const b = BL[idx];
    rings = b[4].map((r) => {
      const pts = [];
      for (let i = 0; i < r.length; i += 2) pts.push([r[i] / 10, r[i + 1] / 10]);
      return pts;
    });
    if (b[0] > 0) h = b[0] / 10;
    b[5] = 9;
  }
  const outer = ensureCCW(rings[0]);
  const holes = rings.slice(1).map((hr) => ensureCW(hr));
  let sx = 0, sy = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of outer) {
    sx += x; sy += y;
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const cx = sx / outer.length, cy = sy / outer.length;
  const localOuterMap = outer.map(([x, y]) => [x - cx, y - cy]);
  const localHolesMap = holes.map((hr) => hr.map(([x, y]) => [x - cx, y - cy]));
  const localOuterScene = localOuterMap.map(([x, y]) => [x, -y]);
  const localHolesScene = localHolesMap.map((hr) => hr.map(([x, y]) => [x, -y]));
  let rad = 0;
  for (const [lx, lz] of localOuterScene) rad = Math.max(rad, Math.hypot(lx, lz));

  return {
    idx,
    name: fb.name,
    info: fb.info || '',
    h,
    cx,
    cy,
    r: rad,
    bboxMap: [x0 - cx, x1 - cx, y0 - cy, y1 - cy],
    outer,
    holes,
    localOuterMap,
    localHolesMap,
    localOuterScene,
    localHolesScene,
  };
}

export function prepCivic({ BL } = {}) {
  const overlapIdx = locateBuilding(BL, FALLBACK.masperoOverlap);
  if (overlapIdx >= 0 && Array.isArray(BL)) BL[overlapIdx][5] = 9;

  return {
    abdeen: buildMeta(BL, FALLBACK.abdeen),
    mia: buildMeta(BL, FALLBACK.mia),
    darAlKutub: buildMeta(BL, FALLBACK.darAlKutub),
    masperoPodium: buildMeta(BL, FALLBACK.masperoPodium),
    masperoTower: buildMeta(BL, FALLBACK.masperoTower),
    overlapIdx,
  };
}

// ---- Geometry Builder (`Mk`) matching landmarks.js `marks.mat` attributes

class Mk {
  constructor(T) {
    this.T = T;
    this.p = [];
    this.n = [];
    this.c = [];
    this.m = [];
    this.i = [];
    this.uq = 0;
    this.resetFrame();
  }

  resetFrame() {
    this.ox = 0; this.oy = 0; this.oz = 0;
    this.tx = 1; this.tz = 0;
    this.nx = 0; this.nz = 1;
    return this;
  }

  wall(ax, az, bx, bz, y0 = 0) {
    const dx = bx - ax, dz = bz - az;
    const L = Math.hypot(dx, dz) || 1;
    this.ox = ax; this.oy = y0; this.oz = az;
    this.tx = dx / L; this.tz = dz / L;
    this.nx = -this.tz; this.nz = this.tx;
    return L;
  }

  toLocal(u, y, d) {
    return [this.ox + u * this.tx + d * this.nx, this.oy + y, this.oz + u * this.tz + d * this.nz];
  }

  dirToLocal(lu, ly, ld) {
    return [lu * this.tx + ld * this.nx, ly, lu * this.tz + ld * this.nz];
  }

  v(u, y, d, lu, ly, ld, rgb, matId, ao = 225) {
    const px = this.ox + u * this.tx + d * this.nx;
    const py = this.oy + y;
    const pz = this.oz + u * this.tz + d * this.nz;
    let wx = lu * this.tx + ld * this.nx;
    let wy = ly;
    let wz = lu * this.tz + ld * this.nz;
    const l = Math.hypot(wx, wy, wz) || 1;
    wx /= l; wy /= l; wz /= l;
    this.p.push(px, py, pz);
    this.n.push(wx, wy, wz);
    this.c.push(rgb[0] | 0, rgb[1] | 0, rgb[2] | 0, clamp(Math.round(ao), 0, 255));
    const em = matId === M.GLASS || matId === M.LANTERN || matId === M.SKYLIGHT || matId === M.SCREEN;
    const mid = (matId | 0) + (this.uq && !em && matId < 32 ? UQ : 0);
    this.m.push(mid, 0, 0, 0);
    return (this.p.length / 3 - 1) | 0;
  }

  tri(a, b, c, rgb, matId, ao0 = 225, ao1 = ao0, ao2 = ao0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-12) return;
    const o = this.v(a[0], a[1], a[2], nx, ny, nz, rgb, matId, ao0);
    this.v(b[0], b[1], b[2], nx, ny, nz, rgb, matId, ao1);
    this.v(c[0], c[1], c[2], nx, ny, nz, rgb, matId, ao2);
    this.i.push(o, o + 1, o + 2);
  }

  quad(a, b, c, d, rgb, matId, ao0 = 225, ao1 = ao0, ao2 = ao1, ao3 = ao0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    let vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    if (vx * vx + vy * vy + vz * vz < 1e-10) {
      vx = c[0] - a[0]; vy = c[1] - a[1]; vz = c[2] - a[2];
    }
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-12) return;
    const o = this.v(a[0], a[1], a[2], nx, ny, nz, rgb, matId, ao0);
    this.v(b[0], b[1], b[2], nx, ny, nz, rgb, matId, ao1);
    this.v(c[0], c[1], c[2], nx, ny, nz, rgb, matId, ao2);
    this.v(d[0], d[1], d[2], nx, ny, nz, rgb, matId, ao3);
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }

  box(x0, y0, z0, x1, y1, z1, rgb, matId, aoB = 190, aoT = 235, skip = '') {
    if (x1 <= x0 + 1e-5 || y1 <= y0 + 1e-5 || z1 <= z0 + 1e-5) return;
    if (!skip.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], rgb, matId, aoB, aoB, aoT, aoT);
    if (!skip.includes('k')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], rgb, matId, aoB, aoB, aoT, aoT);
    if (!skip.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], rgb, matId, aoB, aoB, aoT, aoT);
    if (!skip.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], rgb, matId, aoB, aoB, aoT, aoT);
    if (!skip.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], rgb, matId, aoT, aoT, aoT, aoT);
    if (!skip.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], rgb, matId, aoB * 0.72, aoB * 0.72, aoB * 0.72, aoB * 0.72);
  }

  cyl(cx, y0, cz, r0, r1, h, segs, rgb, matId, aoB = 185, aoT = 235, capT = false, capB = false) {
    const y1 = y0 + h;
    const slope = (r0 - r1) / (h || 1);
    const o = this.p.length / 3;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      this.v(cx + ca * r0, y0, cz + sa * r0, ca, slope, sa, rgb, matId, aoB);
      this.v(cx + ca * r1, y1, cz + sa * r1, ca, slope, sa, rgb, matId, aoT);
    }
    for (let i = 0; i < segs; i++) {
      const j = o + i * 2;
      this.i.push(j, j + 1, j + 3, j, j + 3, j + 2);
    }
    if (capT && r1 > 1e-4) {
      const mc = this.v(cx, y1, cz, 0, 1, 0, rgb, matId, aoT);
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU;
        this.v(cx + Math.cos(a) * r1, y1, cz + Math.sin(a) * r1, 0, 1, 0, rgb, matId, aoT);
      }
      for (let i = 0; i < segs; i++) this.i.push(mc, mc + 2 + i, mc + 1 + i);
    }
    if (capB && r0 > 1e-4) {
      const mc = this.v(cx, y0, cz, 0, -1, 0, rgb, matId, aoB * 0.75);
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU;
        this.v(cx + Math.cos(a) * r0, y0, cz + Math.sin(a) * r0, 0, -1, 0, rgb, matId, aoB * 0.75);
      }
      for (let i = 0; i < segs; i++) this.i.push(mc, mc + 1 + i, mc + 2 + i);
    }
  }

  // Egyptian flag (red/white/black + gold eagle stripe) mounted on a pole at (cx, yTop, cz)
  flag(cx, yTop, cz, w = 3.2, h = 2.0) {
    this.cyl(cx, yTop - 5.2, cz, 0.08, 0.055, 5.5, 6, C.brass, M.BRASS, 210, 248, true, false);
    const sh = h / 3;
    this.box(cx + 0.06, yTop - sh, cz - 0.04, cx + 0.06 + w, yTop, cz + 0.04, C.flagRed, M.PAINT, 225, 245);
    this.box(cx + 0.06, yTop - sh * 2, cz - 0.04, cx + 0.06 + w, yTop - sh, cz + 0.04, C.flagWhite, M.PAINT, 225, 245);
    this.box(cx + 0.06, yTop - h, cz - 0.04, cx + 0.06 + w, yTop - sh * 2, cz + 0.04, C.flagBlack, M.PAINT, 210, 230);
    this.box(cx + 0.06 + w * 0.42, yTop - sh * 1.8, cz - 0.06, cx + 0.06 + w * 0.58, yTop - sh * 1.2, cz + 0.06, C.brass, M.BRASS, 225, 245);
  }

  // Tapered strut between two 3D points (in current frame) using a thin oriented quad-prism
  strut(a, b, r, rgb, matId) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const l = Math.hypot(dx, dy, dz) || 1;
    // Pick perpendicular basis
    const ux = Math.abs(dy / l) < 0.9 ? 0 : 1;
    const uy = Math.abs(dy / l) < 0.9 ? 1 : 0;
    const uz = 0;
    let px = dy * uz - dz * uy, py = dz * ux - dx * uz, pz = dx * uy - dy * ux;
    const pl = Math.hypot(px, py, pz) || 1;
    px = (px / pl) * r; py = (py / pl) * r; pz = (pz / pl) * r;
    let qx = (dy * pz - dz * py) / l, qy = (dz * px - dx * pz) / l, qz = (dx * py - dy * px) / l;
    const ql = Math.hypot(qx, qy, qz) || 1;
    qx = (qx / ql) * r; qy = (qy / ql) * r; qz = (qz / ql) * r;
    const ring = (o) => [
      [o[0] + px + qx, o[1] + py + qy, o[2] + pz + qz],
      [o[0] - px + qx, o[1] - py + qy, o[2] - pz + qz],
      [o[0] - px - qx, o[1] - py - qy, o[2] - pz - qz],
      [o[0] + px - qx, o[1] + py - qy, o[2] + pz - qz],
    ];
    const ra = ring(a), rb = ring(b);
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      this.quad(ra[k], ra[k2], rb[k2], rb[k], rgb, matId, 198, 198, 228, 228);
    }
  }

  // Upward-facing horizontal cap using Three.js ShapeUtils.triangulateShape (Earcut).
  capMapPoly(outerCCW, holesCW, y, rgb, matId, ao = 225) {
    this.resetFrame();
    const c = outerCCW.map((p) => new this.T.Vector2(p[0], p[1]));
    const hs = (holesCW || []).map((h) => h.map((p) => new this.T.Vector2(p[0], p[1])));
    const tris = this.T.ShapeUtils.triangulateShape(c, hs);
    const pts = [outerCCW, ...(holesCW || [])].flat();
    const o = this.p.length / 3;
    for (let i = 0; i < pts.length; i++) {
      this.v(pts[i][0], y, -pts[i][1], 0, 1, 0, rgb, matId, ao);
    }
    for (let i = 0; i < tris.length; i++) {
      const [a, b, d] = tris[i];
      this.i.push(o + a, o + b, o + d);
    }
  }

  lantern(u, y, d, s = 0.28, col = C.lantern) {
    this.box(u - s, y - s * 1.15, d - s, u + s, y + s * 1.15, d + s, col, M.LANTERN, 255, 255);
  }

  toGeometry(T) {
    const nv = this.p.length / 3;
    const pos = new Float32Array(this.p);
    const nor = new Int8Array(nv * 4);
    for (let i = 0; i < nv; i++) {
      let nx = this.n[i * 3], ny = this.n[i * 3 + 1], nz = this.n[i * 3 + 2];
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      let ix = Math.round(nx * 127), iy = Math.round(ny * 127), iz = Math.round(nz * 127);
      if (ix === 0 && iy === 0 && iz === 0) iy = 127;
      nor[i * 4] = ix; nor[i * 4 + 1] = iy; nor[i * 4 + 2] = iz; nor[i * 4 + 3] = 0;
    }
    const aC = new Uint8Array(this.c);
    const aM = new Uint8Array(this.m);
    const idx = new Uint16Array(this.i);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(nor, 4, true));
    g.setAttribute('aC', new T.BufferAttribute(aC, 4, true));
    g.setAttribute('aM', new T.BufferAttribute(aM, 4));
    g.setIndex(new T.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

function makePlaque(mk, u, y, d, width, height, ar, en) {
  return { pos: mk.toLocal(u, y, d), normal: mk.dirToLocal(0, 0, 1), width, height, ar, en };
}

function extrudeRing(mk, ringScene, y0, y1, rgb, matId, aoB = 185, aoT = 228) {
  const n = ringScene.length;
  for (let i = 0; i < n; i++) {
    const a = ringScene[i], b = ringScene[(i + 1) % n];
    const L = mk.wall(a[0], a[1], b[0], b[1], 0);
    if (L < 0.05) continue;
    mk.quad([0, y0, 0], [L, y0, 0], [L, y1, 0], [0, y1, 0], rgb, matId, aoB, aoB, aoT, aoT);
  }
}

// ============================================================================
// 1. Abdeen Palace (BL[23482]) — WNW Parade Facade, Green Shutters, Skylights
// ============================================================================

function buildAbdeen(meta, T, isNear) {
  const mk = new Mk(T);
  const H = meta.h;
  const plaques = [];
  const outerS = meta.localOuterScene;
  const holesS = meta.localHolesScene;

  mk.uq = 1;
  extrudeRing(mk, outerS, 0, H, C.cream, M.PLASTER, 182, 232);
  for (const hr of holesS) {
    extrudeRing(mk, hr, 0, H, C.cream, M.PLASTER, 178, 224);
  }
  // Authentic beige/tan flat gravel roof preserving all 8 real courtyard holes
  mk.capMapPoly(meta.localOuterMap, meta.localHolesMap, H, C.roofGravel, M.STONE, 222);

  // Courtyard paving, green garden parterres, blue reflecting pool & dark-marble fountain
  for (let hi = 0; hi < meta.localHolesMap.length; hi++) {
    const hMap = meta.localHolesMap[hi];
    mk.capMapPoly(ensureCCW(hMap), [], 0.14, C.paving, M.PAVING, 214);
    if (isNear && hMap.length >= 12) {
      const [fcx, fcy] = ringCentroid(hMap);
      const fz = -fcy;
      mk.resetFrame();
      if (hi === 8) {
        // Ceremonial main inner court: manicured lawns + octagonal dark-marble tiered fountain
        mk.box(fcx - 10, 0.14, fz - 16, fcx + 10, 0.28, fz - 7, C.lawn, M.PAINT, 200, 220, 'b');
        mk.box(fcx - 10, 0.14, fz + 7, fcx + 10, 0.28, fz + 16, C.lawn, M.PAINT, 200, 220, 'b');
        mk.cyl(fcx, 0.14, fz, 5.2, 5.3, 0.78, 8, C.marbleDark, M.MARBLE, 190, 230, true, false);
        mk.cyl(fcx, 0.76, fz, 4.3, 4.3, 0.10, 8, C.poolBlue, M.PAINT, 205, 228, true, false);
        mk.cyl(fcx, 0.84, fz, 0.85, 0.6, 2.3, 8, C.marbleDark, M.MARBLE, 198, 236, true, false);
        mk.cyl(fcx, 2.8, fz, 1.9, 0.55, 0.45, 8, C.marble, M.MARBLE, 205, 240, true, false);
        mk.cyl(fcx, 3.2, fz, 0.35, 0.12, 1.0, 6, C.brass, M.BRASS, 212, 246, true, false);
      } else {
        // South/west garden court: lawn parterres + rectangular blue reflecting pool
        mk.box(fcx - 9, 0.14, fz - 18, fcx + 9, 0.30, fz + 18, C.lawn, M.PAINT, 200, 220, 'b');
        mk.box(fcx - 5.2, 0.18, fz - 11, fcx + 5.2, 0.52, fz + 11, C.marble, M.MARBLE, 198, 232, 'b');
        mk.box(fcx - 4.4, 0.48, fz - 10.2, fcx + 4.4, 0.58, fz + 10.2, C.poolBlue, M.PAINT, 208, 232, 'b');
      }
    }
  }

  // Far LOD: crisp classical cornice + raised WNW rectangular attic crest (NO domes!)
  if (!isNear) {
    extrudeRing(mk, outerS, 0, 3.4, C.creamDark, M.STONE, 176, 216);
    extrudeRing(mk, outerS, H - 0.6, H + 1.1, C.creamTrim, M.STONE, 204, 240);
    const a = outerS[42], b = outerS[43];
    const L = mk.wall(a[0], a[1], b[0], b[1], 0);
    mk.box(L * 0.5 - 12, H, -3.5, L * 0.5 + 12, H + 4.2, 0.9, C.creamTrim, M.STONE, 204, 242, 'b');
    mk.resetFrame();
    return { geo: mk.toGeometry(T), plaques };
  }

  // Helper: draw one tall Neoclassical window with deep hunter-green louvered shutters + Juliet balcony
  const shutteredWin = (um, y0, y1, w, hasBalcony, hasGrille, withShutters = true) => {
    // Dark glass opening
    mk.quad([um - w * 0.5, y0, 0.08], [um + w * 0.5, y0, 0.08], [um + w * 0.5, y1, 0.08], [um - w * 0.5, y1, 0.08], C.glass, M.GLASS, 205, 205, 232, 232);
    // Flanking hunter-green louvered wooden shutters (signature Abdeen Palace look!)
    if (withShutters) {
      const sw = w * 0.34;
      mk.quad([um - w * 0.5 - sw, y0 + 0.04, 0.14], [um - w * 0.5 - 0.02, y0 + 0.04, 0.14], [um - w * 0.5 - 0.02, y1 - 0.04, 0.14], [um - w * 0.5 - sw, y1 - 0.04, 0.14], C.shutterGreen, M.PAINT, 198, 198, 228, 228);
      mk.quad([um + w * 0.5 + 0.02, y0 + 0.04, 0.14], [um + w * 0.5 + sw, y0 + 0.04, 0.14], [um + w * 0.5 + sw, y1 - 0.04, 0.14], [um + w * 0.5 + 0.02, y1 - 0.04, 0.14], C.shutterGreen, M.PAINT, 198, 198, 228, 228);
    }
    // Classical lintel cornice
    if (hasBalcony) {
      mk.box(um - w * 0.72, y1, 0.02, um + w * 0.72, y1 + 0.34, 0.30, C.creamTrim, M.STONE, 200, 238, 'kb');
      mk.box(um - w * 0.76, y0 - 0.28, 0.0, um + w * 0.76, y0, 0.86, C.creamTrim, M.STONE, 196, 234, 'k');
      mk.quad([um - w * 0.74, y0, 0.86], [um + w * 0.74, y0, 0.86], [um + w * 0.74, y0 + 0.88, 0.86], [um - w * 0.74, y0 + 0.88, 0.86], C.cream, M.PLASTER, 198, 198, 234, 234);
    } else if (hasGrille) {
      mk.quad([um - w * 0.5, y0 + 0.12, 0.16], [um + w * 0.5, y0 + 0.12, 0.16], [um + w * 0.5, y0 + 0.26, 0.16], [um - w * 0.5, y0 + 0.26, 0.16], C.iron, M.IRON, 178, 178, 205, 205);
    }
  };

  // Near LOD: Belle-Époque facades
  const addPalaceEdge = (a, b, isInner, edgeIdx) => {
    const L = mk.wall(a[0], a[1], b[0], b[1], 0);
    if (L < 3.0) return;

    // Rusticated limestone base & string course
    mk.box(0, 0, 0, L, 3.3, 0.24, C.creamDark, M.STONE, 174, 218, 'kb');
    mk.box(0, 3.3, 0, L, 3.75, 0.42, C.creamTrim, M.STONE, 200, 238, 'kb');
    // Piano-nobile belt course, dentil cornice & continuous balustrade parapet
    mk.box(0, 8.85, 0, L, 9.22, 0.38, C.creamTrim, M.STONE, 200, 236, 'kb');
    mk.box(0, H - 0.78, 0, L, H + 0.14, 0.68, C.creamTrim, M.STONE, 204, 242, 'kb');
    mk.box(0, H + 0.14, -0.32, L, H + 1.16, 0.24, C.cream, M.PLASTER, 198, 236, 'b');

    const isMainWNW = !isInner && edgeIdx === 42;
    const isEastGarden = !isInner && edgeIdx === 49;
    const bayStep = isInner ? 8.2 : isMainWNW ? 6.6 : 6.4;
    const bays = Math.floor((L - 1.4) / bayStep);
    if (bays >= 1) {
      const maxBays = isInner ? Math.min(bays, 4) : isMainWNW ? Math.min(bays, 16) : Math.min(bays, 9);
      const pitch = (L - 1.4) / maxBays;
      const skipCenter = isMainWNW ? 12.5 : isEastGarden ? 9.5 : 0;

      for (let bi = 0; bi <= maxBays; bi++) {
        const u = 0.7 + bi * pitch;
        if (skipCenter > 0 && Math.abs(u - L * 0.5) < skipCenter - 1.2) continue;
        // Flat Corinthian pilasters + parapet piers
        if (bi === 0 || bi === maxBays || bi % 2 === 0 || isMainWNW) {
          mk.box(u - 0.22, 3.75, 0, u + 0.22, H - 0.78, 0.34, C.creamTrim, M.STONE, 192, 234, 'kb');
          if (!isInner) mk.box(u - 0.30, H + 1.16, -0.34, u + 0.30, H + 1.48, 0.28, C.creamTrim, M.STONE, 204, 240, 'b');
        }
        if (bi < maxBays) {
          const um = u + pitch * 0.5;
          if (skipCenter > 0 && Math.abs(um - L * 0.5) < skipCenter) continue;
          const ww = Math.min(1.6, pitch * 0.30);
          const showShut = isMainWNW || isEastGarden || (!isInner && L >= 18);
          shutteredWin(um, 4.9, 8.1, ww, isMainWNW || isEastGarden, false, showShut);
          shutteredWin(um, 10.0, 12.9, ww, isMainWNW, false, showShut);
          if (!isInner) shutteredWin(um, 0.6, 2.75, ww * 0.94, false, true, showShut);
        }
      }
    }

    // ---- WNW Main Symmetrical Parade Facade (e[42], 115.7 m facing Abdeen Square Park!)
    if (isMainWNW) {
      const um = L * 0.5;
      const aw = 22.0;
      const pd = 3.2;
      // Slightly projecting 3-bay central avant-corps
      mk.box(um - aw * 0.5, 0, 0, um + aw * 0.5, H, pd, C.cream, M.PLASTER, 192, 236, 'kb');
      mk.box(um - aw * 0.52, H - 0.78, 0, um + aw * 0.52, H + 0.24, pd + 0.72, C.creamTrim, M.STONE, 204, 244, 'k');

      // Raised flat-topped rectangular classical attic (NOT triangular!) + gilded Eagle crest + Egyptian flag
      mk.box(um - aw * 0.44, H + 0.24, -1.2, um + aw * 0.44, H + 4.0, pd + 0.25, C.creamTrim, M.STONE, 204, 242, 'k');
      mk.box(um - aw * 0.47, H + 4.0, -1.4, um + aw * 0.47, H + 4.65, pd + 0.58, C.creamTrim, M.STONE, 208, 246, 'k');
      // Gilded royal/Egyptian Eagle medallion crest
      mk.cyl(um, H + 1.4, pd + 0.28, 1.55, 1.55, 0.22, 10, C.brass, M.BRASS, 212, 248, true, false);
      mk.flag(um, H + 9.8, pd - 0.4, 3.6, 2.2);

      // Ground-floor grand mahogany entrance portal + projecting triangular classical porch pediment
      mk.box(um - 4.2, 0, pd, um + 4.2, 0.55, pd + 3.2, C.marble, M.MARBLE, 190, 230, 'kb');
      for (const cx of [-3.4, -1.7, 1.7, 3.4]) {
        mk.cyl(um + cx, 0.55, pd + 2.5, 0.36, 0.32, 6.2, 8, C.creamTrim, M.STONE, 196, 236, false, false);
      }
      mk.box(um - 4.1, 6.75, pd, um + 4.1, 7.55, pd + 3.0, C.creamTrim, M.STONE, 200, 240, 'k');
      mk.tri([um - 4.2, 7.55, pd + 3.05], [um + 4.2, 7.55, pd + 3.05], [um, 9.65, pd + 3.05], C.creamTrim, M.STONE, 206, 206, 246);
      mk.box(um - 2.3, 0.55, pd + 0.04, um + 2.3, 5.6, pd + 0.32, C.mahogany, M.WOOD, 178, 218, 'kb');

      // Upper-floor monumental Palladian/Serlian window with paired Corinthian columns & balustrade balcony
      mk.box(um - 5.2, 7.55, pd, um + 5.2, 8.15, pd + 1.6, C.creamTrim, M.STONE, 198, 238, 'k');
      mk.box(um - 5.0, 8.15, pd + 1.38, um + 5.0, 9.15, pd + 1.6, C.cream, M.PLASTER, 200, 236, 'b');
      mk.box(um - 2.1, 8.4, pd + 0.04, um + 2.1, 13.0, pd + 0.22, C.glass, M.GLASS, 210, 238, 'kb');
      mk.box(um - 4.3, 8.8, pd + 0.04, um - 2.9, 12.2, pd + 0.20, C.glass, M.GLASS, 208, 234, 'kb');
      mk.box(um + 2.9, 8.8, pd + 0.04, um + 4.3, 12.2, pd + 0.20, C.glass, M.GLASS, 208, 234, 'kb');
      for (const cx of [-2.5, 2.5]) {
        mk.cyl(um + cx, 8.15, pd + 0.48, 0.32, 0.28, 5.2, 8, C.creamTrim, M.STONE, 200, 240, false, false);
      }

      // Twin bronze entrance standards + ornate wrought-iron forecourt fence & gatehouse piers
      mk.lantern(um - 4.6, 3.8, pd + 3.0, 0.34);
      mk.lantern(um + 4.6, 3.8, pd + 3.0, 0.34);
      // Forecourt wrought-iron fence + twin pale-stone gatehouse piers (kept within 6.2 m overshoot)
      for (const side of [-1, 1]) {
        mk.box(um + side * 6.5 - 1.2, 0, pd + 4.2, um + side * 6.5 + 1.2, 4.4, pd + 6.0, C.creamTrim, M.STONE, 194, 234, 'kb');
        mk.lantern(um + side * 6.5, 4.85, pd + 5.1, 0.34);
        const fx0 = side < 0 ? 4.0 : um + 8.0;
        const fx1 = side < 0 ? um - 8.0 : L - 4.0;
        mk.box(fx0, 0, pd + 4.8, fx1, 0.9, pd + 5.25, C.creamDark, M.STONE, 184, 218, 'b');
        mk.box(fx0, 0.9, pd + 4.95, fx1, 2.8, pd + 5.10, C.iron, M.IRON, 178, 210, 'b');
      }
      plaques.push(makePlaque(mk, um, 7.15, pd + 3.12, 4.8, 1.0, 'قصر عابدين', 'Abdeen Palace'));
    }

    // ---- East / ESE Royal Garden & Museum Entrance: cantilevered French Belle-Époque wrought-iron & glass marquee
    if (isEastGarden) {
      const um = L * 0.5;
      mk.box(um - 9.0, 0, 0, um + 9.0, 0.45, 5.2, C.marble, M.MARBLE, 188, 228, 'kb');
      // Cantilevered dark wrought-iron & glazed marquee (NO heavy triangular portico!)
      mk.box(um - 8.2, 4.85, 0, um + 8.2, 5.18, 4.8, C.iron, M.IRON, 190, 228, 'k');
      mk.box(um - 7.8, 5.18, 0.25, um + 7.8, 5.38, 4.5, C.glassTeal, M.GLASS, 210, 240, 'kb');
      for (const px of [-7.4, -2.5, 2.5, 7.4]) {
        mk.cyl(um + px, 0.45, 4.3, 0.14, 0.12, 4.4, 6, C.ironDark, M.IRON, 185, 220, false, false);
      }
      mk.box(um - 3.6, 0.45, 0.04, um + 3.6, 4.65, 0.34, C.mahogany, M.WOOD, 176, 216, 'kb');
      mk.lantern(um - 4.8, 3.8, 4.3, 0.32);
      mk.lantern(um + 4.8, 3.8, 4.3, 0.32);
      plaques.push(makePlaque(mk, um, 5.95, 0.38, 4.4, 0.95, 'متاحف قصر عابدين', 'Abdeen Palace Museums'));
    }

    if (!isInner && !isMainWNW && !isEastGarden && L >= 28) {
      mk.lantern(L * 0.5, 4.1, 0.55, 0.28);
    }
  };

  for (let i = 0; i < outerS.length; i++) {
    addPalaceEdge(outerS[i], outerS[(i + 1) % outerS.length], false, i);
  }
  for (let hi = 0; hi < holesS.length; hi++) {
    const hr = holesS[hi];
    if (hr.length >= 12) {
      for (let i = 0; i < hr.length; i++) {
        addPalaceEdge(hr[i], hr[(i + 1) % hr.length], true, -1);
      }
    } else {
      extrudeRing(mk, hr, H - 0.4, H + 0.75, C.creamTrim, M.STONE, 198, 232);
    }
  }

  // Rooftop rectangular clerestory skylights over interior reception halls + one offset service penthouse (NO domes!)
  mk.resetFrame();
  for (const [sx, sz, sw, sd] of [[-48, 22, 18, 10], [-20, -45, 16, 12], [-42, -16, 14, 10]]) {
    mk.box(sx - sw * 0.5, H, sz - sd * 0.5, sx + sw * 0.5, H + 0.85, sz + sd * 0.5, C.creamTrim, M.STONE, 198, 236, 'b');
    mk.box(sx - sw * 0.44, H + 0.85, sz - sd * 0.44, sx + sw * 0.44, H + 2.1, sz + sd * 0.44, C.glassTeal, M.GLASS, 210, 242, 'b');
    mk.box(sx - sw * 0.46, H + 2.1, sz - sd * 0.46, sx + sw * 0.46, H + 2.35, sz + sd * 0.46, C.iron, M.IRON, 192, 230, 'b');
  }
  mk.box(-56, H, 68, -42, H + 3.2, 80, C.cream, M.PLASTER, 196, 234, 'b');
  mk.box(-56.3, H + 3.2, 67.7, -41.7, H + 3.6, 80.3, C.creamTrim, M.STONE, 202, 238, 'b');

  return { geo: mk.toGeometry(T), plaques };
}

// ============================================================================
// 2. Museum of Islamic Art (BL[3587]) & Dar Al-Kutub (BL[3576]) — Neo-Mamluk
// ============================================================================

function buildNeoMamlukWing(meta, T, isNear, opts) {
  const mk = new Mk(T);
  const H = meta.h;
  const plaques = [];
  const outerS = meta.localOuterScene;
  const { portalEdge, sharedEdges, mashrabiyaEdges, plaqueAr, plaqueEn, skylightCenter, hasCentralPavilion } = opts;

  mk.uq = 1;
  // Pale buff Cairo limestone ashlar (NO loud striped ablaq walls!)
  extrudeRing(mk, outerS, 0, H, C.buff, M.STONE, 182, 230);
  mk.capMapPoly(meta.localOuterMap, [], H, C.roofGravel, M.STONE, 224);

  if (!isNear) {
    extrudeRing(mk, outerS, 0, 3.0, C.buffDark, M.STONE, 174, 214);
    extrudeRing(mk, outerS, H - 0.7, H + 1.4, C.buffTrim, M.STONE, 202, 238);
    if (hasCentralPavilion) {
      const a = outerS[portalEdge], b = outerS[(portalEdge + 1) % outerS.length];
      const L = mk.wall(a[0], a[1], b[0], b[1], 0);
      mk.box(L * 0.5 - 8.5, H, -8.5, L * 0.5 + 8.5, H + 4.8, 1.4, C.buffTrim, M.STONE, 204, 242, 'b');
    }
    mk.resetFrame();
    return { geo: mk.toGeometry(T), plaques };
  }

  for (let i = 0; i < outerS.length; i++) {
    const a = outerS[i], b = outerS[(i + 1) % outerS.length];
    const L = mk.wall(a[0], a[1], b[0], b[1], 0);
    if (L < 1.5 || sharedEdges.has(i)) continue;

    // Ground limestone plinth, upper frieze, cornice & stepped Mamluk shurfat crenellations
    mk.box(0, 0, 0, L, 2.8, 0.28, C.buffDark, M.STONE, 174, 216, 'kb');
    mk.box(0, 2.8, 0, L, 3.25, 0.42, C.buffTrim, M.STONE, 198, 236, 'kb');
    mk.box(0, H - 1.5, 0, L, H + 0.15, 0.64, C.buffTrim, M.STONE, 202, 240, 'kb');
    mk.box(0, H + 0.15, -0.32, L, H + 0.95, 0.26, C.buff, M.STONE, 198, 234, 'b');

    const nm = Math.min(30, Math.floor((L - 0.8) / 2.6));
    for (let mi = 0; mi < nm; mi++) {
      const um = 0.4 + (mi + 0.5) * ((L - 0.8) / Math.max(1, nm));
      mk.box(um - 0.62, H + 0.95, -0.18, um + 0.62, H + 1.52, 0.22, C.buffTrim, M.STONE, 204, 238, 'b');
      mk.box(um - 0.32, H + 1.52, -0.18, um + 0.32, H + 2.08, 0.22, C.buffTrim, M.STONE, 208, 242, 'b');
    }

    const isPortal = i === portalEdge;
    const isMash = mashrabiyaEdges && mashrabiyaEdges.has(i);
    const bayCount = Math.max(1, Math.min(10, Math.floor((L - 2.0) / 8.8)));
    const bayW = (L - 2.0) / bayCount;

    for (let bi = 0; bi <= bayCount; bi++) {
      const u = 1.0 + bi * bayW;
      if (!isPortal || Math.abs(u - L * 0.5) > 8.6) {
        mk.box(u - 0.42, 3.25, 0, u + 0.42, H - 1.5, 0.42, C.buffTrim, M.STONE, 190, 234, 'kb');
      }
      if (bi >= bayCount) continue;

      const um = u + bayW * 0.5;
      if (isPortal && Math.abs(um - L * 0.5) < (hasCentralPavilion ? 8.8 : 5.4)) continue;

      // Ground floor: tall rectangular recessed dark glass window with iron grid bar
      const gw = Math.min(2.6, bayW * 0.40);
      mk.box(um - gw * 0.5, 4.4, 0.03, um + gw * 0.5, 9.6, 0.16, C.glass, M.GLASS, 204, 230, 'kb');
      mk.box(um - gw * 0.56, 9.6, 0.03, um + gw * 0.56, 10.1, 0.34, C.ablaqSubtle, M.ABLAQ, 196, 234, 'kb');
      mk.box(um - gw * 0.04, 4.4, 0.14, um + gw * 0.04, 9.6, 0.22, C.iron, M.IRON, 178, 208, 'kb');

      if (isMash) {
        // North visitor courtyard: carved dark wooden projecting mashrabiya bay
        mk.box(um - 1.55, 11.4, 0.04, um + 1.55, 17.6, 1.15, C.wood, M.WOOD, 184, 226, 'kb');
        mk.box(um - 1.65, 17.6, 0.04, um + 1.65, 18.0, 1.38, C.mahogany, M.WOOD, 178, 218, 'kb');
      } else {
        // Iconic Neo-Mamluk PAIRED (twin) arched upper gallery windows + colonnette + muqarnas sill + oculus!
        mk.box(um - 1.85, 11.3, 0.02, um + 1.85, 11.95, 0.68, C.buffTrim, M.STONE, 194, 234, 'k');
        // Left & right dark arched glass bays
        mk.box(um - 1.45, 12.0, 0.04, um - 0.18, 17.4, 0.18, C.glass, M.GLASS, 206, 236, 'kb');
        mk.box(um + 0.18, 12.0, 0.04, um + 1.45, 17.4, 0.18, C.glass, M.GLASS, 206, 236, 'kb');
        // Slender central marble colonnette dividing twin windows
        mk.cyl(um, 12.0, 0.20, 0.14, 0.13, 5.4, 6, C.marble, M.MARBLE, 200, 240, false, false);
        // Subtle ablaq arch hood frame
        mk.box(um - 1.65, 17.4, 0.03, um + 1.65, 18.15, 0.40, C.ablaqSubtle, M.ABLAQ, 196, 236, 'kb');
        // Circular carved oculus/rosette medallion above each twin-window pair
        mk.cyl(um, 19.3, 0.24, 0.72, 0.72, 0.16, 10, C.glass, M.GLASS, 204, 234, true, false);
        mk.cyl(um, 19.3, 0.18, 0.92, 0.92, 0.10, 10, C.buffTrim, M.STONE, 200, 238, true, false);
      }
    }

    // Grand central 3-story carved Neo-Mamluk pishtaq portal pavilion (on Port Said St ESE e[0]!)
    if (isPortal) {
      const um = L * 0.5;
      if (hasCentralPavilion) {
        const pw = 16.5, pd = 2.4, pH = H + 4.8;
        // Raised rectangular central pavilion block rising ~4.8 m taller than wings (NO domes, NO towers!)
        mk.box(um - pw * 0.5, 0, -9.0, um + pw * 0.5, pH, pd, C.buff, M.STONE, 192, 236, 'b');
        mk.box(um - pw * 0.52, pH - 0.8, -9.2, um + pw * 0.52, pH + 0.35, pd + 0.65, C.buffTrim, M.STONE, 206, 244, 'k');
        // Stepped shurfat cresting atop central pavilion
        for (let ci = -3; ci <= 3; ci++) {
          const uc = um + ci * 2.2;
          mk.box(uc - 0.6, pH + 0.35, pd - 0.1, uc + 0.6, pH + 1.0, pd + 0.25, C.buffTrim, M.STONE, 206, 240, 'b');
          mk.box(uc - 0.32, pH + 1.0, pd - 0.1, uc + 0.32, pH + 1.55, pd + 0.25, C.buffTrim, M.STONE, 210, 244, 'b');
        }
        // Subtle ablaq recessed entrance portal surround & arched niche
        mk.box(um - 4.4, 0, pd, um + 4.4, 13.8, pd + 0.42, C.ablaqSubtle, M.ABLAQ, 192, 232, 'kb');
        mk.box(um - 2.6, 0.4, pd + 0.22, um + 2.6, 6.8, pd + 0.52, C.mahogany, M.WOOD, 176, 214, 'kb');
        mk.box(um - 2.6, 7.6, pd + 0.22, um + 2.6, 12.6, pd + 0.50, C.glass, M.GLASS, 206, 236, 'kb');
        // Third (attic) tier triple pointed-arch loggia!
        for (const ox of [-3.4, 0, 3.4]) {
          mk.box(um + ox - 1.15, H - 0.6, pd + 0.04, um + ox + 1.15, H + 3.2, pd + 0.24, C.glass, M.GLASS, 208, 238, 'kb');
          mk.box(um + ox - 1.3, H + 3.2, pd + 0.04, um + ox + 1.3, H + 3.65, pd + 0.40, C.buffTrim, M.STONE, 204, 242, 'kb');
        }
        mk.box(um - pw * 0.56, 0, pd, um + pw * 0.56, 0.55, pd + 1.8, C.marble, M.MARBLE, 190, 230, 'kb');
        mk.lantern(um - 4.2, 4.4, pd + 0.72, 0.34);
        mk.lantern(um + 4.2, 4.4, pd + 0.72, 0.34);
        plaques.push(makePlaque(mk, um, 7.25, pd + 0.62, 5.0, 1.05, plaqueAr, plaqueEn));
      } else {
        // Secondary sculpted Bab El-Khalq Square portal (Dar Al-Kutub)
        const pw = 9.6, pd = 1.6;
        mk.box(um - pw * 0.5, 0, 0, um + pw * 0.5, H + 1.8, pd, C.buffTrim, M.STONE, 194, 236, 'kb');
        mk.box(um - 3.0, 0.3, pd - 0.15, um + 3.0, 11.4, pd + 0.22, C.ablaqSubtle, M.ABLAQ, 192, 232, 'kb');
        mk.box(um - 1.9, 0.3, pd + 0.04, um + 1.9, 5.8, pd + 0.30, C.mahogany, M.WOOD, 176, 214, 'kb');
        mk.box(um - 1.9, 6.8, pd + 0.04, um + 1.9, 10.6, pd + 0.26, C.glass, M.GLASS, 206, 236, 'kb');
        mk.lantern(um - 3.2, 4.2, pd + 0.48, 0.30);
        mk.lantern(um + 3.2, 4.2, pd + 0.48, 0.30);
        plaques.push(makePlaque(mk, um, 6.35, pd + 0.38, 4.4, 0.95, plaqueAr, plaqueEn));
      }
    }
  }

  // Rooftop gallery skylight monitors
  mk.resetFrame();
  const [sx, sz] = skylightCenter;
  mk.box(sx - 7.0, H, sz - 5.0, sx + 7.0, H + 0.95, sz + 5.0, C.buffTrim, M.STONE, 198, 236, 'b');
  mk.box(sx - 6.0, H + 0.95, sz - 4.0, sx + 6.0, H + 2.3, sz + 4.0, C.glassTeal, M.GLASS, 212, 242, 'b');
  mk.box(sx - 6.2, H + 2.3, sz - 4.2, sx + 6.2, H + 2.65, sz + 4.2, C.iron, M.IRON, 192, 230, 'b');

  return { geo: mk.toGeometry(T), plaques };
}

function buildMia(meta, T, isNear) {
  // e[0] faces Port Said St (ESE, 93.2 m) — grand 3-story Neo-Mamluk pishtaq portal pavilion!
  return buildNeoMamlukWing(meta, T, isNear, {
    portalEdge: 0,
    sharedEdges: new Set([3, 4, 5, 6]),
    mashrabiyaEdges: new Set([1, 2]),
    plaqueAr: 'متحف الفن الإسلامي',
    plaqueEn: 'Museum of Islamic Art',
    skylightCenter: [4.5, -14.0],
    hasCentralPavilion: true,
  });
}

function buildDarAlKutub(meta, T, isNear) {
  // e[8] faces Bab El-Khalq Square (north/west); e[3..6] touch MIA
  return buildNeoMamlukWing(meta, T, isNear, {
    portalEdge: 8,
    sharedEdges: new Set([3, 4, 5, 6]),
    mashrabiyaEdges: new Set(),
    plaqueAr: 'دار الكتب المصرية',
    plaqueEn: 'Egyptian National Library',
    skylightCenter: [-4.0, 4.0],
    hasCentralPavilion: false,
  });
}

// ============================================================================
// 3. Maspero Radio & TV Building / ERTU (BL[9] horizontal ribbon drum + BL[8] brise-soleil tower + 40 m mast)
// ============================================================================

function buildMasperoPodium(meta, T, isNear) {
  const mk = new Mk(T);
  const H = meta.h;
  const plaques = [];
  const outerS = meta.localOuterScene;

  // Enable iconic golden-amber night floodlighting across Maspero's curved ribbons!
  mk.uq = 0;
  extrudeRing(mk, outerS, 0, H, C.concrete, M.PLASTER, 184, 232);
  mk.capMapPoly(meta.localOuterMap, [], H, C.concreteDark, M.STONE, 224);

  if (!isNear) {
    extrudeRing(mk, outerS, 0, 5.2, C.concreteDark, M.STONE, 176, 214);
    extrudeRing(mk, outerS, H - 1.2, H + 1.4, C.concreteRib, M.STONE, 206, 240);
    return { geo: mk.toGeometry(T), plaques };
  }

  // Strongly HORIZONTAL modernist spandrel ribbons wrapping the curved Nile Corniche drum (NO vertical fins!)
  for (let i = 0; i < outerS.length; i++) {
    const a = outerS[i], b = outerS[(i + 1) % outerS.length];
    const L = mk.wall(a[0], a[1], b[0], b[1], 0);
    if (L < 0.8) continue;

    // Dark recessed colonnaded / piloti ground floor
    mk.box(0, 0, 0, L, 4.8, 0.16, C.glass, M.GLASS, 186, 218, 'kb');
    if (L >= 6.0) {
      const np = Math.max(1, Math.min(12, Math.floor(L / 9.0)));
      for (let pi = 0; pi <= np; pi++) {
        const up = (pi * L) / np;
        mk.box(up - 0.35, 0, 0, up + 0.35, 5.0, 0.52, C.concreteRib, M.STONE, 192, 230, 'kb');
      }
    }
    // 7 wrap-around pale off-white horizontal concrete spandrels alternating with dark recessed window ribbons!
    const bands = 7;
    const bh = (H - 5.2) / bands;
    for (let fl = 0; fl < bands; fl++) {
      const y0 = 5.0 + fl * bh;
      mk.box(0, y0, 0, L, y0 + bh * 0.44, 0.68, C.concreteRib, M.STONE, 200, 240, 'kb');
      mk.box(0, y0 + bh * 0.44, 0.04, L, y0 + bh, 0.20, C.glassTeal, M.GLASS, 208, 234, 'kb');
    }
    // Thin overhanging modernist cornice slab
    mk.box(0, H - 0.4, 0, L, H + 0.65, 1.05, C.concreteRib, M.STONE, 208, 244, 'kb');

    // Wide cantilevered horizontal modernist entrance marquee on Corniche El-Nil (e[0])
    if (i === 0) {
      const um = L * 0.46;
      mk.box(um - 20, 0, 0, um + 20, 0.48, 8.8, C.marble, M.MARBLE, 188, 228, 'kb');
      mk.box(um - 19, 5.2, 0, um + 19, 6.45, 7.8, C.concreteRib, M.STONE, 204, 244, 'k');
      mk.box(um - 19.3, 6.45, 0, um + 19.3, 6.85, 8.2, C.iron, M.IRON, 194, 232, 'k');
      for (const px of [-14, -4.6, 4.6, 14]) {
        mk.cyl(um + px, 0.48, 6.6, 0.30, 0.26, 4.72, 8, C.iron, M.IRON, 188, 228, false, false);
      }
      mk.lantern(um - 13, 4.2, 7.0, 0.34);
      mk.lantern(um, 4.2, 7.0, 0.36);
      mk.lantern(um + 13, 4.2, 7.0, 0.34);
      plaques.push(makePlaque(mk, um, 5.85, 7.95, 5.6, 1.05, 'ماسبيرو - الإذاعة والتلفزيون', 'Maspero Radio & TV Building'));
    }
    if (i === 19) {
      mk.lantern(L * 0.33, 4.3, 0.72, 0.30);
      mk.lantern(L * 0.66, 4.3, 0.72, 0.30);
    }
  }

  // Stepped-in darker blue-gray glazed rooftop terrace/gallery + satellite uplink dishes + Egyptian flag (NO tall fake drum!)
  mk.resetFrame();
  mk.cyl(-22, H, 12, 19, 19, 3.2, 18, C.glassTeal, M.GLASS, 206, 236, true, false);
  mk.cyl(-22, H + 3.2, 12, 20.2, 20.2, 0.65, 18, C.concreteRib, M.STONE, 208, 244, true, false);
  for (const [dx, dz, rad] of [[46, -34, 4.2], [58, -22, 3.6], [-46, 24, 3.2]]) {
    mk.cyl(dx, H, dz, 0.42, 0.32, 3.0, 6, C.iron, M.IRON, 188, 224, false, false);
    mk.cyl(dx, H + 2.6, dz, 1.1, rad, 1.2, 10, C.spireWhite, M.PAINT, 212, 246, true, false);
  }
  mk.flag(-42, H + 10.5, 4, 3.2, 2.0);

  return { geo: mk.toGeometry(T), plaques };
}

function buildMasperoTower(meta, T, isNear) {
  const mk = new Mk(T);
  const H = meta.h;
  const plaques = [];
  const outerS = meta.localOuterScene;

  mk.uq = 0; // Rich golden-amber architectural floodlighting at night
  extrudeRing(mk, outerS, 0, H, C.concrete, M.PLASTER, 186, 234);
  mk.capMapPoly(meta.localOuterMap, [], H, C.concreteDark, M.STONE, 228);

  const p = meta.localOuterScene;
  const sx = p.reduce((s, v) => s + v[0], 0) / p.length;
  const sz = p.reduce((s, v) => s + v[1], 0) / p.length;

  const addPenthouseAndLatticeMast = (fullDetail) => {
    mk.resetFrame();
    // Recessed dark blue-gray glazed rooftop penthouse + thin cantilevered slab
    const inner = p.map(([x, z]) => [sx + (x - sx) * 0.76, sz + (z - sz) * 0.76]);
    const innerMap = inner.map(([x, z]) => [x, -z]);
    const slab = p.map(([x, z]) => [sx + (x - sx) * 0.84, sz + (z - sz) * 0.84]);
    const slabMap = slab.map(([x, z]) => [x, -z]);
    extrudeRing(mk, inner, H, H + 5.4, C.glassTeal, M.GLASS, 206, 238);
    mk.capMapPoly(innerMap, [], H + 5.4, C.concreteDark, M.STONE, 230);
    extrudeRing(mk, slab, H + 5.4, H + 6.1, C.concreteRib, M.STONE, 208, 244);
    mk.capMapPoly(slabMap, [], H + 6.1, C.concreteDark, M.STONE, 232);

    // Iconic ~40 m tall tapered open steel lattice broadcast tower + microwave dishes + red-white spire!
    const yBase = H + 6.1;
    const yLat = yBase + 27.0;
    const bR = 4.6, tR = 1.45;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    if (fullDetail) {
      for (let k = 0; k < 4; k++) {
        const c0 = corners[k], c1 = corners[(k + 1) % 4];
        // Main tapered corner leg
        mk.strut([sx + c0[0] * bR, yBase, sz + c0[1] * bR], [sx + c0[0] * tR, yLat, sz + c0[1] * tR], 0.24, C.iron, M.IRON);
        // Horizontal bracing tiers + diagonal X-braces
        const tiers = 4;
        for (let ti = 0; ti < tiers; ti++) {
          const t0 = ti / tiers, t1 = (ti + 1) / tiers;
          const r0 = bR + (tR - bR) * t0, r1 = bR + (tR - bR) * t1;
          const y0 = yBase + (yLat - yBase) * t0, y1 = yBase + (yLat - yBase) * t1;
          mk.strut([sx + c0[0] * r1, y1, sz + c0[1] * r1], [sx + c1[0] * r1, y1, sz + c1[1] * r1], 0.14, C.iron, M.IRON);
          mk.strut([sx + c0[0] * r0, y0, sz + c0[1] * r0], [sx + c1[0] * r1, y1, sz + c1[1] * r1], 0.10, C.ironDark, M.IRON);
        }
      }
      // Staggered white circular microwave drum dishes
      const dishes = [
        [3.8, yBase + 8.5, 0], [-3.8, yBase + 10.5, 1.8], [0, yBase + 15.0, 3.0],
        [2.9, yBase + 19.5, -2.1], [-2.8, yBase + 22.0, -1.6], [2.2, yBase + 25.0, 1.4],
      ];
      for (const [dx, dy, dz] of dishes) {
        mk.cyl(sx + dx, dy, sz + dz, 1.35, 1.35, 0.52, 8, C.spireWhite, M.PAINT, 210, 244, true, true);
      }
      // Red aviation beacons along mast
      mk.cyl(sx, yBase + 13.5, sz, 0.45, 0.45, 0.7, 6, C.beacon, M.LANTERN, 255, 255, true, false);
      mk.cyl(sx, yLat - 0.5, sz, 0.5, 0.5, 0.8, 6, C.beacon, M.LANTERN, 255, 255, true, false);
    } else {
      mk.cyl(sx, yBase, sz, bR * 0.72, tR * 0.9, 27.0, 6, C.iron, M.IRON, 196, 234, true, false);
    }

    // Thick red-and-white striped cylindrical broadcast spire (133..146 m) + top red aviation beacon!
    for (let si = 0; si < 5; si++) {
      const col = si % 2 === 0 ? C.spireRed : C.spireWhite;
      mk.cyl(sx, yLat + si * 2.5, sz, 0.88 - si * 0.08, 0.80 - si * 0.08, 2.5, 8, col, M.PAINT, 210, 244, si === 4, false);
    }
    mk.cyl(sx, yLat + 12.5, sz, 0.58, 0.58, 1.1, 8, C.beacon, M.LANTERN, 255, 255, true, false);
  };

  if (!isNear) {
    addPenthouseAndLatticeMast(false);
    return { geo: mk.toGeometry(T), plaques };
  }

  // Broad faces (76 m): dense concrete brise-soleil egg-crate grid! Narrow end walls (22 m): solid shear walls + 1 stairwell strip!
  for (let i = 0; i < outerS.length; i++) {
    const a = outerS[i], b = outerS[(i + 1) % outerS.length];
    const L = mk.wall(a[0], a[1], b[0], b[1], 0);
    const isBroad = L > 40;

    if (isBroad) {
      const floors = 16;
      const y0 = 33.4;
      const fh = (H - y0 - 1.2) / floors;
      for (let fl = 0; fl < floors; fl++) {
        const yb = y0 + fl * fh;
        mk.box(0.4, yb + 0.15, 0.04, L - 0.4, yb + fh - 0.72, 0.18, C.glassTeal, M.GLASS, 206, 234, 'kb');
        mk.box(0, yb + fh - 0.72, 0, L, yb + fh + 0.12, 0.62, C.concreteRib, M.STONE, 200, 240, 'kb');
      }
      const finCount = 22;
      for (let fi = 0; fi <= finCount; fi++) {
        const uf = 0.25 + (fi * (L - 0.5)) / finCount;
        const fw = fi === 0 || fi === finCount ? 0.78 : 0.22;
        mk.box(uf - fw, 32.8, 0, uf + fw, H + 0.6, 0.76, C.concreteRib, M.STONE, 198, 240, 'kb');
      }
    } else {
      // Narrow end shear walls: solid cream-beige concrete pierced by one narrow vertical stairwell window strip
      const um = L * 0.5;
      mk.box(0, 32.8, 0, L, H + 0.6, 0.22, C.concrete, M.PLASTER, 196, 236, 'kb');
      mk.box(um - 1.2, 34.0, 0.20, um + 1.2, H - 1.8, 0.34, C.glassTeal, M.GLASS, 206, 234, 'kb');
      for (let fl = 0; fl < 14; fl++) {
        const ym = 34.0 + fl * ((H - 35.8) / 14);
        mk.box(um - 1.3, ym, 0.20, um + 1.3, ym + 0.45, 0.42, C.concreteRib, M.STONE, 200, 238, 'kb');
      }
    }
    mk.box(0, H - 0.9, 0, L, H + 1.1, 0.88, C.concreteRib, M.STONE, 208, 244, 'kb');
  }

  addPenthouseAndLatticeMast(true);
  return { geo: mk.toGeometry(T), plaques };
}

// ============================================================================
// Public headless geometry builder
// ============================================================================

export function buildCivicGeos(prepData, T) {
  const data = prepData || prepCivic({});
  const abdeenFar = buildAbdeen(data.abdeen, T, false);
  const abdeenNear = buildAbdeen(data.abdeen, T, true);
  const miaFar = buildMia(data.mia, T, false);
  const miaNear = buildMia(data.mia, T, true);
  const dakFar = buildDarAlKutub(data.darAlKutub, T, false);
  const dakNear = buildDarAlKutub(data.darAlKutub, T, true);
  const podFar = buildMasperoPodium(data.masperoPodium, T, false);
  const podNear = buildMasperoPodium(data.masperoPodium, T, true);
  const twrFar = buildMasperoTower(data.masperoTower, T, false);
  const twrNear = buildMasperoTower(data.masperoTower, T, true);

  return {
    abdeen: { meta: data.abdeen, far: abdeenFar.geo, near: abdeenNear.geo, plaques: abdeenNear.plaques },
    mia: { meta: data.mia, far: miaFar.geo, near: miaNear.geo, plaques: miaNear.plaques },
    darAlKutub: { meta: data.darAlKutub, far: dakFar.geo, near: dakNear.geo, plaques: dakNear.plaques },
    masperoPodium: { meta: data.masperoPodium, far: podFar.geo, near: podNear.geo, plaques: podNear.plaques },
    masperoTower: { meta: data.masperoTower, far: twrFar.geo, near: twrNear.geo, plaques: twrNear.plaques },
  };
}

// ============================================================================
// Bilingual bronze plaque CanvasTexture helper
// ============================================================================

function createPlaqueMesh(T, desc, origin, userData) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  if (!g) return null;

  g.fillStyle = '#241b12';
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#c59d52';
  g.lineWidth = 6;
  g.strokeRect(8, 8, 496, 112);
  g.strokeStyle = '#7e622d';
  g.lineWidth = 2;
  g.strokeRect(16, 16, 480, 96);

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#f2d99b';
  g.font = '700 34px Alexandria,Tahoma,sans-serif';
  g.direction = 'rtl';
  g.fillText(desc.ar, 256, 48);
  g.direction = 'ltr';
  g.fillStyle = '#e8dcc0';
  g.font = '600 22px Alexandria,Georgia,serif';
  g.fillText(desc.en, 256, 88);

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;

  const mat = new T.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new T.Color(0xffd28a),
    emissiveIntensity: 0.05,
    roughness: 0.68,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const geo = new T.PlaneGeometry(desc.width, desc.height);
  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(origin[0] + desc.pos[0], origin[1] + desc.pos[1], origin[2] + desc.pos[2]);
  mesh.rotation.y = Math.atan2(desc.normal[0], desc.normal[2]);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.renderOrder = 22;
  mesh.visible = false;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  mesh.userData.name = userData.name;
  mesh.userData.info = userData.info;
  return { mesh, mat, tex, geo };
}

// ============================================================================
// Main browser initialization
// ============================================================================

export async function initCivic(w, getMarks, prepData) {
  const { T, S, U, cam, phone, mons, gy, dirty } = w;
  while (!getMarks || !getMarks()) {
    await new Promise((r) => setTimeout(r, 120));
  }
  const { mat } = getMarks();
  const data = prepData || prepCivic({ BL: w.BL });
  const built = buildCivicGeos(data, T);

  const items = [];
  const decalRecords = [];
  const meshes = [];

  for (const key of ['abdeen', 'mia', 'darAlKutub', 'masperoPodium', 'masperoTower']) {
    const entry = built[key];
    const m = entry.meta;
    const g0 = typeof gy === 'function' ? gy(m.cx, m.cy) : 0;
    const origin = [m.cx, g0, -m.cy];
    const ud = { name: m.name, info: m.info };

    const farMesh = new T.Mesh(entry.far, mat);
    farMesh.position.set(origin[0], origin[1], origin[2]);
    farMesh.castShadow = true;
    farMesh.receiveShadow = true;
    farMesh.renderOrder = 21;
    farMesh.userData.name = ud.name;
    farMesh.userData.info = ud.info;
    farMesh.matrixAutoUpdate = false;
    farMesh.updateMatrix();
    S.add(farMesh);
    if (mons) mons.push(farMesh);

    const nearMesh = new T.Mesh(entry.near, mat);
    nearMesh.position.set(origin[0], origin[1], origin[2]);
    nearMesh.castShadow = true;
    nearMesh.receiveShadow = true;
    nearMesh.renderOrder = 21;
    nearMesh.userData.name = ud.name;
    nearMesh.userData.info = ud.info;
    nearMesh.visible = false;
    nearMesh.matrixAutoUpdate = false;
    nearMesh.updateMatrix();
    S.add(nearMesh);
    if (mons) mons.push(nearMesh);

    meshes.push(farMesh, nearMesh);

    const decals = [];
    for (const desc of entry.plaques || []) {
      const rec = createPlaqueMesh(T, desc, origin, ud);
      if (rec) {
        S.add(rec.mesh);
        decals.push(rec.mesh);
        decalRecords.push(rec);
        meshes.push(rec.mesh);
      }
    }

    items.push({
      x: origin[0],
      z: origin[2],
      r: m.r,
      far: farMesh,
      near: nearMesh,
      decals,
      isNear: false,
    });
  }

  const NR = phone ? 400 : 680;
  const HYS = 30;
  const NR_IN = NR - HYS * 0.5;
  const NR_OUT = NR + HYS * 0.5;
  const DECAL_D = NR * 0.78;
  let lastNight = -1;

  const frame = () => {
    const p = cam.position;
    let changed = false;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const dx = p.x - it.x;
      const dz = p.z - it.z;
      const dy = p.y > 60 ? (p.y - 60) * 0.8 : 0;
      const d = Math.hypot(dx, dz, dy) - it.r;
      const nextNear = it.isNear ? d < NR_OUT : d < NR_IN;
      if (nextNear !== it.isNear) {
        it.isNear = nextNear;
        it.near.visible = nextNear;
        it.far.visible = !nextNear;
        changed = true;
      }
      const showDecal = it.isNear && d < DECAL_D;
      for (let k = 0; k < it.decals.length; k++) {
        if (it.decals[k].visible !== showDecal) {
          it.decals[k].visible = showDecal;
          changed = true;
        }
      }
    }
    const nt = U?.uNight?.value || 0;
    if (Math.abs(nt - lastNight) > 0.005) {
      lastNight = nt;
      const em = 0.04 + nt * 0.48;
      for (let i = 0; i < decalRecords.length; i++) {
        decalRecords[i].mat.emissiveIntensity = em;
      }
    }
    if (changed && typeof dirty === 'function') dirty();
  };

  const dispose = () => {
    for (const it of items) {
      S.remove(it.far);
      S.remove(it.near);
      it.far.geometry.dispose();
      it.near.geometry.dispose();
      if (mons) {
        let idx = mons.indexOf(it.far);
        if (idx >= 0) mons.splice(idx, 1);
        idx = mons.indexOf(it.near);
        if (idx >= 0) mons.splice(idx, 1);
      }
    }
    for (const rec of decalRecords) {
      S.remove(rec.mesh);
      rec.geo.dispose();
      rec.mat.dispose();
      rec.tex.dispose();
    }
  };

  frame();
  if (typeof dirty === 'function') dirty();
  return { frame, meshes, items, dispose };
}
