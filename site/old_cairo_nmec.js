// Old / Coptic Cairo & National Museum of Egyptian Civilisation (NMEC) Cluster — Photo-faithful Architecture:
//   - The Hanging Church / El-Muallaqa (fill_b21[2])
//   - Babylon Fortress — Southern Roman Tower Ruin (fill_b21[189])
//   - Church of St. George / Mar Girgis Byzantine Rotunda + Campanile (fill_b21[205])
//   - The Coptic Museum (Main Wing fill_b21[73] + South Wing fill_b21[492])
//   - Saints Sergius & Bacchus / Abu Serga (fill_b21[267])
//   - Church of Saint Barbara (fill_b21[206])
//   - Ben Ezra Synagogue (fill_b21[545])
//   - National Museum of Egyptian Civilisation / NMEC (fill_b26[11249], 6 courtyard holes; suppresses fill_b26[7361])
//
// Self-contained ES module:
// - Zero top-level bare imports (pure headless `buildOldCairoGeos` usable in Node tests).
// - Reuses landmarks.js's shared `marks.mat` (zero new building shader compiles; uses M.PAINT=21 for lawns/pools).
// - Exports `filterOldCairo(list)` for async interception inside app.js's `addBuildings(list)`.
// - Emits `m=14` warm lanterns at `y <= 9 m` automatically picked up by light.js.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const OSM_PARTS = {
  hangingChurch: {
    name: 'The Hanging Church',
    h: 16.1,
    cx: -1067.3,
    cy: -4854.1,
    tol: 14,
    minVerts: 24,
    rings: [[
      [-1062.0,-4828.7],[-1071.7,-4820.6],[-1075.2,-4824.6],[-1093.4,-4808.4],[-1099.8,-4833.4],[-1101.3,-4841.4],
      [-1099.6,-4842.8],[-1101.7,-4845.8],[-1095.5,-4850.7],[-1094.5,-4850.1],[-1089.5,-4855.1],[-1087.9,-4853.9],
      [-1082.4,-4858.8],[-1081.6,-4858.4],[-1073.7,-4866.3],[-1068.5,-4861.4],[-1065.5,-4864.5],[-1061.9,-4865.5],
      [-1058.4,-4864.7],[-1055.9,-4862.3],[-1051.6,-4866.5],[-1054.2,-4870.0],[-1055.4,-4873.0],[-1055.3,-4876.3],
      [-1053.9,-4879.2],[-1051.3,-4881.2],[-1048.2,-4882.0],[-1045.0,-4881.4],[-1038.0,-4875.0],[-1034.6,-4877.6],
      [-1012.1,-4852.1],[-1050.2,-4816.4],[-1058.6,-4825.4],[-1058.7,-4825.3],
    ]],
  },
  romanTower: {
    name: 'Roman Tower',
    h: 3.2,
    cx: -1069.9,
    cy: -4776.5,
    tol: 8,
    minVerts: 14,
    maxVerts: 26,
    rings: [[
      [-1084.3,-4782.4],[-1081.9,-4785.2],[-1078.4,-4788.2],[-1073.7,-4790.2],[-1070.2,-4790.3],
      [-1066.9,-4789.6],[-1061.1,-4786.1],[-1059.0,-4783.4],[-1057.6,-4780.3],[-1057.0,-4777.0],
      [-1057.2,-4773.6],[-1058.1,-4770.3],[-1059.8,-4767.4],[-1062.2,-4764.9],[-1067.7,-4762.1],
      [-1071.7,-4761.6],[-1077.9,-4763.2],[-1081.7,-4765.9],[-1085.0,-4771.1],[-1085.7,-4777.4],
    ]],
  },
  stGeorge: {
    name: 'Church of St. George (Mar Girgis)',
    h: 26.2,
    cx: -1060.0,
    cy: -4723.3,
    tol: 8,
    minVerts: 12,
    maxVerts: 22,
    rings: [[
      [-1062.2,-4709.5],[-1068.4,-4712.0],[-1071.6,-4715.2],[-1074.1,-4721.4],[-1074.0,-4725.9],
      [-1071.3,-4732.0],[-1068.0,-4735.1],[-1061.6,-4737.3],[-1057.1,-4737.1],[-1052.9,-4735.4],
      [-1048.1,-4730.6],[-1046.1,-4724.2],[-1046.6,-4719.7],[-1048.4,-4715.6],[-1051.5,-4712.3],
      [-1057.7,-4709.6],
    ]],
  },
  copticMuseumMain: {
    name: 'The Coptic Museum',
    h: 12.5,
    cx: -1001.4,
    cy: -4775.5,
    tol: 10,
    minVerts: 5,
    maxVerts: 10,
    rings: [[
      [-1024.8,-4786.7],[-1004.5,-4805.5],[-977.6,-4776.7],[-997.4,-4758.2],[-1002.0,-4763.1],[-1002.4,-4762.8],
    ]],
  },
  copticMuseumSouth: {
    name: 'The Coptic Museum',
    h: 11.0,
    cx: -1022.1,
    cy: -4816.6,
    tol: 8,
    minVerts: 9,
    maxVerts: 16,
    rings: [[
      [-1012.6,-4819.2],[-1021.1,-4811.1],[-1022.4,-4811.6],[-1023.3,-4810.1],[-1022.8,-4809.5],
      [-1032.2,-4800.6],[-1038.6,-4807.2],[-1021.2,-4823.7],[-1023.2,-4825.9],[-1017.9,-4830.9],
      [-1013.3,-4826.1],[-1016.4,-4823.2],
    ]],
  },
  abuSerga: {
    name: 'Cavern Church, and The Martyrs Sergius and Bacchus',
    h: 9.1,
    cx: -997.6,
    cy: -4737.8,
    tol: 8,
    maxVerts: 8,
    rings: [[
      [-1013.8,-4734.6],[-992.8,-4753.7],[-981.4,-4741.3],[-1002.5,-4721.7],
    ]],
  },
  stBarbara: {
    name: 'Church of Saint Barbara',
    h: 11.0,
    cx: -938.5,
    cy: -4757.9,
    tol: 8,
    maxVerts: 8,
    rings: [[
      [-940.7,-4740.2],[-956.0,-4757.1],[-936.7,-4775.5],[-920.8,-4758.9],
    ]],
  },
  benEzra: {
    name: 'Ben Ezra Synagogue',
    h: 9.9,
    cx: -967.1,
    cy: -4790.2,
    tol: 8,
    minVerts: 6,
    maxVerts: 12,
    rings: [[
      [-966.1,-4782.4],[-969.0,-4785.5],[-970.5,-4784.1],[-974.0,-4787.9],
      [-972.8,-4789.0],[-974.7,-4791.1],[-959.2,-4805.3],[-950.9,-4796.2],
    ]],
  },
  nmec: {
    name: 'National Museum of Egyptian Civilisation',
    h: 20.0,
    cx: 716.4,
    cy: -4548.5,
    tol: 16,
    minVerts: 60,
    rings: [
      [[624.5,-4449.9],[617.5,-4450.9],[617.1,-4448.1],[611.0,-4449.0],[612.0,-4456.2],[618.1,-4455.3],[617.8,-4452.9],[624.9,-4451.9],[639.9,-4558.1],[693.0,-4550.7],[703.4,-4575.7],[686.9,-4582.8],[687.7,-4584.7],[685.2,-4585.8],[691.7,-4600.9],[689.8,-4601.7],[695.6,-4615.2],[688.8,-4618.1],[689.6,-4620.0],[687.8,-4620.8],[689.9,-4625.5],[684.6,-4627.8],[689.2,-4638.4],[694.4,-4636.1],[697.7,-4643.6],[699.6,-4642.8],[700.3,-4644.4],[723.1,-4634.7],[722.4,-4633.1],[724.3,-4632.2],[721.1,-4624.8],[724.5,-4623.4],[724.0,-4622.2],[720.6,-4623.6],[719.6,-4621.3],[726.1,-4618.5],[725.6,-4617.4],[719.1,-4620.2],[717.9,-4617.3],[734.0,-4610.4],[735.2,-4613.3],[728.2,-4616.3],[728.9,-4617.8],[735.8,-4614.8],[736.7,-4616.8],[732.9,-4618.4],[733.4,-4619.7],[738.4,-4617.5],[739.3,-4619.6],[755.9,-4612.5],[755.1,-4610.7],[756.9,-4609.9],[750.0,-4593.7],[748.0,-4594.6],[741.6,-4579.6],[739.0,-4580.7],[732.5,-4565.5],[730.3,-4566.5],[729.5,-4564.6],[714.6,-4570.9],[704.9,-4549.0],[744.9,-4543.4],[745.2,-4547.9],[752.5,-4546.9],[752.2,-4542.4],[774.1,-4539.3],[770.9,-4516.6],[776.9,-4515.8],[775.9,-4510.5],[786.0,-4509.1],[785.7,-4507.2],[788.8,-4506.8],[781.1,-4452.3],[778.5,-4452.7],[778.2,-4450.6],[771.3,-4451.5],[768.9,-4434.8],[775.9,-4433.9],[775.5,-4431.6],[778.1,-4431.2],[775.8,-4414.9],[772.7,-4415.3],[772.4,-4413.0],[756.4,-4415.2],[754.9,-4404.4],[620.7,-4423.3],[621.1,-4426.4],[604.5,-4428.5],[604.8,-4430.9],[621.5,-4428.8]],
      [[720.1,-4500.4],[736.7,-4498.1],[738.5,-4511.5],[722.0,-4513.8]],
      [[663.2,-4499.1],[659.4,-4499.6],[657.1,-4483.0],[660.9,-4482.5]],
      [[715.5,-4492.0],[713.2,-4475.5],[716.6,-4475.0],[716.2,-4472.1],[732.7,-4469.8],[733.6,-4476.1],[729.4,-4476.7],[731.5,-4491.8],[735.7,-4491.2],[736.2,-4494.5],[719.6,-4496.8],[718.9,-4491.6]],
      [[654.2,-4461.8],[652.3,-4448.2],[665.7,-4446.3],[667.6,-4460.0]],
      [[728.2,-4437.6],[732.2,-4466.5],[715.7,-4468.8],[713.6,-4453.6],[699.7,-4455.5],[697.8,-4441.9]],
      [[692.3,-4459.6],[688.0,-4460.2],[687.6,-4457.2],[681.1,-4458.1],[681.6,-4461.1],[676.3,-4461.9],[675.9,-4458.8],[671.3,-4459.5],[669.4,-4445.8],[674.3,-4445.1],[675.0,-4449.9],[689.8,-4447.8],[689.1,-4443.0],[694.2,-4442.3],[696.1,-4456.0],[691.8,-4456.6]],
    ],
  },
  nmecOverlap: {
    name: '',
    h: 13.5,
    cx: 613.1,
    cy: -4448.8,
    tol: 6,
    maxVerts: 12,
    suppressOnly: true,
    rings: [[
      [603.1,-4451.6],[611.2,-4451.2],[610.9,-4448.9],[617.1,-4448.1],[617.6,-4450.8],
      [622.2,-4450.2],[622.0,-4445.8],[612.3,-4444.2],[601.7,-4448.8],
    ]],
  },
};

export const LANDMARK_INFO = {
  hangingChurch: {
    name: 'The Hanging Church',
    info: 'Saint Virgin Mary’s Coptic Orthodox Church (El-Muallaqa), suspended above the southern gate of Babylon Fortress. Footprint mapped; west Neo-Fatimid street gatehouse, 29-step stair, twin octagonal white belfries with hemispherical cupolas, dark timber mashrabiya porch gallery, and three parallel Noah’s Ark pitched nave roofs modelled.',
  },
  romanTower: {
    name: 'Babylon Fortress Roman Tower',
    info: 'Monumental cylindrical bastion built under Emperor Trajan (early 2nd century CE) guarding the Nile-canal gate of Babylon Fortress. Footprint mapped; alternating limestone ashlar and terracotta Roman brick opus mixtum courses, recessed arched embrasures, and open-topped hollow ruined crown modelled.',
  },
  stGeorge: {
    name: 'Church of St. George (Mar Girgis)',
    info: 'Greek Orthodox cylindrical Byzantine rotunda rising atop Babylon Fortress’s northern Roman tower. Footprint and height mapped; opus mixtum brick bastion base, sweeping western staircase, honey-limestone pilastered drum, flanking 3-tier square campanile, windowed clerestory drum, smooth cream-ochre dome, and Greek Orthodox cross modelled.',
  },
  copticMuseum: {
    name: 'The Coptic Museum',
    info: 'Founded in 1908 inside the walls of Babylon Fortress, housing the world’s largest collection of Coptic art. Twin wings mapped; honey-limestone facades, carved projecting dark timber mashrabiya bays, arched loggias, and sculpted entrance portal modelled.',
  },
  abuSerga: {
    name: 'Saints Sergius & Bacchus (Abu Serga)',
    info: '4th-century Coptic basilica built above the crypt said to have sheltered the Holy Family. Footprint mapped; stone-and-plaster nave, clerestory arches, 3-aisle dark timber pitched roofs, and twin eastern sanctuary domes modelled.',
  },
  stBarbara: {
    name: 'Church of Saint Barbara',
    info: 'Historic 4th–5th century Old Cairo Coptic basilica. Footprint mapped; 3-aisle dark timber pitched roofs, triple eastern sanctuary domes, arched clerestory, and warm stone facades modelled.',
  },
  benEzra: {
    name: 'Ben Ezra Synagogue',
    info: 'Historic synagogue in Coptic Cairo, famed for the medieval Cairo Geniza archive. Footprint mapped; ochre-cream stone walls, round-arched clerestory, and basilica roof modelled.',
  },
  nmec: {
    name: 'National Museum of Egyptian Civilisation',
    info: 'Monumental cultural museum in Fustat overlooking Ain El-Sira Lake, designed by El-Ghazali Kosseiba and home to the Royal Mummies Hall. Footprint and six landscaped courtyards mapped; temple-pylon sandstone monoliths with vertical window slits, stepped glass-and-stone pyramid skylights glowing gold at night, barrel-vault glass skybridge, reflecting pools, and stepped lakefront terraces modelled.',
  },
};

// Material IDs matching landmarks.js `marks.mat` (+32 sets `uq=true`)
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
  white: [144, 140, 132],
  cream: [134, 128, 116],
  honey: [136, 124, 102],
  honeyDark: [112, 100, 82],
  honeyTrim: [146, 134, 112],
  stone: [126, 118, 104],
  stoneDark: [96, 89, 78],
  stoneTrim: [138, 130, 116],
  brick: [136, 98, 80],
  sandstone: [134, 124, 106],
  sandDark: [108, 99, 85],
  marble: [128, 125, 118],
  paving: [122, 118, 110],
  wood: [118, 88, 62],
  woodDark: [84, 62, 44],
  brass: [150, 132, 92],
  iron: [66, 70, 74],
  glass: [90, 98, 108],
  glassSky: [104, 118, 130],
  roofTimber: [84, 72, 62],
  lawn: [44, 78, 32],
  poolBlue: [28, 72, 106],
  lantern: [255, 202, 118],
  goldGlow: [255, 198, 102],
};

// ---- 2D polygon & capture helpers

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

const captured = Object.create(null);
const listeners = [];

function parseRingsFromBL(b) {
  return b[4].map((r) => {
    const pts = [];
    for (let i = 0; i < r.length; i += 2) pts.push([r[i] / 10, r[i + 1] / 10]);
    return pts;
  });
}

export function filterOldCairo(list) {
  if (!Array.isArray(list) || !list.length) return 0;
  let matched = 0;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (!b || !b[4] || !b[4][0]) continue;
    const r0 = b[4][0];
    const nv = r0.length / 2;
    let sx = 0, sy = 0;
    for (let k = 0; k < r0.length; k += 2) { sx += r0[k]; sy += r0[k + 1]; }
    const cx = sx / nv / 10, cy = sy / nv / 10;

    const inOld = cx > -1160 && cx < -880 && cy > -4930 && cy < -4660;
    const inNmec = cx > 580 && cx < 820 && cy > -4680 && cy < -4380;
    if (!inOld && !inNmec) continue;

    // Suppress clipping un-named satellite fragments inside NMEC's southern atrium envelope & NW entrance
    if (inNmec && !b[2]) {
      if ((cx >= 680 && cx <= 815 && cy >= -4648 && cy <= -4572) || (cx >= 600 && cx <= 630 && cy >= -4465 && cy <= -4440)) {
        b[5] = 9;
        matched++;
        continue;
      }
    }

    for (const key in OSM_PARTS) {
      const p = OSM_PARTS[key];
      if (Math.hypot(cx - p.cx, cy - p.cy) > p.tol) continue;
      if (p.minVerts && nv < p.minVerts) continue;
      if (p.maxVerts && nv > p.maxVerts) continue;
      b[5] = 9;
      matched++;
      if (!p.suppressOnly && !captured[key]) {
        captured[key] = {
          h: b[0] > 0 ? b[0] / 10 : p.h,
          rings: parseRingsFromBL(b),
        };
      }
      break;
    }
  }
  if (matched > 0) {
    for (const fn of listeners) fn();
  }
  return matched;
}

function buildMetaFromPart(key, infoKey, label) {
  const p = OSM_PARTS[key];
  const cap = captured[key];
  const rawRings = cap ? cap.rings : p.rings;
  const h = cap ? cap.h : p.h;
  const outer = ensureCCW(rawRings[0]);
  const holes = rawRings.slice(1).map((hr) => ensureCW(hr));
  const [cx, cy] = ringCentroid(outer);
  const localOuterMap = outer.map(([x, y]) => [x - cx, y - cy]);
  const localHolesMap = holes.map((hr) => hr.map(([x, y]) => [x - cx, y - cy]));
  const localOuterScene = localOuterMap.map(([x, y]) => [x, -y]);
  const localHolesScene = localHolesMap.map((hr) => hr.map(([x, y]) => [x, -y]));
  let r = 0;
  for (const [lx, lz] of localOuterScene) r = Math.max(r, Math.hypot(lx, lz));

  return {
    key,
    name: label || LANDMARK_INFO[infoKey].name,
    info: LANDMARK_INFO[infoKey].info,
    h,
    cx,
    cy,
    r,
    outer,
    holes,
    localOuterMap,
    localHolesMap,
    localOuterScene,
    localHolesScene,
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

  // Tapered rectangular frustum / pylon (authentic battered Egyptian temple-pylon walls!)
  frustum(cx, y0, cz, wx0, wz0, wx1, wz1, h, rgb, matId, aoB = 188, aoT = 236, capT = true) {
    const y1 = y0 + h;
    const b0 = [cx - wx0 * 0.5, y0, cz + wz0 * 0.5], b1 = [cx + wx0 * 0.5, y0, cz + wz0 * 0.5];
    const b2 = [cx + wx0 * 0.5, y0, cz - wz0 * 0.5], b3 = [cx - wx0 * 0.5, y0, cz - wz0 * 0.5];
    const t0 = [cx - wx1 * 0.5, y1, cz + wz1 * 0.5], t1 = [cx + wx1 * 0.5, y1, cz + wz1 * 0.5];
    const t2 = [cx + wx1 * 0.5, y1, cz - wz1 * 0.5], t3 = [cx - wx1 * 0.5, y1, cz - wz1 * 0.5];
    this.quad(b0, b1, t1, t0, rgb, matId, aoB, aoB, aoT, aoT);
    this.quad(b1, b2, t2, t1, rgb, matId, aoB, aoB, aoT, aoT);
    this.quad(b2, b3, t3, t2, rgb, matId, aoB, aoB, aoT, aoT);
    this.quad(b3, b0, t0, t3, rgb, matId, aoB, aoB, aoT, aoT);
    if (capT) this.quad(t0, t1, t2, t3, rgb, matId, aoT, aoT, aoT, aoT);
  }

  // Outward-facing or inward-facing cylinder wall
  cyl(cx, y0, cz, r0, r1, h, segs, rgb, matId, aoB = 185, aoT = 235, capT = false, capB = false, inward = false) {
    const y1 = y0 + h;
    const slope = (r0 - r1) / (h || 1);
    const sgn = inward ? -1 : 1;
    const o = this.p.length / 3;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      this.v(cx + ca * r0, y0, cz + sa * r0, ca * sgn, slope * sgn, sa * sgn, rgb, matId, aoB);
      this.v(cx + ca * r1, y1, cz + sa * r1, ca * sgn, slope * sgn, sa * sgn, rgb, matId, aoT);
    }
    for (let i = 0; i < segs; i++) {
      const j = o + i * 2;
      if (inward) this.i.push(j, j + 3, j + 1, j, j + 2, j + 3);
      else this.i.push(j, j + 1, j + 3, j, j + 3, j + 2);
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

  // Hollow cylindrical ring top cap (for ruined open Roman tower crown!)
  annulus(cx, y, cz, rIn, rOut, segs, rgb, matId, ao = 212) {
    const o = this.p.length / 3;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      this.v(cx + ca * rIn, y, cz + sa * rIn, 0, 1, 0, rgb, matId, ao);
      this.v(cx + ca * rOut, y, cz + sa * rOut, 0, 1, 0, rgb, matId, ao);
    }
    for (let i = 0; i < segs; i++) {
      const j = o + i * 2;
      this.i.push(j, j + 3, j + 1, j, j + 2, j + 3);
    }
  }

  lathe(cx, cz, profile, segs, rgb, matId, ribAmp = 0, ribCount = 0) {
    const rows = profile.length;
    const grid = [];
    for (let j = 0; j < rows; j++) {
      const [rBase, y, ao = 232] = profile[j];
      const t = j / Math.max(1, rows - 1);
      const env = Math.sin(t * Math.PI);
      const row = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU;
        const rib = ribAmp > 0 && ribCount > 0 ? 1 + ribAmp * Math.cos(a * ribCount) * env : 1;
        const r = Math.max(0.002, rBase * rib);
        row.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, ao]);
      }
      grid.push(row);
    }
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < segs; i++) {
        const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i];
        this.quad([a[0], a[1], a[2]], [b[0], b[1], b[2]], [c[0], c[1], c[2]], [d[0], d[1], d[2]], rgb, matId, a[3], b[3], c[3], d[3]);
      }
    }
  }

  cross(cx, yBase, cz, h = 2.0, col = C.brass) {
    const arm = h * 0.56;
    const t = Math.max(0.08, h * 0.08);
    this.box(cx - t, yBase, cz - t, cx + t, yBase + h, cz + t, col, M.BRASS, 210, 248, 'b');
    this.box(cx - arm * 0.5, yBase + h * 0.62, cz - t, cx + arm * 0.5, yBase + h * 0.62 + t * 1.8, cz + t, col, M.BRASS, 210, 248);
  }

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

  // Tapered strut between two 3D points (in current frame) using a thin oriented quad-prism
  strut(a, b, r, rgb, matId) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const l = Math.hypot(dx, dy, dz) || 1;
    const ux = Math.abs(dy / l) < 0.9 ? 0 : 1;
    const uy = Math.abs(dy / l) < 0.9 ? 1 : 0;
    let px = dy * 0 - dz * uy, py = dz * ux - dx * 0, pz = dx * uy - dy * ux;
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

// Three parallel dark timber "Noah's Ark" pitched gable basilica roofs (wider taller central nave + 2 side aisles)
function addTripleAisleRoof(mk, meta, yBase, height, domeCount = 2) {
  const pts = meta.localOuterScene;
  let bestL = 0, ax = 0, az = 0, bx = 0, bz = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L > bestL) { bestL = L; ax = a[0]; az = a[1]; bx = b[0]; bz = b[1]; }
  }
  const dx = (bx - ax) / (bestL || 1), dz = (bz - az) / (bestL || 1);
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const [x, z] of pts) {
    const u = x * dx + z * dz, v = -x * dz + z * dx;
    if (u < u0) u0 = u; if (u > u1) u1 = u;
    if (v < v0) v0 = v; if (v > v1) v1 = v;
  }
  const len = (u1 - u0) * 0.64;
  const fullW = Math.min(18.0, (v1 - v0) * 0.56);
  const cu = (u0 + u1) * 0.5, cv = (v0 + v1) * 0.5;
  mk.resetFrame();
  mk.ox = cu * dx - cv * dz;
  mk.oz = cu * dz + cv * dx;
  mk.tx = dx; mk.tz = dz;
  mk.nx = -dz; mk.nz = dx;

  const drawGable = (vc, wid, hWall, hPeak) => {
    const x0 = -len * 0.5, x1 = len * 0.5, z0 = vc - wid * 0.5, z1 = vc + wid * 0.5;
    mk.box(x0, yBase, z0, x1, yBase + hWall, z1, C.cream, M.PLASTER, 194, 230, 'b');
    const yr = yBase + hWall, yp = yBase + hPeak;
    mk.quad([x0, yr, z1 + 0.3], [x1, yr, z1 + 0.3], [x1, yp, vc], [x0, yp, vc], C.roofTimber, M.WOOD, 192, 192, 228, 228);
    mk.quad([x1, yr, z0 - 0.3], [x0, yr, z0 - 0.3], [x0, yp, vc], [x1, yp, vc], C.roofTimber, M.WOOD, 192, 192, 228, 228);
    mk.tri([x0, yr, z0], [x0, yr, z1], [x0, yp, vc], C.cream, M.PLASTER, 198, 198, 234);
    mk.tri([x1, yr, z1], [x1, yr, z0], [x1, yp, vc], C.cream, M.PLASTER, 198, 198, 234);
  };

  // Central taller wider nave + 2 narrower flanking aisle roofs
  drawGable(0, fullW * 0.44, height * 0.52, height * 1.15);
  drawGable(-fullW * 0.36, fullW * 0.28, height * 0.22, height * 0.72);
  drawGable(fullW * 0.36, fullW * 0.28, height * 0.22, height * 0.72);

  for (let di = 0; di < domeCount; di++) {
    const dv = domeCount === 1 ? 0 : (di - (domeCount - 1) * 0.5) * 4.4;
    const dr = 1.85;
    const du = len * 0.5 + dr * 0.55;
    mk.cyl(du, yBase, dv, dr, dr * 0.96, 1.4, 10, C.white, M.PLASTER, 198, 236, false, false);
    mk.lathe(du, dv, [[dr, yBase + 1.4, 220], [dr * 0.85, yBase + 2.3, 232], [dr * 0.45, yBase + 3.0, 242], [0.06, yBase + 3.4, 248]], 10, C.white, M.PLASTER);
    mk.cross(du, yBase + 3.35, dv, 1.2);
  }
}

// ============================================================================
// 1. The Hanging Church (El-Muallaqa) — Octagonal Belfries, Timber Porch, Gatehouse & Noah's Ark Roofs
// ============================================================================

function buildHangingChurch(meta, T, isNear) {
  const mk = new Mk(T);
  const H = meta.h;
  const plaques = [];
  const outerS = meta.localOuterScene;

  mk.uq = 1;
  extrudeRing(mk, outerS, 0, 4.6, C.stone, M.STONE, 176, 218);
  extrudeRing(mk, outerS, 4.6, H, C.white, M.PLASTER, 194, 238);
  mk.capMapPoly(meta.localOuterMap, [], H, C.roofTimber, M.WOOD, 218);

  // Iconic twin symmetrical bell towers: SQUARE cream base -> OCTAGONAL arched belfry -> smooth HEMISPHERICAL dome cupola!
  const addOctagonalBelfries = (detail) => {
    const a = outerS[30], b = outerS[31];
    const L = mk.wall(a[0], a[1], b[0], b[1], 0);
    for (const u of [L * 0.34, L * 0.66]) {
      // Square cream base rising from facade
      mk.box(u - 2.35, H, -3.4, u + 2.35, H + 4.8, 1.3, C.white, M.PLASTER, 198, 238, 'b');
      mk.box(u - 2.55, H + 4.8, -3.6, u + 2.55, H + 5.35, 1.5, C.stoneTrim, M.STONE, 204, 242, 'b');
      // Octagonal (8-sided) cream stone belfry tier with dark arched openings
      const tz = -1.05;
      mk.cyl(u, H + 5.35, tz, 1.95, 1.90, 4.2, 8, C.white, M.PLASTER, 200, 240, true, false);
      if (detail) {
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * TAU + TAU / 16;
          const bx = u + Math.cos(ang) * 1.88, bz = tz + Math.sin(ang) * 1.88;
          mk.box(bx - 0.32, H + 6.0, bz - 0.32, bx + 0.32, H + 8.6, bz + 0.32, C.iron, M.IRON, 170, 200, 'b');
        }
      }
      mk.cyl(u, H + 9.55, tz, 2.08, 2.08, 0.48, 8, C.stoneTrim, M.STONE, 204, 242, true, false);
      // Smooth rounded hemispherical cream-stone cupola dome (NOT pointed pyramid!) + gilded Coptic cross
      mk.lathe(u, tz, [
        [1.82, H + 10.03, 222], [1.72, H + 10.85, 232], [1.38, H + 11.6, 240],
        [0.82, H + 12.15, 246], [0.08, H + 12.4, 250],
      ], detail ? 14 : 8, C.white, M.PLASTER);
      mk.cross(u, H + 12.35, tz, 1.9);
    }
    // Curved/stepped central gable pediment linking the twin towers with central cross
    mk.box(L * 0.38, H, -2.0, L * 0.62, H + 2.6, 0.85, C.white, M.PLASTER, 200, 238, 'b');
    mk.tri([L * 0.38, H + 2.6, 0.85], [L * 0.62, H + 2.6, 0.85], [L * 0.5, H + 4.4, 0.85], C.white, M.PLASTER, 204, 204, 244);
    mk.cross(L * 0.5, H + 4.35, 0.65, 1.65);
    return L;
  };

  if (!isNear) {
    addOctagonalBelfries(false);
    addTripleAisleRoof(mk, meta, H, 3.8, 0);
    return { geo: mk.toGeometry(T), plaques };
  }

  for (let i = 0; i < outerS.length; i++) {
    const a = outerS[i], b = outerS[(i + 1) % outerS.length];
    const L = mk.wall(a[0], a[1], b[0], b[1], 0);
    if (L < 2.0) continue;
    mk.box(0, 4.3, 0, L, 4.75, 0.32, C.brick, M.BRICK, 186, 224, 'kb');
    mk.box(0, H - 0.45, 0, L, H + 0.72, 0.40, C.stoneTrim, M.STONE, 200, 238, 'kb');
    if (L >= 10) {
      const nw = Math.min(7, Math.floor((L - 2) / 5.6));
      for (let wi = 0; wi < nw; wi++) {
        const uw = (L * (wi + 1)) / (nw + 1);
        mk.box(uw - 0.68, 8.0, 0.04, uw + 0.68, 12.2, 0.20, C.glass, M.GLASS, 206, 234, 'kb');
        mk.box(uw - 0.78, 12.2, 0.04, uw + 0.78, 12.55, 0.34, C.stoneTrim, M.STONE, 198, 236, 'kb');
      }
    }
  }

  // Facade e[30]: Iconic dark brown carved timber mashrabiya porch gallery + projecting wooden eave cornice + 29-step stair
  const Lmain = addOctagonalBelfries(true);
  const a = outerS[30], b = outerS[31];
  mk.wall(a[0], a[1], b[0], b[1], 0);
  const um = Lmain * 0.5;
  // Dark brown carved timber mashrabiya porch spanning between the twin towers
  mk.box(um - 11.2, 8.8, 0.02, um + 11.2, 13.6, 1.35, C.wood, M.WOOD, 186, 224, 'kb');
  mk.box(um - 11.8, 13.6, 0.02, um + 11.8, 14.25, 1.95, C.woodDark, M.WOOD, 180, 218, 'k');
  // Stepped wide ceremonial staircase ascending to elevated church porch
  for (let st = 0; st < 4; st++) {
    mk.box(um - 6.8, st * 0.45, 0, um + 6.8, (st + 1) * 0.45, 3.8 - st * 0.75, C.stoneTrim, M.STONE, 188 + st * 4, 228, 'kb');
  }
  mk.box(um - 2.6, 1.8, 0.2, um + 2.6, 6.2, 0.58, C.woodDark, M.WOOD, 178, 216, 'kb');
  mk.lantern(um - 4.4, 4.6, 1.4, 0.32);
  mk.lantern(um + 4.4, 4.6, 1.4, 0.32);
  mk.lantern(um - 13.0, 4.4, 0.8, 0.28);
  mk.lantern(um + 13.0, 4.4, 0.8, 0.28);
  plaques.push(makePlaque(mk, um, 7.3, 0.72, 4.6, 1.0, 'الكنيسة المعلقة', 'The Hanging Church'));

  // West street Neo-Fatimid carved golden-buff gatehouse on Mari Gerges St (e[3], ~25.8 m)
  const gA = outerS[3], gB = outerS[4];
  const Lg = mk.wall(gA[0], gA[1], gB[0], gB[1], 0);
  const ug = Lg * 0.5;
  mk.box(ug - 6.5, 0, 0, ug + 6.5, 9.8, 1.6, C.honey, M.STONE, 190, 232, 'kb');
  mk.box(ug - 2.4, 0, 1.35, ug + 2.4, 6.4, 1.82, C.woodDark, M.WOOD, 176, 216, 'kb');
  mk.box(ug - 6.7, 9.8, 0, ug + 6.7, 10.6, 1.88, C.honeyTrim, M.STONE, 200, 240, 'k');
  mk.cross(ug, 10.6, 1.1, 1.8);
  mk.lantern(ug - 3.6, 4.2, 1.9, 0.30);
  mk.lantern(ug + 3.6, 4.2, 1.9, 0.30);

  // Three parallel dark timber "Noah's Ark" basilica roofs!
  addTripleAisleRoof(mk, meta, H, 4.2, 3);
  return { geo: mk.toGeometry(T), plaques };
}

// ============================================================================
// 2. Babylon Fortress — Southern Roman Tower Ruin (OPEN HOLLOW CROWN!)
// ============================================================================

function buildRomanTower(meta, T, isNear) {
  const mk = new Mk(T);
  const rad = meta.r * 0.96;
  const rIn = rad * 0.78;
  const H = 10.6;
  const plaques = [];
  const segs = isNear ? 22 : 12;

  mk.uq = 1;
  mk.resetFrame();
  // Bold alternating opus mixtum courses: pale buff limestone & deep reddish-terracotta fired Roman brick
  const courses = [
    [0, 2.2, C.stone, M.STONE],
    [2.2, 3.2, C.brick, M.BRICK],
    [3.2, 5.4, C.stone, M.STONE],
    [5.4, 6.4, C.brick, M.BRICK],
    [6.4, 8.5, C.stone, M.STONE],
    [8.5, H, C.brick, M.BRICK],
  ];
  for (const [y0, y1, rgb, mat] of courses) {
    const r0 = y0 < 0.1 ? rad * 1.03 : rad;
    // Outer face
    mk.cyl(0, y0, 0, r0, rad, y1 - y0, segs, rgb, mat, 182 + y0 * 3, 224 + y0 * 2, false, false, false);
    // Inner hollow face (revealing open sunken Roman interior court!)
    mk.cyl(0, y0, 0, rIn, rIn, y1 - y0, segs, C.stoneDark, M.STONE, 160, 198, false, false, true);
  }
  // Hollow wall rim annulus + sunken interior paved floor
  mk.annulus(0, H, 0, rIn, rad, segs, C.brick, M.BRICK, 212);
  mk.cyl(0, 0.25, 0, rIn + 0.05, rIn + 0.05, 0.15, segs, C.paving, M.PAVING, 175, 206, true, false);

  // Irregularly broken/stepped ruined masonry blocks around the open top crown
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * TAU;
    const hVar = 0.6 + ((k * 7) % 3) * 0.55;
    const bx = Math.cos(ang) * ((rIn + rad) * 0.5);
    const bz = Math.sin(ang) * ((rIn + rad) * 0.5);
    mk.box(bx - 1.5, H, bz - 1.5, bx + 1.5, H + hVar, bz + 1.5, k % 2 ? C.stone : C.brick, k % 2 ? M.STONE : M.BRICK, 192, 226, 'b');
  }

  if (isNear) {
    // Stacked tiers of recessed Roman arched embrasure openings + brick voussoir headers + heritage uplights
    for (let k = 0; k < 10; k++) {
      const ang = (k / 10) * TAU;
      const ex = Math.cos(ang) * (rad + 0.06), ez = Math.sin(ang) * (rad + 0.06);
      mk.wall(ex - Math.sin(ang), ez + Math.cos(ang), ex + Math.sin(ang), ez - Math.cos(ang), 0);
      mk.box(0.5, 4.0, -0.22, 1.5, 7.6, 0.16, C.stoneDark, M.STONE, 148, 178, 'kb');
      mk.box(0.35, 7.6, -0.1, 1.65, 8.15, 0.26, C.brick, M.BRICK, 188, 220, 'kb');
      if (k % 2 === 0) mk.lantern(1.0, 2.2, 0.36, 0.28);
    }
    mk.wall(-rad - 0.2, -2.5, -rad - 0.2, 2.5, 0);
    plaques.push(makePlaque(mk, 2.5, 3.2, 0.45, 4.4, 0.95, 'حصن بابليون - البرج الروماني', 'Babylon Fortress Roman Tower'));
  }

  mk.resetFrame();
  return { geo: mk.toGeometry(T), plaques };
}

// ============================================================================
// 3. Church of St. George / Mar Girgis — Honey Limestone Rotunda + 3-Tier Square Campanile + Cream-Ochre Dome
// ============================================================================

function buildStGeorge(meta, T, isNear) {
  const mk = new Mk(T);
  const rad = meta.r * 0.97;
  const plaques = [];
  const segs = isNear ? 22 : 12;

  mk.uq = 1;
  mk.resetFrame();
  // Lower Roman opus mixtum bastion base (0..10.2 m)
  mk.cyl(0, 0, 0, rad * 1.03, rad, 3.0, segs, C.stone, M.STONE, 178, 218);
  mk.cyl(0, 3.0, 0, rad, rad, 1.1, segs, C.brick, M.BRICK, 185, 224);
  mk.cyl(0, 4.1, 0, rad, rad, 3.3, segs, C.stone, M.STONE, 186, 226);
  mk.cyl(0, 7.4, 0, rad, rad, 1.1, segs, C.brick, M.BRICK, 190, 228);
  mk.cyl(0, 8.5, 0, rad, rad, 1.7, segs, C.honeyTrim, M.STONE, 198, 236, true, false);

  // Upper warm honey-cream limestone rotunda (10.2..18.4 m)
  const rDrum = rad * 0.90;
  mk.cyl(0, 10.2, 0, rDrum, rDrum, 8.2, segs, C.honey, M.STONE, 196, 238, true, false);
  mk.cyl(0, 18.4, 0, rDrum + 0.55, rDrum + 0.55, 0.85, segs, C.honeyTrim, M.STONE, 204, 242, true, false);

  // Recessed narrower windowed clerestory drum (19.25..22.6 m)
  const rCler = rDrum * 0.62;
  mk.cyl(0, 19.25, 0, rCler, rCler, 3.35, segs, C.honey, M.STONE, 202, 240, true, false);
  mk.cyl(0, 22.6, 0, rCler + 0.35, rCler + 0.35, 0.55, segs, C.honeyTrim, M.STONE, 208, 244, true, false);

  // Smooth cream-ochre hemispherical Byzantine dome (NO lead-gray, NO tall lantern cupola!)
  mk.lathe(0, 0, [
    [rCler * 0.98, 23.15, 222], [rCler * 0.90, 24.8, 232], [rCler * 0.72, 26.4, 240],
    [rCler * 0.44, 27.6, 246], [0.18, 28.25, 250],
  ], segs, C.honeyTrim, M.STONE, isNear ? 0.015 : 0, 16);
  // Compact sculpted finial pedestal + ornate Greek Orthodox cross directly at apex
  mk.cyl(0, 28.2, 0, 0.55, 0.36, 1.1, 8, C.honeyTrim, M.STONE, 210, 246, true, false);
  mk.cross(0, 29.3, 0, 2.5);

  // Flanking 3-tier square honey-limestone classical campanile (bell tower) on SSE side!
  const bx = rad * 0.35, bz = rad * 0.92;
  mk.box(bx - 2.6, 0, bz - 2.6, bx + 2.6, 14.5, bz + 2.6, C.honey, M.STONE, 192, 232, 'b');
  mk.box(bx - 2.85, 14.5, bz - 2.85, bx + 2.85, 15.1, bz + 2.85, C.honeyTrim, M.STONE, 202, 240, 'b');
  mk.box(bx - 2.2, 15.1, bz - 2.2, bx + 2.2, 20.6, bz + 2.2, C.honey, M.STONE, 198, 236, 'b');
  mk.box(bx - 2.45, 20.6, bz - 2.45, bx + 2.45, 21.15, bz + 2.45, C.honeyTrim, M.STONE, 204, 242, 'b');
  mk.box(bx - 1.75, 21.15, bz - 1.75, bx + 1.75, 25.4, bz + 1.75, C.honey, M.STONE, 202, 240, 'b');
  if (isNear) {
    // Arched belfry louver openings on upper campanile tiers
    for (const [dx, dz] of [[0, 1.78], [0, -1.78], [1.78, 0], [-1.78, 0]]) {
      mk.box(bx + dx - 0.55, 21.8, bz + dz - 0.55, bx + dx + 0.55, 24.4, bz + dz + 0.55, C.iron, M.IRON, 174, 206, 'b');
    }
  }
  mk.lathe(bx, bz, [[1.7, 25.4, 222], [1.35, 26.2, 234], [0.7, 26.9, 244], [0.08, 27.3, 248]], 8, C.honeyTrim, M.STONE);
  mk.cross(bx, 27.25, bz, 1.7);

  if (isNear) {
    // Engaged classical pilasters, tall narrow round-arched stained-glass windows & upper oculus medallions
    for (let k = 0; k < 16; k++) {
      const ang = (k / 16) * TAU;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const px = ca * rDrum, pz = sa * rDrum;
      mk.wall(px - sa * 1.6, pz + ca * 1.6, px + sa * 1.6, pz - ca * 1.6, 0);
      mk.box(0, 10.3, -0.08, 0.42, 18.4, 0.40, C.honeyTrim, M.STONE, 196, 238, 'kb');
      mk.box(1.05, 11.8, -0.06, 2.25, 16.0, 0.20, C.glass, M.GLASS, 208, 238, 'kb');
      mk.cyl(1.65, 16.9, 0.16, 0.42, 0.42, 0.12, 8, C.glass, M.GLASS, 206, 236, true, false);
      // Small clerestory windows ringing upper drum
      const qx = ca * rCler, qz = sa * rCler;
      mk.wall(qx - sa * 0.9, qz + ca * 0.9, qx + sa * 0.9, qz - ca * 0.9, 0);
      mk.box(0.55, 20.0, -0.06, 1.25, 22.0, 0.16, C.glass, M.GLASS, 208, 238, 'kb');
    }
    // Monumental sweeping wide stepped pale-limestone entrance staircase on W/SW side
    mk.wall(-rad, -4.8, -rad, 4.8, 0);
    for (let st = 0; st < 4; st++) {
      mk.box(0.8, st * 0.72, -0.5, 8.8, (st + 1) * 0.72, 4.6 - st * 0.8, C.honeyTrim, M.STONE, 190 + st * 4, 230, 'kb');
    }
    mk.box(1.8, 2.88, -0.6, 7.8, 9.8, 2.2, C.honey, M.STONE, 194, 236, 'kb');
    mk.box(3.2, 2.88, 2.0, 6.4, 7.2, 2.42, C.woodDark, M.WOOD, 178, 218, 'kb');
    mk.lantern(2.2, 5.2, 2.6, 0.34);
    mk.lantern(7.4, 5.2, 2.6, 0.34);
    plaques.push(makePlaque(mk, 4.8, 8.1, 2.38, 4.8, 1.0, 'كنيسة مارجرجس - حصن بابليون', 'Church of St. George'));
  }

  mk.resetFrame();
  return { geo: mk.toGeometry(T), plaques };
}

// ============================================================================
// 4. The Coptic Museum (Main Wing + South Wing)
// ============================================================================

function buildCopticMuseumWing(meta, T, isNear, addPlaque = false) {
  const mk = new Mk(T);
  const H = meta.h;
  const plaques = [];
  const outerS = meta.localOuterScene;

  mk.uq = 1;
  extrudeRing(mk, outerS, 0, H, C.honey, M.STONE, 184, 230);
  mk.capMapPoly(meta.localOuterMap, [], H, C.stone, M.STONE, 224);

  if (!isNear) {
    extrudeRing(mk, outerS, 0, 2.8, C.honeyDark, M.STONE, 176, 216);
    extrudeRing(mk, outerS, H - 0.6, H + 0.9, C.honeyTrim, M.STONE, 200, 236);
    return { geo: mk.toGeometry(T), plaques };
  }

  for (let i = 0; i < outerS.length; i++) {
    const a = outerS[i], b = outerS[(i + 1) % outerS.length];
    const L = mk.wall(a[0], a[1], b[0], b[1], 0);
    if (L < 2.2) continue;

    mk.box(0, 0, 0, L, 2.8, 0.28, C.honeyDark, M.STONE, 176, 220, 'kb');
    mk.box(0, H - 0.6, 0, L, H + 0.95, 0.54, C.honeyTrim, M.STONE, 200, 240, 'kb');
    const nb = Math.max(1, Math.min(6, Math.floor((L - 1.6) / 6.2)));
    const bw = (L - 1.6) / nb;
    for (let bi = 0; bi < nb; bi++) {
      const um = 0.8 + (bi + 0.5) * bw;
      mk.box(um - 1.15, 0.4, 0.04, um + 1.15, 4.5, 0.20, C.glass, M.GLASS, 202, 230, 'kb');
      if (L >= 10) {
        // Ornate projecting dark carved timber mashrabiya bay window on corbels
        mk.box(um - 1.35, 5.4, 0.04, um + 1.35, 9.6, 1.12, C.wood, M.WOOD, 184, 224, 'kb');
        mk.box(um - 1.48, 9.6, 0.04, um + 1.48, 10.0, 1.36, C.woodDark, M.WOOD, 178, 218, 'k');
      }
    }
    if (addPlaque && i === 5) {
      const um = L * 0.5;
      mk.box(um - 3.6, 0, 0, um + 3.6, 7.6, 1.1, C.honeyTrim, M.STONE, 190, 232, 'kb');
      mk.box(um - 2.2, 0.3, 0.92, um + 2.2, 5.2, 1.24, C.woodDark, M.WOOD, 178, 218, 'kb');
      mk.lantern(um - 3.2, 4.0, 1.38, 0.30);
      mk.lantern(um + 3.2, 4.0, 1.38, 0.30);
      plaques.push(makePlaque(mk, um, 6.5, 1.25, 4.2, 0.95, 'المتحف القبطي', 'The Coptic Museum'));
    } else if (L >= 20) {
      mk.lantern(L * 0.5, 4.0, 0.65, 0.26);
    }
  }

  return { geo: mk.toGeometry(T), plaques };
}

// ============================================================================
// 5–7. Basilica Churches (Abu Serga, St. Barbara) & Ben Ezra Synagogue
// ============================================================================

function buildHistoricBasilica(meta, T, isNear, opts) {
  const mk = new Mk(T);
  const H = meta.h;
  const plaques = [];
  const outerS = meta.localOuterScene;
  const { wallCol, domeCount, plaqueAr, plaqueEn, crossOnDomes } = opts;

  mk.uq = 1;
  extrudeRing(mk, outerS, 0, H, wallCol, M.PLASTER, 184, 230);
  mk.capMapPoly(meta.localOuterMap, [], H, C.roofTimber, M.WOOD, 218);

  if (!isNear) {
    extrudeRing(mk, outerS, H - 0.4, H + 0.65, C.stoneTrim, M.STONE, 198, 236);
    addTripleAisleRoof(mk, meta, H, 2.8, 0);
    return { geo: mk.toGeometry(T), plaques };
  }

  let bestEdge = 0, bestL = 0;
  for (let i = 0; i < outerS.length; i++) {
    const a = outerS[i], b = outerS[(i + 1) % outerS.length];
    const L = mk.wall(a[0], a[1], b[0], b[1], 0);
    if (L > bestL) { bestL = L; bestEdge = i; }
    if (L < 2.0) continue;
    mk.box(0, 0, 0, L, 2.2, 0.26, C.stone, M.STONE, 174, 218, 'kb');
    mk.box(0, H - 0.45, 0, L, H + 0.75, 0.36, C.stoneTrim, M.STONE, 198, 236, 'kb');
    if (L >= 8) {
      const nw = Math.min(5, Math.floor((L - 1.5) / 4.8));
      for (let wi = 0; wi < nw; wi++) {
        const uw = (L * (wi + 1)) / (nw + 1);
        mk.box(uw - 0.62, 4.6, 0.04, uw + 0.62, H - 1.4, 0.20, C.glass, M.GLASS, 204, 232, 'kb');
      }
    }
  }

  const a = outerS[bestEdge], b = outerS[(bestEdge + 1) % outerS.length];
  const Lm = mk.wall(a[0], a[1], b[0], b[1], 0);
  const um = Lm * 0.5;
  mk.box(um - 2.4, 0, 0, um + 2.4, 5.2, 0.72, C.stoneTrim, M.STONE, 188, 228, 'kb');
  mk.box(um - 1.6, 0.2, 0.58, um + 1.6, 4.0, 0.84, C.woodDark, M.WOOD, 176, 216, 'kb');
  mk.lantern(um - 2.3, 3.6, 0.92, 0.28);
  mk.lantern(um + 2.3, 3.6, 0.92, 0.28);
  plaques.push(makePlaque(mk, um, 5.8, 0.88, 4.0, 0.90, plaqueAr, plaqueEn));

  addTripleAisleRoof(mk, meta, H, 3.2, crossOnDomes ? domeCount : 0);
  return { geo: mk.toGeometry(T), plaques };
}

// ============================================================================
// 8. National Museum of Egyptian Civilisation — NMEC (Temple-Pylon Sandstone + Stepped Glass Pyramids + Skybridge)
// ============================================================================

function buildNmec(meta, T, isNear) {
  const mk = new Mk(T);
  const H = meta.h;
  const plaques = [];
  const outerS = meta.localOuterScene;
  const holesS = meta.localHolesScene;

  // Enable rich warm golden floodlighting across the sandstone facades overlooking Ain El-Sira Lake!
  mk.uq = 0;
  extrudeRing(mk, outerS, 0, H, C.sandstone, M.STONE, 184, 232);
  for (const hr of holesS) {
    extrudeRing(mk, hr, 0, H, C.sandstone, M.STONE, 178, 224);
  }
  mk.capMapPoly(meta.localOuterMap, meta.localHolesMap, H, C.sandDark, M.STONE, 226);

  // Landscaped open courtyards (paved stone + green lawn strips)
  for (let hi = 0; hi < meta.localHolesMap.length; hi++) {
    const hMap = meta.localHolesMap[hi];
    mk.capMapPoly(ensureCCW(hMap), [], 0.16, C.paving, M.PAVING, 214);
    if (isNear && hMap.length >= 4) {
      const [hcx, hcy] = ringCentroid(hMap);
      mk.resetFrame();
      mk.box(hcx - 3.6, 0.16, -hcy - 3.6, hcx + 3.6, 0.28, -hcy + 3.6, C.lawn, M.PAINT, 200, 222, 'b');
    }
  }

  // Two-part stepped glass-and-stone pyramid skylight (battered limestone collar + faceted glowing steel/glass apex!)
  const addSteppedPyramid = (cxMap, cyMap, bw, bd, frustH, apexH, detail) => {
    const px = cxMap - meta.cx;
    const pz = -(cyMap - meta.cy);
    mk.resetFrame();
    // Lower battered warm beige limestone frustum collar
    mk.frustum(px, H, pz, bw * 1.18, bd * 1.18, bw * 0.96, bd * 0.96, frustH, C.sandstone, M.STONE, 198, 238, true);
    const yb = H + frustH;
    const yt = yb + apexH;
    const p0 = [px - bw * 0.48, yb, pz + bd * 0.48];
    const p1 = [px + bw * 0.48, yb, pz + bd * 0.48];
    const p2 = [px + bw * 0.48, yb, pz - bd * 0.48];
    const p3 = [px - bw * 0.48, yb, pz - bd * 0.48];
    const top = [px, yt, pz];

    // Inner warm golden-amber night glow core (visible softly at night like the real glowing beacon!)
    const gTop = [px, yt - 0.8, pz];
    mk.tri([p0[0] * 0.92 + px * 0.08, yb, p0[2] * 0.92 + pz * 0.08], [p1[0] * 0.92 + px * 0.08, yb, p1[2] * 0.92 + pz * 0.08], gTop, C.goldGlow, M.LANTERN, 255, 255, 255);
    mk.tri([p1[0] * 0.92 + px * 0.08, yb, p1[2] * 0.92 + pz * 0.08], [p2[0] * 0.92 + px * 0.08, yb, p2[2] * 0.92 + pz * 0.08], gTop, C.goldGlow, M.LANTERN, 255, 255, 255);
    mk.tri([p2[0] * 0.92 + px * 0.08, yb, p2[2] * 0.92 + pz * 0.08], [p3[0] * 0.92 + px * 0.08, yb, p3[2] * 0.92 + pz * 0.08], gTop, C.goldGlow, M.LANTERN, 255, 255, 255);
    mk.tri([p3[0] * 0.92 + px * 0.08, yb, p3[2] * 0.92 + pz * 0.08], [p0[0] * 0.92 + px * 0.08, yb, p0[2] * 0.92 + pz * 0.08], gTop, C.goldGlow, M.LANTERN, 255, 255, 255);

    // Outer reflective steel-and-glass pyramid framing ribs (continuous tapered struts!)
    if (detail) {
      const corners = [p0, p1, p2, p3];
      for (let ci = 0; ci < 4; ci++) {
        const c = corners[ci], cNext = corners[(ci + 1) % 4];
        // Continuous diagonal hip rib
        mk.strut(c, top, 0.26, C.iron, M.IRON);
        // Base perimeter steel collar bar
        mk.strut(c, cNext, 0.22, C.iron, M.IRON);
        // Two mid-face steel glazing mullions converging to apex
        for (const t of [0.33, 0.67]) {
          const bx = c[0] + (cNext[0] - c[0]) * t;
          const bz = c[2] + (cNext[2] - c[2]) * t;
          mk.strut([bx, yb, bz], top, 0.12, C.iron, M.IRON);
        }
        // Horizontal steel glazing transom rings at 35% & 68% height
        for (const ht of [0.35, 0.68]) {
          const rA = [c[0] + (top[0] - c[0]) * ht, yb + apexH * ht, c[2] + (top[2] - c[2]) * ht];
          const rB = [cNext[0] + (top[0] - cNext[0]) * ht, yb + apexH * ht, cNext[2] + (top[2] - cNext[2]) * ht];
          mk.strut(rA, rB, 0.12, C.iron, M.IRON);
        }
      }
    }
    mk.box(px - 0.9, yt - 0.25, pz - 0.9, px + 0.9, yt + 0.45, pz + 0.9, C.brass, M.BRASS, 212, 248, 'b');
  };

  // Curved silver-ribbed glass-and-concrete barrel-vault skybridge linking Main Hall (north) & Atrium (south)
  const addSkybridge = () => {
    const bx = 702 - meta.cx;
    const bz = -(-4556 - meta.cy);
    mk.resetFrame();
    mk.box(bx - 8.5, H - 5.2, bz - 15.0, bx + 8.5, H - 0.4, bz + 15.0, C.glassSky, M.GLASS, 208, 238, 'b');
    for (let ri = -2; ri <= 2; ri++) {
      mk.box(bx - 9.0, H - 5.4, bz + ri * 6.0 - 0.55, bx + 9.0, H + 0.6, bz + ri * 6.0 + 0.55, C.marble, M.MARBLE, 204, 242, 'b');
    }
  };

  // Primary iconic pyramid over central-south Atrium pavilion + secondary pyramid over north Main Hall
  addSteppedPyramid(720, -4598, 24.0, 22.0, 3.6, 11.2, isNear);
  addSteppedPyramid(702, -4482, 18.0, 14.0, 2.8, 7.6, isNear);

  if (!isNear) {
    extrudeRing(mk, outerS, H - 0.8, H + 1.2, C.stoneTrim, M.STONE, 200, 238);
    addSkybridge();
    return { geo: mk.toGeometry(T), plaques };
  }

  addSkybridge();

  // Near LOD: temple-pylon sandstone monoliths with narrow vertical dark window slits + horizontal shadow bands
  for (let i = 0; i < outerS.length; i++) {
    const a = outerS[i], b = outerS[(i + 1) % outerS.length];
    const L = mk.wall(a[0], a[1], b[0], b[1], 0);
    if (L < 3.5) continue;

    mk.box(0, 0, 0, L, 1.5, 0.34, C.sandDark, M.STONE, 174, 214, 'kb');
    mk.box(0, 8.2, 0, L, 8.7, 0.44, C.stoneTrim, M.STONE, 198, 236, 'kb');
    mk.box(0, 14.4, 0, L, 14.9, 0.44, C.stoneTrim, M.STONE, 198, 236, 'kb');
    mk.box(0, H - 0.9, 0, L, H + 1.45, 0.62, C.sandstone, M.STONE, 202, 242, 'kb');

    if (L >= 18) {
      // Narrow vertical temple-pylon window slits & projecting vertical stone fins
      const ns = Math.min(10, Math.floor((L - 4) / 11));
      for (let si = 0; si < ns; si++) {
        const us = (L * (si + 1)) / (ns + 1);
        mk.box(us - 0.55, 2.8, 0.04, us + 0.55, H - 2.0, 0.20, C.glass, M.GLASS, 206, 234, 'kb');
        mk.box(us - 1.15, 2.0, 0.04, us - 0.65, H - 1.2, 0.55, C.stoneTrim, M.STONE, 194, 236, 'kb');
        mk.box(us + 0.65, 2.0, 0.04, us + 1.15, H - 1.2, 0.55, C.stoneTrim, M.STONE, 194, 236, 'kb');
      }
      const nl = Math.min(3, Math.floor(L / 28));
      for (let li = 0; li < nl; li++) {
        mk.lantern((L * (li + 1)) / (nl + 1), 3.8, 0.65, 0.30);
      }
    }

    // Northern Main Hall arrival plaza (e[84], 135.5 m): flared pylon canopy + reflecting pool
    if (i === 84) {
      const um = L * 0.5;
      mk.box(um - 26, 0, 0, um + 26, 0.5, 11.0, C.paving, M.PAVING, 188, 228, 'kb');
      mk.box(um - 12, 0.12, 4.0, um + 12, 0.58, 9.8, C.poolBlue, M.PAINT, 206, 232, 'kb');
      mk.frustum(um, 10.8, 6.2, 34.0, 8.2, 37.0, 9.6, 1.8, C.sandstone, M.STONE, 202, 242, true);
      for (const cx of [-14, -7, 7, 14]) {
        mk.box(um + cx - 0.68, 0.5, 2.6, um + cx + 0.68, 10.8, 3.8, C.sandDark, M.STONE, 190, 230, 'b');
      }
      mk.lantern(um - 15, 4.2, 9.4, 0.36);
      mk.lantern(um + 15, 4.2, 9.4, 0.36);
      plaques.push(makePlaque(mk, um, 11.7, 10.8, 6.2, 1.15, 'المتحف القومي للحضارة المصرية', 'National Museum of Egyptian Civilisation'));
    }

    // East Ain El-Sira lakefront stepped viewing terrace & stone pergola (e[71], 55.0 m!)
    if (i === 71) {
      const um = L * 0.5;
      mk.box(um - 20, 0, 0, um + 20, 0.8, 7.5, C.marble, M.MARBLE, 190, 230, 'kb');
      mk.box(um - 16, 0.8, 0, um + 16, 1.5, 4.6, C.sandstone, M.STONE, 194, 232, 'kb');
      mk.box(um - 14, 5.2, 0, um + 14, 5.75, 4.2, C.wood, M.WOOD, 188, 226, 'k');
      for (const cx of [-12, -4, 4, 12]) {
        mk.box(um + cx - 0.36, 1.5, 3.4, um + cx + 0.36, 5.2, 4.1, C.sandstone, M.STONE, 192, 230, 'b');
      }
      mk.lantern(um - 13, 3.8, 6.8, 0.34);
      mk.lantern(um, 3.8, 6.8, 0.34);
      mk.lantern(um + 13, 3.8, 6.8, 0.34);
    }
  }

  return { geo: mk.toGeometry(T), plaques };
}

// ============================================================================
// Public headless geometry builder
// ============================================================================

export function buildOldCairoGeos(prepData, T) {
  const mHC = buildMetaFromPart('hangingChurch', 'hangingChurch');
  const mRT = buildMetaFromPart('romanTower', 'romanTower');
  const mSG = buildMetaFromPart('stGeorge', 'stGeorge');
  const mCM1 = buildMetaFromPart('copticMuseumMain', 'copticMuseum');
  const mCM2 = buildMetaFromPart('copticMuseumSouth', 'copticMuseum');
  const mAS = buildMetaFromPart('abuSerga', 'abuSerga');
  const mSB = buildMetaFromPart('stBarbara', 'stBarbara');
  const mBE = buildMetaFromPart('benEzra', 'benEzra');
  const mNM = buildMetaFromPart('nmec', 'nmec');

  const hcF = buildHangingChurch(mHC, T, false), hcN = buildHangingChurch(mHC, T, true);
  const rtF = buildRomanTower(mRT, T, false), rtN = buildRomanTower(mRT, T, true);
  const sgF = buildStGeorge(mSG, T, false), sgN = buildStGeorge(mSG, T, true);
  const cm1F = buildCopticMuseumWing(mCM1, T, false, false), cm1N = buildCopticMuseumWing(mCM1, T, true, true);
  const cm2F = buildCopticMuseumWing(mCM2, T, false, false), cm2N = buildCopticMuseumWing(mCM2, T, true, false);
  const asF = buildHistoricBasilica(mAS, T, false, { wallCol: C.cream, domeCount: 2, plaqueAr: 'كنيسة أبي سرجة', plaqueEn: 'Abu Serga Church', crossOnDomes: true });
  const asN = buildHistoricBasilica(mAS, T, true, { wallCol: C.cream, domeCount: 2, plaqueAr: 'كنيسة أبي سرجة', plaqueEn: 'Abu Serga Church', crossOnDomes: true });
  const sbF = buildHistoricBasilica(mSB, T, false, { wallCol: C.cream, domeCount: 3, plaqueAr: 'كنيسة القديسة بربارة', plaqueEn: 'Church of Saint Barbara', crossOnDomes: true });
  const sbN = buildHistoricBasilica(mSB, T, true, { wallCol: C.cream, domeCount: 3, plaqueAr: 'كنيسة القديسة بربارة', plaqueEn: 'Church of Saint Barbara', crossOnDomes: true });
  const beF = buildHistoricBasilica(mBE, T, false, { wallCol: C.sandstone, domeCount: 0, plaqueAr: 'معبد بن عزرا', plaqueEn: 'Ben Ezra Synagogue', crossOnDomes: false });
  const beN = buildHistoricBasilica(mBE, T, true, { wallCol: C.sandstone, domeCount: 0, plaqueAr: 'معبد بن عزرا', plaqueEn: 'Ben Ezra Synagogue', crossOnDomes: false });
  const nmF = buildNmec(mNM, T, false), nmN = buildNmec(mNM, T, true);

  void prepData;
  return {
    hangingChurch: { meta: mHC, far: hcF.geo, near: hcN.geo, plaques: hcN.plaques },
    romanTower: { meta: mRT, far: rtF.geo, near: rtN.geo, plaques: rtN.plaques },
    stGeorge: { meta: mSG, far: sgF.geo, near: sgN.geo, plaques: sgN.plaques },
    copticMuseumMain: { meta: mCM1, far: cm1F.geo, near: cm1N.geo, plaques: cm1N.plaques },
    copticMuseumSouth: { meta: mCM2, far: cm2F.geo, near: cm2N.geo, plaques: cm2N.plaques },
    abuSerga: { meta: mAS, far: asF.geo, near: asN.geo, plaques: asN.plaques },
    stBarbara: { meta: mSB, far: sbF.geo, near: sbN.geo, plaques: sbN.plaques },
    benEzra: { meta: mBE, far: beF.geo, near: beN.geo, plaques: beN.plaques },
    nmec: { meta: mNM, far: nmF.geo, near: nmN.geo, plaques: nmN.plaques },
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
  g.font = '700 32px Alexandria,Tahoma,sans-serif';
  g.direction = 'rtl';
  g.fillText(desc.ar, 256, 48);
  g.direction = 'ltr';
  g.fillStyle = '#e8dcc0';
  g.font = '600 20px Alexandria,Georgia,serif';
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
  return { mesh, mat, tex, geo, localPos: desc.pos };
}

// ============================================================================
// Main browser initialization
// ============================================================================

export async function initOldCairo(w, getMarks) {
  const { T, S, U, cam, phone, mons, gy, dirty } = w;
  while (!getMarks || !getMarks()) {
    await new Promise((r) => setTimeout(r, 120));
  }
  const { mat } = getMarks();
  const built = buildOldCairoGeos(null, T);

  const items = [];
  const plaqueRecords = [];
  const meshes = [];
  const KEYS = ['hangingChurch', 'romanTower', 'stGeorge', 'copticMuseumMain', 'copticMuseumSouth', 'abuSerga', 'stBarbara', 'benEzra', 'nmec'];

  for (const key of KEYS) {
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

    const plaques = [];
    for (const desc of entry.plaques || []) {
      const rec = createPlaqueMesh(T, desc, origin, ud);
      if (rec) {
        S.add(rec.mesh);
        plaques.push(rec);
        plaqueRecords.push(rec);
        meshes.push(rec.mesh);
      }
    }

    items.push({
      key,
      x: origin[0],
      y: origin[1],
      z: origin[2],
      r: m.r,
      pts: m.outer,
      far: farMesh,
      near: nearMesh,
      plaques,
      isNear: false,
    });
  }

  const syncGround = () => {
    if (typeof gy !== 'function') return;
    let moved = false;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      let minG = Infinity;
      for (let k = 0; k < it.pts.length; k++) {
        const g = gy(it.pts[k][0], it.pts[k][1]);
        if (g < minG) minG = g;
      }
      if (!Number.isFinite(minG) || Math.abs(minG - it.y) <= 0.01) continue;
      it.y = minG;
      it.far.position.y = minG; it.far.updateMatrix();
      it.near.position.y = minG; it.near.updateMatrix();
      for (let k = 0; k < it.plaques.length; k++) {
        it.plaques[k].mesh.position.y = minG + it.plaques[k].localPos[1];
        it.plaques[k].mesh.updateMatrix();
      }
      moved = true;
    }
    if (moved && typeof dirty === 'function') dirty();
  };
  listeners.push(syncGround);

  const NR = phone ? 420 : 720;
  const HYS = 30;
  const NR_IN = NR - HYS * 0.5;
  const NR_OUT = NR + HYS * 0.5;
  const PLAQUE_D = NR * 0.72;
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
      const showPlaque = it.isNear && d < PLAQUE_D;
      for (let k = 0; k < it.plaques.length; k++) {
        if (it.plaques[k].mesh.visible !== showPlaque) {
          it.plaques[k].mesh.visible = showPlaque;
          changed = true;
        }
      }
    }
    const nt = U?.uNight?.value || 0;
    if (Math.abs(nt - lastNight) > 0.005) {
      lastNight = nt;
      const em = 0.04 + nt * 0.48;
      for (let i = 0; i < plaqueRecords.length; i++) {
        plaqueRecords[i].mat.emissiveIntensity = em;
      }
    }
    if (changed && typeof dirty === 'function') dirty();
  };

  const dispose = () => {
    const li = listeners.indexOf(syncGround);
    if (li >= 0) listeners.splice(li, 1);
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
    for (const rec of plaqueRecords) {
      S.remove(rec.mesh);
      rec.geo.dispose();
      rec.mat.dispose();
      rec.tex.dispose();
    }
  };

  frame();
  if (typeof dirty === 'function') dirty();
  return { frame, meshes, items, syncGround, dispose };
}
