// Al-Azhar beside its mosque, drawn from photographs on the mapped outlines:
//   the Al-Azhar administration building of 1936 (keel-arched corner portal, arcaded wings, trefoil crest),
//   the Imam Muhammad Abduh Hall of 1946 (fan-shaped auditorium, octagonal tower with an open gallery and a small dome)
//   and the plain stone faculty blocks of the Darrasa campus behind them, all by the architect Ahmed Charmi.
// Shares the monuments' material (landmarks.js), so no extra shader is compiled. Lanterns (part 14) are found by light.js.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// Outlines by place in buildings.json: first corner in metres guards against a reordered file, h is the height drawn
const SITE = {
  admin: { name: 'Al-Azhar Administration', at: [[3575, 2062.4, -276.8, 19]] },
  hall: { name: 'Imam Muhammad Abduh Hall', at: [[3621, 2195.9, -355.8, 20.5], [4590, 2157.6, -299.1, 4.4], [4664, 2157.1, -297.8, 3.4], [4578, 2186.3, -328.4, 3], [10901, 2280.8, -332.7, 3.4]] },
  univ: { name: 'Al-Azhar University', at: [[4574, 2299.5, -404.5, 16.6], [3589, 2179.4, -438.3, 16], [4572, 2235.9, -452.5, 17.4], [3622, 2251.3, -461.7, 17.2]] },
};

// Parts of the shared material: 0 cut stone, 1 plaster, 2 marble, 4 glass, 5 brass, 6 wooden shutters, 12 paving,
// 13 red granite, 14 lantern, 30 large stone panels (tint: 0, brightness, warmth), 31 pierced screen
const M = { STONE: 0, PLASTER: 1, MARBLE: 2, GLASS: 4, BRASS: 5, WOOD: 6, PAVING: 12, GRANITE: 13, LANTERN: 14, PANEL: 30, SCREEN: 31 };
const C = {
  ash: [118, 109, 96], ashTrim: [128, 119, 106], ashDark: [100, 92, 80], cream: [140, 136, 126],
  panel: [0, 88, 215], panelTrim: [0, 97, 215], panelDark: [0, 70, 215], pale: [0, 95, 200], dome: [0, 112, 135],
  marble: [118, 116, 112], glass: [112, 112, 112], wood: [150, 132, 116], door: [120, 92, 74], screen: [140, 136, 128],
  granite: [112, 104, 98], paving: [112, 108, 102], brass: [80, 80, 76], lantern: [255, 198, 112], dark: [26, 23, 20],
};

function signedArea2D(pts) {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a * 0.5;
}

function triangulateCCW(pts) {
  const n = pts.length;
  if (n < 3) return [];
  const V = [];
  for (let i = 0; i < n; i++) V.push(i);
  const tris = [];
  const cross = (a, b, c) =>
    (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) -
    (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]);
  const inTri = (p, a, b, c) => {
    const c1 = cross(a, b, p), c2 = cross(b, c, p), c3 = cross(c, a, p);
    return c1 >= -1e-7 && c2 >= -1e-7 && c3 >= -1e-7;
  };
  let guard = n * n + 16;
  while (V.length > 3 && guard-- > 0) {
    let clipped = false;
    const m = V.length;
    for (let i = 0; i < m; i++) {
      const i0 = V[(i + m - 1) % m], i1 = V[i], i2 = V[(i + 1) % m];
      if (cross(i0, i1, i2) <= 1e-7) continue;
      let ok = true;
      for (let k = 0; k < m; k++) {
        const ik = V[k];
        if (ik === i0 || ik === i1 || ik === i2) continue;
        if (inTri(ik, i0, i1, i2)) { ok = false; break; }
      }
      if (ok) {
        tris.push([i0, i1, i2]);
        V.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) {
      // Fallback clip of largest-area convex corner if polygon has near-collinear edges
      tris.push([V[0], V[1], V[2]]);
      V.splice(1, 1);
    }
  }
  if (V.length === 3) tris.push([V[0], V[1], V[2]]);
  return tris;
}

// Inward mitered offset ring for parapet inner wall & roof slab framing (clamped miter to stay inside).
class Mk {
  constructor() {
    this.p = []; // Float32 x,y,z
    this.n = []; // Float nx,ny,nz -> quantized to Int8x4
    this.c = []; // Uint8 r,g,b,ao
    this.m = []; // Uint8 matId,0,0,0
    this.i = []; // triangle indices
    this.resetFrame();
  }

  resetFrame() {
    this.ox = 0; this.oy = 0; this.oz = 0;
    this.tx = 1; this.tz = 0;
    this.nx = 0; this.nz = 1;
    return this;
  }

  // Right-handed wall-local frame along scene segment A(ax,az) -> B(bx,bz):
  //   local X (u): tangent along wall (0..L)
  //   local Y (y): up (+y)
  //   local Z (d): outward normal (-uz, 0, +ux) so d>0 projects outward, d<0 recesses inward
  wall(ax, az, bx, bz, y0 = 0) {
    const dx = bx - ax, dz = bz - az;
    const L = Math.hypot(dx, dz) || 1;
    this.ox = ax; this.oy = y0; this.oz = az;
    this.tx = dx / L; this.tz = dz / L;
    this.nx = -this.tz; this.nz = this.tx;
    return L;
  }

  // Transform a local point (u, y, d) to building-local scene coordinates
  toLocal(u, y, d) {
    return [
      this.ox + u * this.tx + d * this.nx,
      this.oy + y,
      this.oz + u * this.tz + d * this.nz,
    ];
  }

  // Transform a local direction (lu, ly, ld) to building-local scene direction
  dirToLocal(lu, ly, ld) {
    return [
      lu * this.tx + ld * this.nx,
      ly,
      lu * this.tz + ld * this.nz,
    ];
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
    this.m.push(matId | 0, 0, 0, 0);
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

  // CCW front-facing quad (a,b,c,d): normal = (b-a) x (d-a)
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

  // Axis-aligned box in current frame. skip letters: f(+z), k(-z), l(-x), r(+x), t(+y), b(-y)
  box(x0, y0, z0, x1, y1, z1, rgb, matId, aoB = 190, aoT = 235, skip = '') {
    if (x1 <= x0 + 1e-5 || y1 <= y0 + 1e-5 || z1 <= z0 + 1e-5) return;
    if (!skip.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], rgb, matId, aoB, aoB, aoT, aoT);
    if (!skip.includes('k')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], rgb, matId, aoB, aoB, aoT, aoT);
    if (!skip.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], rgb, matId, aoB, aoB, aoT, aoT);
    if (!skip.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], rgb, matId, aoB, aoB, aoT, aoT);
    if (!skip.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], rgb, matId, aoT, aoT, aoT, aoT);
    if (!skip.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], rgb, matId, aoB * 0.72, aoB * 0.72, aoB * 0.72, aoB * 0.72);
  }

  // Vertical cylinder / tapered shaft in current frame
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

  // Smooth or ribbed dome/lathe surface in current frame: profile = [[r, y, ao], ...] bottom -> top
  lathe(cx, cz, profile, segs, rgb, matId, ribAmp = 0, ribCount = 0) {
    const rows = profile.length;
    const grid = [];
    for (let j = 0; j < rows; j++) {
      const [rBase, y, ao = 235] = profile[j];
      const t = j / Math.max(1, rows - 1);
      const ribEnv = Math.sin(t * Math.PI);
      const row = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU;
        const rib = ribAmp > 0 && ribCount > 0 ? 1 + ribAmp * Math.cos(a * ribCount) * ribEnv : 1;
        const r = Math.max(0.002, rBase * rib);
        row.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, ao]);
      }
      grid.push(row);
    }
    const o = this.p.length / 3;
    const stride = segs + 1;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i <= segs; i++) {
        const p = grid[j][i];
        const pL = grid[j][(i + segs - 1) % segs];
        const pR = grid[j][(i + 1) % segs];
        const pD = grid[Math.max(0, j - 1)][i];
        const pU = grid[Math.min(rows - 1, j + 1)][i];
        // Tangent around (+a) and tangent upward (+j) -> outward normal = tUp x tAng (since +a goes +x->+z CW from above)
        const tx = pR[0] - pL[0], ty = pR[1] - pL[1], tz = pR[2] - pL[2];
        const ux = pU[0] - pD[0], uy = pU[1] - pD[1], uz = pU[2] - pD[2];
        let nx = uy * tz - uz * ty;
        let ny = uz * tx - ux * tz;
        let nz = ux * ty - uy * tx;
        if (nx * nx + ny * ny + nz * nz < 1e-10) {
          nx = 0; ny = j === rows - 1 ? 1 : -1; nz = 0;
        }
        this.v(p[0], p[1], p[2], nx, ny, nz, rgb, matId, p[3]);
      }
    }
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < segs; i++) {
        const a = o + j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        this.i.push(a, c, d, a, d, b);
      }
    }
  }

  geo(T) {
    const nv = (this.p.length / 3) | 0;
    const nt = (this.i.length / 3) | 0;
    const pos = new Float32Array(this.p);
    const nor = new Int8Array(nv * 4);
    for (let k = 0; k < nv; k++) {
      nor[k * 4] = clamp(Math.round(this.n[k * 3] * 127), -127, 127);
      nor[k * 4 + 1] = clamp(Math.round(this.n[k * 3 + 1] * 127), -127, 127);
      nor[k * 4 + 2] = clamp(Math.round(this.n[k * 3 + 2] * 127), -127, 127);
      nor[k * 4 + 3] = 0;
    }
    const aC = new Uint8Array(this.c);
    const aM = new Uint8Array(this.m);
    const idx = nv > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i);
    if (!T) return { position: pos, normal: nor, aC, aM, index: idx, nv, nt };
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(nor, 4, true));
    g.setAttribute('aC', new T.BufferAttribute(aC, 4, true));
    g.setAttribute('aM', new T.BufferAttribute(aM, 4));
    g.setIndex(new T.BufferAttribute(idx, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
// ---- outlines

const ccw = (p) => (signedArea2D(p) < 0 ? p.slice().reverse() : p);
// move a ring outward by d metres (inward when negative)
function grow(pts, d) {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    let x1 = p[0] - a[0], y1 = p[1] - a[1], x2 = b[0] - p[0], y2 = b[1] - p[1];
    const l1 = Math.hypot(x1, y1) || 1, l2 = Math.hypot(x2, y2) || 1;
    x1 /= l1; y1 /= l1; x2 /= l2; y2 /= l2;
    let mx = y1 + y2, my = -(x1 + x2);
    const l = Math.hypot(mx, my) || 1;
    mx /= l; my /= l;
    const k = d / Math.max(0.5, mx * y1 - my * x1);
    return [p[0] + mx * k, p[1] + my * k];
  });
}
const lenOf = (r, i) => Math.hypot(r[(i + 1) % r.length][0] - r[i][0], r[(i + 1) % r.length][1] - r[i][1]);

function find(BL, [idx, x, y]) {
  const hit = (b) => { const r = b?.[4] && (Array.isArray(b[4][0]) ? b[4][0] : b[4]); return r && Math.hypot(r[0] / 10 - x, r[1] / 10 - y) < 0.4; };
  if (!Array.isArray(BL)) return -1;
  return hit(BL[idx]) ? idx : BL.findIndex(hit);
}

export function prepAzharUniv({ BL } = {}) {
  const out = {};
  for (const k in SITE) {
    const parts = [];
    for (const q of SITE[k].at) {
      const idx = find(BL, q);
      if (idx < 0) continue;
      const b = BL[idx], r = Array.isArray(b[4][0]) ? b[4][0] : b[4], pts = [];
      for (let i = 0; i < r.length; i += 2) pts.push([r[i] / 10, r[i + 1] / 10]);
      // the plain box is hidden here and stays solid, as tall as the building drawn in its place
      b[5] = 9; b[0] = Math.round(q[3] * 10);
      if (k !== 'hall' || parts.length === 0) b[2] = SITE[k].name;
      parts.push({ idx, key: q[0], h: q[3], pts: ccw(pts) });
    }
    if (!parts.length) continue;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of parts) for (const [x, y] of p.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    for (const p of parts) p.loc = p.pts.map(([x, y]) => [x - cx, y - cy]);
    out[k] = { key: k, name: SITE[k].name, cx, cy, r: Math.hypot(x1 - x0, y1 - y0) / 2, box: [x0 - cx, x1 - cx, y0 - cy, y1 - cy], h: Math.max(...parts.map((p) => p.h)), parts };
  }
  return out;
}

// ---- walls with real openings

const onWall = (mk, a, b, y = 0) => mk.wall(a[0], -a[1], b[0], -b[1], y);

function archPts(u0, u1, yS, yA, pointed, n) {
  const m = (u0 + u1) / 2, w = (u1 - u0) / 2, h = yA - yS, o = [];
  for (let k = 0; k <= n * 2; k++) {
    const t = k / n - 1, s = Math.abs(t);
    if (pointed) { // keel arch: round shoulders, straight sides to the point
      const e = s > 0.72 ? h * 0.46 * Math.sqrt(Math.max(0, 1 - ((s - 0.72) / 0.28) ** 2)) : h * (0.46 + 0.54 * (1 - s / 0.72));
      o.push([m + t * w, yS + e]);
    } else o.push([m - Math.cos((k / n / 2) * Math.PI) * w, yS + Math.sin((k / n / 2) * Math.PI) * h]);
  }
  return o;
}

// op: {u0,u1,y0,y1, a: 0 square | 1 round | 2 keel, s: spring height, d: depth, p: pane 'w' shutters 'g' glass 'k' door 'v' screen 'o' open 'x' dark}
const PANE = { w: [C.wood, M.WOOD], g: [C.glass, M.GLASS], k: [C.door, M.WOOD], v: [C.screen, M.SCREEN], x: [C.dark, M.PLASTER] };
function pane(mk, o, d, ao) {
  const q = PANE[o.p];
  if (!q) return;
  mk.quad([o.u0, o.y0, d], [o.u1, o.y0, d], [o.u1, o.y1, d], [o.u0, o.y1, d], q[0], q[1], ao);
}

function wall(mk, a, b, y0, y1, ops, col, mat, hi, back = 0.6) {
  const L = onWall(mk, a, b), ao = (y) => clamp(178 + (y / Math.max(8, y1)) * 62, 178, 240);
  if (!hi || !ops.length) {
    mk.quad([0, y0, 0], [L, y0, 0], [L, y1, 0], [0, y1, 0], col, mat, ao(y0), ao(y0), ao(y1), ao(y1));
    for (const o of ops) if (o.p !== 'o') pane(mk, o, 0.1, 150);
    return L;
  }
  // a dark sheet behind the wall, so no light shows through the joints between its pieces
  mk.quad([0.05, y0, -back], [L - 0.05, y0, -back], [L - 0.05, y1 - 0.05, -back], [0.05, y1 - 0.05, -back], C.dark, M.PLASTER, 90);
  const us = [...new Set([0, L, ...ops.flatMap((o) => [o.u0, o.u1])])].sort((p, q) => p - q);
  for (let i = 0; i + 1 < us.length; i++) {
    const ua = us[i], ub = us[i + 1];
    if (ub - ua < 1e-4) continue;
    const m = (ua + ub) / 2;
    let y = y0;
    for (const o of ops.filter((q) => q.u0 < m && q.u1 > m).sort((p, q) => p.y0 - q.y0)) {
      if (o.y0 > y + 1e-4) mk.quad([ua, y, 0], [ub, y, 0], [ub, o.y0, 0], [ua, o.y0, 0], col, mat, ao(y), ao(y), ao(o.y0), ao(o.y0));
      y = Math.max(y, o.y1);
    }
    if (y1 > y + 1e-4) mk.quad([ua, y, 0], [ub, y, 0], [ub, y1, 0], [ua, y1, 0], col, mat, ao(y), ao(y), ao(y1), ao(y1));
  }
  for (const o of ops) {
    const d = o.d ?? 0.28;
    let line = [[o.u0, o.y0], [o.u0, o.y1], [o.u1, o.y1], [o.u1, o.y0]];
    if (o.a) {
      const p = archPts(o.u0, o.u1, o.s, o.y1, o.a === 2, o.n || (o.u1 - o.u0 > 2 ? 7 : 4)), n = p.length, h = n >> 1;
      for (let k = 0; k < h; k++) mk.tri([o.u0, o.y1, 0], [p[k][0], p[k][1], 0], [p[k + 1][0], p[k + 1][1], 0], col, mat, ao(o.y1));
      for (let k = h; k < n - 1; k++) mk.tri([o.u1, o.y1, 0], [p[k][0], p[k][1], 0], [p[k + 1][0], p[k + 1][1], 0], col, mat, ao(o.y1));
      line = [[o.u0, o.y0], ...p, [o.u1, o.y0]];
    }
    if (o.p !== 'o') line.push(line[0]);
    for (let k = 0; k + 1 < line.length; k++) {
      const p = line[k], q = line[k + 1];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-3) continue;
      mk.quad([p[0], p[1], 0], [p[0], p[1], -d], [q[0], q[1], -d], [q[0], q[1], 0], col, mat, 200, 130, 130, 200);
    }
    pane(mk, o, -d, 170);
  }
  return L;
}

// a band running round a ring: rows of [offset, y]
function band(mk, ring, rows, col, mat, skip) {
  mk.resetFrame();
  const n = ring.length;
  for (let j = 0; j + 1 < rows.length; j++) {
    const lo = grow(ring, rows[j][0]), up = grow(ring, rows[j + 1][0]), y0 = rows[j][1], y1 = rows[j + 1][1];
    for (let i = 0; i < n; i++) {
      if (skip && skip.has(i)) continue;
      const k = (i + 1) % n;
      mk.quad([lo[i][0], y0, -lo[i][1]], [lo[k][0], y0, -lo[k][1]], [up[k][0], y1, -up[k][1]], [up[i][0], y1, -up[i][1]], col, mat, 205, 205, 235, 235);
    }
  }
}
// upright leaves or fluting carved on such a band
function flutes(mk, ring, off, y0, y1, step, col, mat, skip, out = 0.09) {
  const r = grow(ring, off), n = r.length;
  for (let i = 0; i < n; i++) {
    if (skip && skip.has(i)) continue;
    const L = onWall(mk, r[i], r[(i + 1) % n]), c = Math.max(1, Math.round(L / step)), s = L / c;
    for (let k = 0; k < c; k++) mk.box(k * s + s * 0.22, y0, -0.02, k * s + s * 0.78, y1, out, col, mat, 200, 240, 'kbt');
  }
  mk.resetFrame();
}
// pointed trefoil crest of the administration building
function crest(mk, ring, off, y, h, step, col, mat, skip) {
  const r = grow(ring, off), n = r.length, S = [[-0.2, 0], [0.2, 0], [0.13, 0.36], [0.33, 0.6], [0, 1], [-0.33, 0.6], [-0.13, 0.36]];
  for (let i = 0; i < n; i++) {
    if (skip && skip.has(i)) continue;
    const L = onWall(mk, r[i], r[(i + 1) % n]), c = Math.max(1, Math.round(L / step)), s = L / c;
    for (let k = 0; k < c; k++) {
      const u = (k + 0.5) * s, P = (j, d) => [u + S[j][0] * step * 1.3, y + S[j][1] * h, d];
      for (const [p, q, t] of [[0, 1, 2], [0, 2, 6], [6, 2, 5], [2, 3, 5], [5, 3, 4]]) {
        mk.tri(P(p, 0.06), P(q, 0.06), P(t, 0.06), col, mat, 235);
        mk.tri(P(q, -0.06), P(p, -0.06), P(t, -0.06), col, mat, 215);
      }
    }
  }
  mk.resetFrame();
}
function lid(mk, ring, y, col, mat, down = false) {
  mk.resetFrame();
  const o = mk.p.length / 3;
  for (const [x, z] of ring) mk.v(x, y, -z, 0, down ? -1 : 1, 0, col, mat, down ? 130 : 225);
  for (const [a, b, c] of triangulateCCW(ring)) down ? mk.i.push(o + a, o + c, o + b) : mk.i.push(o + a, o + b, o + c);
}
// one block: walls with openings, a parapet with an inside face, and the roof
function block(mk, ring, y0, y1, ops, col, mat, hi, o = {}) {
  const n = ring.length;
  for (let i = 0; i < n; i++) if (!o.skip || !o.skip.has(i)) wall(mk, ring[i], ring[(i + 1) % n], y0, y1, (ops && ops(i, lenOf(ring, i))) || [], col, mat, hi, o.back);
  const para = o.para ?? 0.75, inn = grow(ring, -0.4), yr = y1 - para, off = o.lip || 0, out = off ? grow(ring, off) : ring;
  mk.resetFrame();
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    mk.quad([out[i][0], y1, -out[i][1]], [out[k][0], y1, -out[k][1]], [inn[k][0], y1, -inn[k][1]], [inn[i][0], y1, -inn[i][1]], o.trim || col, mat, 240);
    mk.quad([inn[k][0], yr, -inn[k][1]], [inn[i][0], yr, -inn[i][1]], [inn[i][0], y1, -inn[i][1]], [inn[k][0], y1, -inn[k][1]], col, mat, 165, 165, 215, 215);
  }
  lid(mk, inn, yr, C.paving, M.PAVING);
}
function lamp(mk, u, y, d) {
  mk.box(u - 0.04, y + 0.55, d, u + 0.04, y + 0.62, d + 0.5, C.brass, M.BRASS);
  mk.box(u - 0.17, y, d + 0.3, u + 0.17, y + 0.5, d + 0.64, C.lantern, M.LANTERN);
  mk.box(u - 0.22, y + 0.5, d + 0.25, u + 0.22, y + 0.6, d + 0.69, C.brass, M.BRASS);
}
function acUnit(mk, u, y) {
  mk.box(u - 0.42, y, 0.02, u + 0.42, y + 0.55, 0.36, C.cream, M.PLASTER, 200, 235, 'k');
}
const spread = (L, n, f) => Array.from({ length: n }, (_, k) => f(((k + 0.5) * L) / n, k)).flat();

// ---- the administration building (1936)

function buildAdmin(g, hi, signs) {
  const mk = new Mk(), R = g.parts[0].loc;
  // corners by place: 0 south-west (the sharp one), 1 south-east, 2 north-east, 3 north, 4 north-west
  let s = 0;
  for (let i = 0; i < 5; i++) if (R[i][0] + R[i][1] * 0.35 < R[s][0] + R[s][1] * 0.35) s = i;
  const [SW, SE, NE, N, NW] = [0, 1, 2, 3, 4].map((k) => R[(s + k) % 5]);
  const go = (a, b, t) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) * t) / l, a[1] + ((b[1] - a[1]) * t) / l]; };
  const p1 = go(SW, NW, 8.4), p2 = go(SW, SE, 8.4), w1 = go(SW, NW, 20.5), w2 = go(SW, SE, 20.5);
  const stone = [C.ash, M.STONE], cornice = (ring, y, skip) => {
    band(mk, ring, [[0, y - 1.15], [0.1, y - 1.05], [0.16, y - 0.35], [0.34, y - 0.2], [0.34, y]], C.ashTrim, M.STONE, skip);
    if (hi) flutes(mk, ring, 0.14, y - 1.0, y - 0.38, 0.46, C.ash, M.STONE, skip, 0.12);
    crest(mk, ring, hi ? 0.18 : 0.18, y, 0.85, hi ? 0.66 : 1.9, C.ashTrim, M.STONE, skip);
  };
  // main three-storey block: a bay every 3.5 m, square shutters below, paired arches in the middle, square shutters on top
  const main = [w1, w2, SE, NE, N, NW], H = 14.6;
  const bayOps = (i, L) => {
    if (i === 0) return spread(L, 3, (u) => [{ u0: u - 0.9, u1: u + 0.9, y0: 11.4, y1: 13, p: 'w' }]);
    if (i === 4) return [-1.55, 0, 1.55].map((k) => ({ u0: L / 2 + k - 0.6, u1: L / 2 + k + 0.6, y0: 5.7, y1: 9.1, s: 8.4, a: 2, p: 'g' })).concat([{ u0: L / 2 - 0.9, u1: L / 2 + 0.9, y0: 1.5, y1: 3.9, p: 'w' }, { u0: L / 2 - 1, u1: L / 2 + 1, y0: 10.9, y1: 12.7, p: 'w' }]);
    const n = Math.max(1, Math.round(L / 3.55));
    return spread(L, n, (u) => [
      { u0: u - 0.68, u1: u + 0.68, y0: 1.5, y1: 3.9, p: 'w' },
      { u0: u - 0.84, u1: u - 0.1, y0: 5.9, y1: 8.6, s: 8.1, a: 2, p: 'w' }, { u0: u + 0.1, u1: u + 0.84, y0: 5.9, y1: 8.6, s: 8.1, a: 2, p: 'w' },
      { u0: u - 0.75, u1: u + 0.75, y0: 10.9, y1: 12.7, p: 'w' },
    ]);
  };
  block(mk, main, 0, H, bayOps, ...stone, hi, { trim: C.ashTrim, lip: 0.34 });
  cornice(main, H);
  band(mk, main, [[0, 0], [0.16, 0], [0.16, 0.9], [0, 1]], C.ashDark, M.STONE);
  if (hi) for (let i = 1; i < 6; i++) {
    const a = main[i], b = main[(i + 1) % 6], L = onWall(mk, a, b);
    if (i === 4) { // the chamfered corner: a balcony on brackets under three arches
      mk.box(L / 2 - 2.6, 5.1, 0, L / 2 + 2.6, 5.35, 1.15, C.ashTrim, M.STONE);
      mk.box(L / 2 - 2.6, 5.35, 1.0, L / 2 + 2.6, 6.2, 1.12, C.screen, M.SCREEN);
      for (const k of [-2.2, -0.75, 0.75, 2.2]) mk.box(L / 2 + k - 0.14, 4.4, 0, L / 2 + k + 0.14, 5.1, 0.8, C.ashTrim, M.STONE);
      continue;
    }
    const n = Math.max(1, Math.round(L / 3.55)), st = L / n;
    for (let k = 0; k <= n; k++) { const u = clamp(k * st, 0.32, L - 0.32); mk.box(u - 0.62 * (k && k < n ? 1 : 0.5), 1, 0, u + 0.62 * (k && k < n ? 1 : 0.5), H - 1.15, 0.13, C.ash, M.STONE, 195, 235, 'kbt'); }
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) * st;
      mk.box(u - 1.0, 5.68, 0, u + 1.0, 5.86, 0.22, C.ashTrim, M.STONE, 200, 240, 'k');
      mk.box(u - 0.85, 10.72, 0, u + 0.85, 10.86, 0.2, C.ashTrim, M.STONE, 200, 240, 'k');
      for (let j = -2; j < 3; j++) mk.box(u + j * 0.34 - 0.12, 8.85, 0, u + j * 0.34 + 0.12, 9.35, 0.16, C.ashTrim, M.STONE, 190, 240, 'k');
      mk.box(u - 0.9, 9.35, 0, u + 0.9, 9.5, 0.24, C.ashTrim, M.STONE, 200, 240, 'k');
    }
  }
  // set back above it, a plain plastered storey
  const top = grow(main, -3.2);
  block(mk, top, H - 0.8, 18.6, (i, L) => (L < 6 ? [] : spread(L, Math.max(1, Math.round(L / 4.4)), (u) => [{ u0: u - 0.85, u1: u - 0.1, y0: 15.7, y1: 17.3, p: 'w' }, { u0: u + 0.1, u1: u + 0.85, y0: 15.7, y1: 17.3, p: 'w' }])), C.cream, M.PLASTER, hi, { lip: 0.12 });
  band(mk, top, [[0, 18.1], [0.12, 18.2], [0.12, 18.6]], C.cream, M.PLASTER);
  // two-storey wings either side of the portal, each with an arcaded gallery upstairs
  const wing = [p1, p2, w2, w1], wH = 10.4, skipW = new Set([0, 2]);
  block(mk, wing, 0, wH, (i, L) => (i === 1 || i === 3 ? [-1, 0, 1].map((k) => ({ u0: L / 2 + k * 3.1 - 1.25, u1: L / 2 + k * 3.1 + 1.25, y0: 5.3, y1: 8.7, s: 7.2, a: 2, p: 'x', d: 1.7 })).concat([-1.5, -0.5, 0.5, 1.5].map((k) => ({ u0: L / 2 + k * 2.3 - 0.5, u1: L / 2 + k * 2.3 + 0.5, y0: 1.3, y1: 3.7, s: 3, a: 2, p: 'w' }))) : []), ...stone, hi, { trim: C.ashTrim, lip: 0.34, back: 1.9, skip: skipW });
  cornice(wing, wH, skipW);
  if (hi) for (const i of [1, 3]) {
    const L = onWall(mk, wing[i], wing[(i + 1) % 4]);
    for (const k of [-1, 0, 1]) mk.box(L / 2 + k * 3.1 - 1.25, 5.3, -0.24, L / 2 + k * 3.1 + 1.25, 6.15, -0.14, C.screen, M.SCREEN);
    for (const k of [-1.5, -0.5, 0.5, 1.5]) for (const e of [-0.14, 0.14]) mk.cyl(L / 2 + k * 3.1 + e, 5.3, 0.06, 0.09, 0.08, 2, 6, C.marble, M.MARBLE);
    mk.box(L / 2 - 4.9, 4.85, 0, L / 2 + 4.9, 5.12, 0.28, C.ashTrim, M.STONE);
  }
  // the corner portal: a tall flat slab across the sharp corner
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1], pl = Math.hypot(dx, dy), nx = dy / pl, ny = -dx / pl, f = 1.5, e = 0.55;
  const q = (p, k, d) => [p[0] + (dx / pl) * k + nx * d, p[1] + (dy / pl) * k + ny * d];
  const portal = ccw([q(p1, -e, f), q(p2, e, f), q(p2, e, -3.4), q(p1, -e, -3.4)]), pH = 14.2;
  const fi = portal.findIndex((_, i) => { const a = portal[i], b = portal[(i + 1) % 4]; return (b[1] - a[1]) * nx - (b[0] - a[0]) * ny > 4 && Math.abs((b[0] - a[0]) * nx + (b[1] - a[1]) * ny) < 0.2; });
  const PL = lenOf(portal, fi), c = PL / 2;
  block(mk, portal, 0, pH, (i) => (i === fi ? [{ u0: c - 2.35, u1: c + 2.35, y0: 1, y1: 9.6, s: 6.5, a: 2, p: 'x', d: 1.8, n: 10 }] : []), ...stone, hi, { trim: C.ashTrim, lip: 0.34, back: 2.1 });
  cornice(portal, pH);
  onWall(mk, portal[fi], portal[(fi + 1) % 4]);
  if (hi) {
    // moulding round the arch, the balcony with its pierced parapet, the doors under it, steps, medallions
    const A = archPts(c - 2.75, c + 2.75, 6.5, 10.1, true, 10), B = archPts(c - 2.35, c + 2.35, 6.5, 9.6, true, 10);
    for (let k = 0; k + 1 < A.length; k++) mk.quad([B[k][0], B[k][1], 0.16], [B[k + 1][0], B[k + 1][1], 0.16], [A[k + 1][0], A[k + 1][1], 0.16], [A[k][0], A[k][1], 0.16], C.ashTrim, M.STONE, 240);
    for (let k = 0; k + 1 < A.length; k++) mk.quad([A[k + 1][0], A[k + 1][1], 0], [A[k][0], A[k][1], 0], [A[k][0], A[k][1], 0.16], [A[k + 1][0], A[k + 1][1], 0.16], C.ashTrim, M.STONE, 215);
    for (const g2 of [-1, 1]) mk.box(c + g2 * 2.55 - 0.2, 1, 0, c + g2 * 2.55 + 0.2, 6.5, 0.16, C.ashTrim, M.STONE, 200, 235, 'k');
    mk.box(c - 2.35, 4.55, -1.8, c + 2.35, 4.95, 0.05, C.ashTrim, M.STONE);
    mk.box(c - 2.35, 4.95, -0.14, c + 2.35, 5.85, 0, C.screen, M.SCREEN);
    mk.box(c - 1.15, 1, -1.78, c + 1.15, 4.1, -1.66, C.door, M.WOOD);
    mk.box(c - 1.6, 1, -1.78, c - 1.15, 4.55, -1.5, C.ashTrim, M.STONE); mk.box(c + 1.15, 1, -1.78, c + 1.6, 4.55, -1.5, C.ashTrim, M.STONE);
    mk.box(c - 1.2, 5, -1.78, c + 1.2, 7.6, -1.66, C.wood, M.WOOD);
    for (const g2 of [-1, 1]) for (const r of [0, Math.PI / 4]) for (let k = 0; k < 4; k++) {
      const u = c + g2 * 3.35, y = 9.1, a0 = r + (k * Math.PI) / 2, a1 = a0 + Math.PI / 2, d = 0.1 + r * 0.03;
      mk.tri([u, y, d], [u + Math.cos(a0) * 0.62, y + Math.sin(a0) * 0.62, d], [u + Math.cos(a1) * 0.62, y + Math.sin(a1) * 0.62, d], C.ashTrim, M.STONE, 235);
    }
    for (let k = 0; k < 5; k++) mk.box(c - 2.9 - k * 0.12, 0, 0, c + 2.9 + k * 0.12, 1 - k * 0.2, 0.36 + k * 0.32, C.granite, M.GRANITE, 200, 235, 'k');
    lamp(mk, c - 3.5, 4.3, 0); lamp(mk, c + 3.5, 4.3, 0);
    signs.push({ text: 'إدارة الأزهر', kind: 'marble', w: 4.4, h: 1.05, at: mk.toLocal(c, 11.35, 0.2), n: mk.dirToLocal(0, 0, 1) });
  }
  // quarter-round piers that ease the slab into the wings
  mk.cyl(-e - 0.1 + 0.1, 0, -1.5, 1.3, 1.3, wH - 1.2, hi ? 14 : 6, C.ash, M.STONE, 185, 235, true);
  mk.cyl(PL + e - 0.55, 0, -1.5, 1.3, 1.3, wH - 1.2, hi ? 14 : 6, C.ash, M.STONE, 185, 235, true);
  mk.resetFrame();
  return mk;
}

// ---- the Imam Muhammad Abduh Hall (1946)

function buildHall(g, hi, signs) {
  const mk = new Mk(), S = g.parts.find((p) => p.key === 3621);
  if (S) {
    // own axes: a runs north along the west front from its south corner, b runs east into the building
    const O = [2195.9 - g.cx, -355.8 - g.cy], N = [0.4033, 0.9151], E = [0.9151, -0.4033];
    const P = (a, b) => [O[0] + N[0] * a + E[0] * b, O[1] + N[1] * a + E[1] * b], ring = (q) => ccw(q.map(([a, b]) => P(a, b)));
    const inv = (p) => { const x = p[0] - O[0], y = p[1] - O[1]; return [x * N[0] + y * N[1], x * E[0] + y * E[1]]; };
    // which way a side faces, in those axes: [north, east]
    const face = (r, i) => { const p = inv(r[i]), q = inv(r[(i + 1) % r.length]), l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(p[1] - q[1]) / l, (q[0] - p[0]) / l]; };
    const col = [C.panel, M.PANEL], cap = (r, y, h, skip, step = 0.44) => {
      band(mk, r, [[0, y - h - 0.12], [0.07, y - h], [0.17, y - 0.22], [0.36, y - 0.14], [0.36, y]], C.panelTrim, M.PANEL, skip);
      if (hi) flutes(mk, r, 0.12, y - h + 0.1, y - 0.24, step, C.panel, M.PANEL, skip, 0.11);
    };
    const plinth = (r, skip) => band(mk, r, [[0.14, 0], [0.14, 1.35], [0, 1.45]], C.granite, M.GRANITE, skip);
    const teeth = (u, w, y, n = 5) => { for (let k = 0; k < n; k++) mk.box(u - w / 2 + ((k + 0.18) * w) / n, y, 0, u - w / 2 + ((k + 0.82) * w) / n, y + 0.95, 0.12, C.panelTrim, M.PANEL, 185, 240, 'k'); };
    // west range, with the south portal block at one end and the tower corner at the other
    const west = ring([[0, 0], [0, 8.86], [53.7, 8.86], [53.7, 6.1], [47.9, 0]]), wH = 13.5, W = {};
    west.forEach((_, i) => { const [n, e] = face(west, i); W[n < -0.9 ? 'S' : e < -0.9 ? 'W' : e > 0.9 ? 'E' : n > 0.9 ? 'N' : 'C'] = i; });
    const fromS = (L, a) => L - a; // seen from outside, the west front runs north to south
    const WIN = [8.6, 12.85, 17.1, 21.4, 25.7];
    block(mk, west, 0, wH, (i, L) => {
      if (i === W.S) return [{ u0: L / 2 - 1.35, u1: L / 2 + 1.35, y0: 1, y1: 7.5, s: 5.2, a: 2, p: 'x', d: 1.7, n: 9 }];
      if (i === W.W) return WIN.flatMap((a, k) => { const u = fromS(L, a); return [{ u0: u - 1.12, u1: u + 1.12, y0: 6.6, y1: 8.9, p: k % 3 ? 'g' : 'w' }, { u0: u - 1.12, u1: u + 1.12, y0: 1.6, y1: 3.6, p: 'g' }]; })
        .concat([{ u0: fromS(L, 2.4) - 0.42, u1: fromS(L, 2.4) + 0.42, y0: 6.8, y1: 9.3, p: 'x' }], [41.2, 42.5, 43.8].map((a) => ({ u0: fromS(L, a) - 0.3, u1: fromS(L, a) + 0.3, y0: 6.5, y1: 8.9, p: 'g' })));
      if (i === W.C) return [-1.4, 0, 1.4].map((k) => ({ u0: L / 2 + k - 0.32, u1: L / 2 + k + 0.32, y0: 6.5, y1: 8.9, p: 'g' }));
      return [];
    }, ...col, hi, { trim: C.panelTrim, lip: 0.36, back: 2 });
    cap(west, wH, 0.95, new Set([W.E, W.N])); plinth(west, new Set([W.E, W.N]));
    if (hi) {
      const L = onWall(mk, west[W.W], west[(W.W + 1) % 5]);
      WIN.forEach((a, k) => { const u = fromS(L, a); teeth(u, 2.6, 9.15, 6); mk.box(u - 1.25, 6.42, 0, u + 1.25, 6.58, 0.2, C.panelTrim, M.PANEL, 200, 240, 'k'); if (k !== 1) acUnit(mk, u + (k % 2 ? 0.5 : -0.4), 5.75); });
      for (const a of [6.4, 15, 23.6]) mk.cyl(fromS(L, a), 0, 0.16, 0.08, 0.08, wH - 1.1, 6, C.cream, M.PLASTER);
    }
    // bay of three arches standing forward and above the front, near the tower
    {
      const r = ring([[28.3, -0.75], [28.3, 3], [37.6, 3], [37.6, -0.75]]), i = r.findIndex((_, k) => face(r, k)[1] < -0.9), bH = 16.2;
      block(mk, r, 0, bH, (k, L) => (k === i ? [-1.5, 0, 1.5].flatMap((t) => [{ u0: L / 2 + t - 0.52, u1: L / 2 + t + 0.52, y0: 11.5, y1: 13.5, s: 12.9, a: 1, p: 'g' }, { u0: L / 2 + t - 0.5, u1: L / 2 + t + 0.5, y0: 6.5, y1: 9.1, p: 'g' }, { u0: L / 2 + t - 0.5, u1: L / 2 + t + 0.5, y0: 1.7, y1: 3.8, p: 'g' }]) : []), ...col, hi, { trim: C.panelTrim, lip: 0.36 });
      cap(r, bH, 0.95); plinth(r); band(mk, r, [[0, 10.6], [0.25, 10.7], [0.25, 10.95], [0, 11]], C.panelTrim, M.PANEL);
    }
    // the south portal: a slab with a deep carved cornice, a keel arch on marble columns
    {
      const r = ring([[-0.85, 1.05], [-0.85, 7.8], [0.6, 7.8], [0.6, 1.05]]), i = r.findIndex((_, k) => face(r, k)[0] < -0.9), sH = 11.2, a = r[i], b = r[(i + 1) % 4], PL = lenOf(r, i), c = PL / 2;
      block(mk, r, 0, sH, (k) => (k === i ? [{ u0: c - 1.45, u1: c + 1.45, y0: 0.6, y1: 7.6, s: 5.3, a: 2, p: 'x', d: 1.35, n: 9 }] : []), ...col, hi, { trim: C.panelTrim, lip: 0.36, back: 1.38, skip: new Set([(i + 2) % 4]) });
      const skip = new Set([(i + 2) % 4]);
      band(mk, r, [[0, sH - 1.75], [0.08, sH - 1.65], [0.42, sH - 0.35], [0.55, sH - 0.25], [0.55, sH]], C.panelTrim, M.PANEL, skip);
      if (hi) {
        flutes(mk, r, 0.2, sH - 1.6, sH - 0.36, 0.4, C.panel, M.PANEL, skip, 0.2);
        onWall(mk, a, b);
        teeth(c, 4.2, 8.05, 11);
        for (const s of [-1, 1]) {
          mk.box(c + s * 2.25 - 0.09, 0.6, 0, c + s * 2.25 + 0.09, 9.1, 0.1, C.panelTrim, M.PANEL, 200, 235, 'k');
          mk.cyl(c + s * 1.62, 0.6, 0.12, 0.2, 0.18, 3.9, 10, C.marble, M.MARBLE); mk.cyl(c + s * 1.62, 4.5, 0.12, 0.18, 0.36, 0.7, 8, C.panelTrim, M.PANEL, 200, 240, true);
          lamp(mk, c + s * 2.8, 4.4, 0);
        }
        mk.box(c - 2.34, 9.05, 0, c + 2.34, 9.2, 0.12, C.panelTrim, M.PANEL, 200, 240, 'k');
        const A = archPts(c - 1.85, c + 1.85, 5.3, 8, true, 9), B = archPts(c - 1.45, c + 1.45, 5.3, 7.6, true, 9);
        for (let k = 0; k + 1 < A.length; k++) mk.quad([B[k][0], B[k][1], 0.1], [B[k + 1][0], B[k + 1][1], 0.1], [A[k + 1][0], A[k + 1][1], 0.1], [A[k][0], A[k][1], 0.1], C.panelTrim, M.PANEL, 240);
        mk.box(c - 1.45, 0.6, -1.33, c + 1.45, 5.2, -1.2, C.panelDark, M.PANEL); mk.box(c - 1.05, 0.6, -1.2, c + 1.05, 3.6, -1.1, C.door, M.WOOD);
        mk.box(c - 1.3, 3.7, -1.2, c + 1.3, 4.4, -1.05, C.panelTrim, M.PANEL); mk.box(c - 0.32, 5.3, -1.33, c + 0.32, 6.5, -1.22, C.glass, M.GLASS);
        for (let k = 0; k < 3; k++) mk.box(c - 2.2 - k * 0.15, 0, 0, c + 2.2 + k * 0.15, 0.6 - k * 0.2, 0.5 + k * 0.34, C.granite, M.GRANITE, 200, 235, 'k');
      }
    }
    // the fan: twelve flat bays bent round the seats, each with a tall arched light between two slim ones
    const Z = [35, 18.3], rad = 30.4, a0 = Math.atan2(8.9 - Z[1], 6.7 - Z[0]) + TAU, a1 = Math.atan2(49.2 - Z[1], 41.6 - Z[0]), nb = 12, fan = [[41.6, 8.9]];
    for (let k = 0; k <= nb; k++) { const a = lerp(a0, a1, k / nb); fan.push([Z[0] + Math.cos(a) * rad, Z[1] + Math.sin(a) * rad]); }
    const F = ring(fan), fH = 16, flat = new Set(F.map((_, i) => i).filter((i) => lenOf(F, i) > 8));
    block(mk, F, 0, fH, (i, L) => (flat.has(i) ? [] : [{ u0: L / 2 - 0.72, u1: L / 2 + 0.72, y0: 6.6, y1: 11, s: 10, a: 1, p: 'g' }, ...[-1.42, 1.42].flatMap((t) => [{ u0: L / 2 + t - 0.3, u1: L / 2 + t + 0.3, y0: 6.6, y1: 8.9, p: 'g' }]), ...[-1.3, 0, 1.3].map((t) => ({ u0: L / 2 + t - 0.42, u1: L / 2 + t + 0.42, y0: 2.8, y1: 4.7, p: 'x' }))]), ...col, hi, { trim: C.panelTrim, lip: 0.36, para: 1 });
    cap(F, fH, 1.05, flat); plinth(F, flat);
    band(mk, F, [[0, 2.2], [0.16, 2.3], [0.16, 2.5], [0, 2.55]], C.panelTrim, M.PANEL, flat);
    if (hi) F.forEach((_, i) => { if (flat.has(i)) return; const L = onWall(mk, F[i], F[(i + 1) % F.length]); teeth(L / 2, 3.4, 11.6, 9); mk.box(L / 2 - 1.9, 6.35, 0, L / 2 + 1.9, 6.52, 0.2, C.panelTrim, M.PANEL, 200, 240, 'k'); mk.box(L / 2 - 1.78, 6.5, 0, L / 2 - 1.86 + 0.16, 11.6, 0.08, C.panelTrim, M.PANEL, 200, 235, 'k'); mk.box(L / 2 + 1.7, 6.5, 0, L / 2 + 1.86, 11.6, 0.08, C.panelTrim, M.PANEL, 200, 235, 'k'); });
    // north range on Al-Azhar Street
    const north = ring([[41.6, 8.86], [41.6, 49.2], [41.7, 53], [45.7, 52.9], [45.7, 51.1], [54.4, 51], [53.7, 8.86]]), ni = north.findIndex((_, i) => face(north, i)[0] > 0.9 && lenOf(north, i) > 30);
    block(mk, north, 0, wH, (i, L) => (i === ni ? spread(L, 8, (u) => [{ u0: u - 0.8, u1: u + 0.8, y0: 5.6, y1: 9.3, s: 8.5, a: 1, p: 'g' }, { u0: u - 0.8, u1: u + 0.8, y0: 1.8, y1: 3.8, p: 'w' }]) : face(north, i)[1] > 0.9 && lenOf(north, i) > 6 ? spread(L, 2, (u) => [{ u0: u - 0.8, u1: u + 0.8, y0: 6.4, y1: 8.8, p: 'g' }]) : []), ...col, hi, { trim: C.panelTrim, lip: 0.36 });
    cap(north, wH, 0.95, new Set(north.map((_, i) => i).filter((i) => { const f = face(north, i); return f[1] < -0.9 || f[0] < -0.9; }))); plinth(north, new Set(north.map((_, i) => i).filter((i) => face(north, i)[1] < -0.9)));
    if (hi) { const L = onWall(mk, north[ni], north[(ni + 1) % north.length]); for (let k = 0; k < 8; k++) { teeth(((k + 0.5) * L) / 8, 2.4, 9.7, 6); mk.box(((k + 0.5) * L) / 8 - 1.2, 5.38, 0, ((k + 0.5) * L) / 8 + 1.2, 5.55, 0.2, C.panelTrim, M.PANEL, 200, 240, 'k'); } for (const u of [L * 0.25, L * 0.5, L * 0.75]) lamp(mk, u, 3.9, 0); }
    // the roof steps up over the stage: a low tier, the high one behind it, and the tall block at the south end
    const tier = (q, y0, y1, ops) => { const r = ring(q); block(mk, r, y0, y1, ops, ...col, hi, { trim: C.panelTrim, lip: 0.28 }); band(mk, r, [[0, y1 - 0.5], [0.28, y1 - 0.32], [0.28, y1]], C.panelTrim, M.PANEL); return r; };
    tier([[7.3, 3.1], [7.3, 8], [40, 8], [40, 3.1]], wH - 1, 18.1);
    const hiT = ring([[16, 5.4], [16, 24], [41, 24], [41, 5.4]]);
    tier([[16, 5.4], [16, 24], [41, 24], [41, 5.4]], wH - 1, 21.2, (i, L) => (face(hiT, i)[1] < -0.9 ? [-1.5, 0, 1.5].map((t) => ({ u0: L * 0.28 + t - 0.42, u1: L * 0.28 + t + 0.42, y0: 18.5, y1: 19.7, s: 19.2, a: 1, p: 'g' })) : []));
    const tall = ring([[6.2, 4.4], [6.2, 11.6], [17, 11.6], [17, 4.4]]);
    block(mk, tall, wH - 1, 24, (i, L) => (face(tall, i)[0] < -0.9 ? [{ u0: L * 0.55 - 0.45, u1: L * 0.55 + 0.45, y0: 20.8, y1: 21.6, p: 'x' }, { u0: L * 0.5 - 0.35, u1: L * 0.5 + 0.35, y0: 14.6, y1: 16.9, p: 'x' }] : []), ...col, hi, { trim: C.panelTrim, lip: 0.36 });
    cap(tall, 24, 0.85);
    { const r = ring([[36.5, 1.6], [36.5, 6], [42.5, 6], [42.5, 1.6]]); block(mk, r, wH - 0.8, 17.4, null, ...col, hi, { trim: C.panelTrim }); }
    if (hi) { // the university's name in metal letters on the high roof, read from the mosque side
      const p = P(31, 5.3), q = P(26, 5.3), n = [-E[0], 0, E[1]];
      signs.push({ text: 'جامعة الأزهر', kind: 'metal', w: 8.6, h: 1.25, at: [(p[0] + q[0]) / 2, 21.95, -(p[1] + q[1]) / 2], n });
    }
    // ---- the tower
    const T0 = [45.2, 5.6], oct = (h, f2) => ring([[h, f2], [f2, h], [-f2, h], [-h, f2], [-h, -f2], [-f2, -h], [f2, -h], [h, -f2]].map(([a, b]) => [T0[0] + a, T0[1] + b]));
    const sh = oct(3.65, 1.8), wide = (i) => lenOf(sh, i) > 3;
    block(mk, sh, wH - 1.2, 29.9, (i, L) => (wide(i) ? [{ u0: L / 2 - 0.27, u1: L / 2 + 0.27, y0: 14, y1: 23.8, s: 23.4, a: 1, p: 'g', d: 0.4 }] : []), ...col, hi, { para: 0.05 });
    sh.forEach((p, i) => {
      if (!wide(i)) return;
      const L = onWall(mk, p, sh[(i + 1) % 8]), u = L / 2, y = 27.5, seg = hi ? 14 : 8;
      if (hi) {
        for (const s of [-1, 1]) mk.box(u + s * 0.75 - 0.09, 14, 0, u + s * 0.75 + 0.09, 25.7, 0.08, C.panelTrim, M.PANEL, 210, 240, 'k');
        for (const k of [-1, 0, 1]) mk.box(u + k * 0.34 - 0.11, 24.5, 0, u + k * 0.34 + 0.11, 25.3, 0.14, C.panelTrim, M.PANEL, 195, 240, 'k');
        for (const r of [0, Math.PI / 4]) for (let k = 0; k < 4; k++) { const b0 = r + (k * Math.PI) / 2, b1 = b0 + Math.PI / 2, d = 0.07 + r * 0.02; mk.tri([u, y, d], [u + Math.cos(b0) * 1.28, y + Math.sin(b0) * 1.28, d], [u + Math.cos(b1) * 1.28, y + Math.sin(b1) * 1.28, d], C.panelTrim, M.PANEL, 235); }
      }
      for (let k = 0; k < seg; k++) { const b0 = (k / seg) * TAU, b1 = ((k + 1) / seg) * TAU; mk.tri([u, y, 0.13], [u + Math.cos(b0) * 0.8, y + Math.sin(b0) * 0.8, 0.13], [u + Math.cos(b1) * 0.8, y + Math.sin(b1) * 0.8, 0.13], C.glass, M.GLASS, 190); }
    });
    band(mk, sh, [[0, 29.3], [0.1, 29.4], [0.1, 30.7], [0.18, 30.8], [0.5, 32.1], [0.5, 32.4]], C.panelTrim, M.PANEL);
    if (hi) { flutes(mk, sh, 0.24, 30.95, 32.05, 0.4, C.panel, M.PANEL, null, 0.16); flutes(mk, sh, 0.1, 29.6, 30.5, 0.62, C.panel, M.PANEL, null, 0.07); }
    lid(mk, grow(sh, 0.5), 32.4, C.panelTrim, M.PANEL);
    const gal = grow(sh, 0.12), inG = grow(gal, -0.42), bays = (i) => (wide(i) ? 3 : 2), y3 = 34.5, y4 = 36.4;
    const arches = (i, L) => spread(L, bays(i), (u) => { const w = L / bays(i) / 2 - 0.13; return [{ u0: u - w, u1: u + w, y0: y3, y1: 35.6, s: 34.85, a: 2, p: 'o', d: 0.42 }]; });
    for (let i = 0; i < 8; i++) {
      const k = (i + 1) % 8, L = onWall(mk, gal[i], gal[k]), n = bays(i);
      if (hi) {
        const back = mk.i.length; // the open arches must not get the dark sheet the solid walls have
        wall(mk, gal[i], gal[k], y3, y4, arches(i, L), ...col, true); mk.i.splice(back, 6);
        const b2 = mk.i.length, Li = lenOf(inG, i); wall(mk, inG[k], inG[i], y3, y4, arches(i, Li).map((o) => ({ ...o, d: 0.01 })), ...col, true); mk.i.splice(b2, 6);
      } else { onWall(mk, gal[i], gal[k]); mk.quad([0, 35.1, 0], [L, 35.1, 0], [L, y4, 0], [0, y4, 0], ...col, 225); }
      onWall(mk, gal[i], gal[k]);
      for (let j = 0; j < n; j++) { const u = (j * L) / n; mk.cyl(u, 32.4, -0.2, 0.17, 0.15, y3 - 32.4 + (hi ? 0 : 0.7), hi ? 8 : 4, C.panelTrim, M.PANEL); if (hi) mk.box(u - 0.24, y3 - 0.22, -0.44, u + 0.24, y3, 0.04, C.panelTrim, M.PANEL, 200, 240, 't'); }
    }
    lid(mk, inG, y4 - 0.1, C.panelDark, M.PANEL, true);
    band(mk, gal, [[0, 36.2], [0.14, 36.4], [0.3, 36.7], [0.72, 37.6], [0.86, 37.7], [0.86, 38.2]], C.panelTrim, M.PANEL);
    if (hi) flutes(mk, gal, 0.45, 36.75, 37.55, 0.42, C.panel, M.PANEL, null, 0.2);
    lid(mk, grow(gal, 0.86), 38.2, C.panelTrim, M.PANEL);
    crest(mk, gal, 0.74, 38.2, 0.62, hi ? 0.5 : 1.5, C.panelTrim, M.PANEL);
    mk.resetFrame();
    const [tx, ty] = P(T0[0], T0[1]), tz = -ty, sg = hi ? 28 : 12;
    mk.lathe(tx, tz, [[3.5, 38.2, 200], [3.5, 38.55], [3.1, 38.7], [2.72, 39.2, 215], [2.72, 39.45]], sg, C.panelTrim, M.PANEL);
    mk.lathe(tx, tz, Array.from({ length: hi ? 10 : 5 }, (_, k, m = hi ? 9 : 4) => [2.72 * Math.cos((k / m) * Math.PI / 2), 39.45 + 2.75 * Math.sin((k / m) * Math.PI / 2)]), sg, C.dome, M.PANEL);
    mk.cyl(tx, 42.1, tz, 0.3, 0.07, 0.75, 8, C.brass, M.BRASS); mk.cyl(tx, 42.8, tz, 0.06, 0.05, 0.7, 6, C.brass, M.BRASS);
    if (hi) { // open crescent, turned to the street
      const c = [N[0], -N[1]];
      for (let k = 0; k < 12; k++) for (const s of [1, -1]) {
        const b0 = -1.2 + (k / 12) * 5.5, b1 = -1.2 + ((k + 1) / 12) * 5.5, pt = (b, r) => [tx + Math.cos(b) * r * c[0], 43.85 + Math.sin(b) * r, tz + Math.cos(b) * r * c[1]], th = (j) => 0.03 + 0.09 * Math.sin((j / 12) * Math.PI);
        const q = [pt(b0, 0.42 - th(k)), pt(b0, 0.42), pt(b1, 0.42), pt(b1, 0.42 - th(k + 1))];
        s > 0 ? mk.quad(...q, C.brass, M.BRASS, 235) : mk.quad(q[3], q[2], q[1], q[0], C.brass, M.BRASS, 235);
      }
    }
  }
  // the low cream buildings in the garden; the long one has white pierced screens under round arches
  for (const K of g.parts) {
    if (K.key === 3621) continue;
    const r = K.loc, H = K.h, big = K.key === 4590, arch = (u) => ({ u0: u - 1, u1: u + 1, y0: 0.5, y1: 2.9, s: 1.9, a: 1, p: 'v', d: 0.15 });
    block(mk, r, 0, H, (i, L) => (L > 20 ? [0.12, 0.42, 0.58, 0.88].map((t) => arch(L * t)) : big ? [arch(L / 2)] : L > 9 ? [{ u0: L * 0.3 - 0.6, u1: L * 0.3 + 0.6, y0: 1, y1: 2.1, p: 'w', d: 0.15 }, { u0: L * 0.7 - 0.55, u1: L * 0.7 + 0.55, y0: 0.05, y1: 2.2, p: 'k', d: 0.15 }] : []), C.cream, M.PLASTER, hi, { lip: 0.18, trim: C.marble, para: 0.4 });
    band(mk, r, [[0, H - 0.4], [0.18, H - 0.3], [0.18, H]], C.marble, M.MARBLE);
    r.forEach((p, i) => {
      const L = onWall(mk, p, r[(i + 1) % r.length]);
      if (L < 20) return;
      for (const t of [0.27, 0.73]) { // stone gates with a keel arch
        mk.box(L * t - 1.7, 0, -0.1, L * t + 1.7, H + 0.7, 0.45, C.panel, M.PANEL);
        if (!hi) { mk.box(L * t - 0.75, 0, 0.45, L * t + 0.75, 2.9, 0.5, C.dark, M.PLASTER); continue; }
        const A = archPts(L * t - 0.8, L * t + 0.8, 2, 3.2, true, 6);
        for (let k = 0; k + 1 < A.length; k++) mk.quad([A[k][0], 0, 0.47], [A[k + 1][0], 0, 0.47], [A[k + 1][0], A[k + 1][1], 0.47], [A[k][0], A[k][1], 0.47], C.door, M.WOOD, 170);
      }
    });
  }
  mk.resetFrame();
  return mk;
}

// ---- the faculties

// Rows of windows by storey. style: 'n' plain rows, 'p' tall piers with deep-set windows, 's' a stair strip in the middle, 'b' blank
const LOOK = {
  3589: { 11: 'p', 7: 'b', 8: 'p', 6: 'd' },
  4574: { 7: 'd', 4: 'o', 5: 'b' },
  4572: { 16: 'n' },
  3622: { 0: 's', 2: 's' },
};
function buildFaculties(g, hi, signs) {
  const mk = new Mk(), col = [C.pale, M.PANEL];
  for (const part of g.parts) {
    const look = LOOK[part.key] || {}, H = part.h, rows = 4, fl = (H - 1.5) / rows, src = part.loc;
    // the mapped outline is in file order; find its first corner again after any turn-round
    const site = SITE.univ.at.find((q) => q[0] === part.key), fx = site[1] - g.cx, fy = site[2] - g.cy;
    let z = 0; src.forEach((p, i) => { if (Math.hypot(p[0] - fx, p[1] - fy) < Math.hypot(src[z][0] - fx, src[z][1] - fy)) z = i; });
    const r = src.map((_, i) => src[(i + z) % src.length]), kind = (i, L) => (L < 3.4 ? 'b' : look[i] || 'n');
    const nBay = (k, L) => Math.max(1, Math.round(L / (k === 'p' ? 4.5 : 4.15)));
    const doorAt = (L, n) => ((Math.floor(n / 2) + 0.5) * L) / n;
    const ops = (i, L) => {
      const k = kind(i, L), n = nBay(k, L), o = [];
      if (k === 'b') return o;
      if (k === 'o') return [{ u0: L / 2 - 0.55, u1: L / 2 + 0.55, y0: H - 4.6, y1: H - 3.5, s: H - 4.05, a: 1, p: 'x' }];
      for (let b = 0; b < n; b++) {
        const u = ((b + 0.5) * L) / n, mid = k === 's' && b === n >> 1;
        for (let f = 0; f < rows; f++) {
          const y = 1.25 + f * fl, h1 = hash(i * 17 + b, f + part.key);
          if (k === 'd' && f === 0 && Math.abs(u - doorAt(L, n)) < 0.1) { o.push({ u0: u - 1.3, u1: u + 1.3, y0: 0.4, y1: 3.5, p: 'k', d: 0.7 }); continue; }
          if (mid) { if (f) o.push({ u0: u - 1, u1: u + 1, y0: y + 0.1, y1: y + 2.5, p: 'x', d: 0.5 }); else o.push({ u0: u - 1, u1: u + 1, y0: 0.4, y1: 3.3, p: 'k', d: 0.6 }); continue; }
          if (k === 'p') o.push({ u0: u - 1.15, u1: u + 1.15, y0: y + (f === 3 ? 0.2 : 0.45), y1: y + (f === 3 ? 2.6 : 2.05), p: h1 < 0.7 ? 'g' : 'w', d: f === 3 ? 0.55 : 0.3 });
          else o.push({ u0: u - 0.78, u1: u + 0.78, y0: y, y1: y + 2, p: h1 < 0.55 ? 'w' : 'g' });
        }
      }
      return o;
    };
    block(mk, r, 0, H, ops, ...col, hi, { trim: C.panelTrim, lip: 0.22, back: 0.85 });
    band(mk, r, [[0, H - 0.75], [0.1, H - 0.65], [0.12, H - 0.3], [0.22, H - 0.22], [0.22, H]], C.panelTrim, M.PANEL);
    band(mk, r, [[0.1, 0], [0.1, 0.95], [0, 1.02]], C.granite, M.GRANITE);
    for (let i = 0; i < r.length; i++) {
      const L = onWall(mk, r[i], r[(i + 1) % r.length]), k = kind(i, L), n = nBay(k, L);
      if (k === 'p') {
        for (let b = 0; b <= n; b++) { const u = clamp((b * L) / n, 0.34, L - 0.34); mk.box(u - 0.34, 0, 0, u + 0.34, H - 0.8, 0.85, C.panelTrim, M.PANEL, 190, 235, 'kbt'); }
        mk.box(0, H - 1.05, 0, L, H - 0.72, 0.95, C.panelTrim, M.PANEL, 200, 240, 'k');
      }
      if (k === 'b' && L > 12) for (const t of [0.34, 0.67]) mk.box(L * t - 0.1, 1, 0, L * t + 0.1, H - 0.8, 0.09, C.panelTrim, M.PANEL, 200, 235, 'kbt');
      if (k === 's') { const u = ((n >> 1) + 0.5) * (L / n); for (const s of [-1, 1]) mk.box(u + s * 1.75 - 0.22, 0, 0, u + s * 1.75 + 0.22, H - 0.8, 0.45, C.panelTrim, M.PANEL, 195, 235, 'kbt'); }
      if (!hi || k === 'b' || k === 'o') continue;
      if (k !== 'p') for (let b = 0; b < n; b++) {
        const u = ((b + 0.5) * L) / n;
        if (k === 's' && b === n >> 1) continue;
        for (let f = 0; f < rows; f++) {
          const y = 1.25 + f * fl;
          if (k === 'd' && f === 0 && Math.abs(u - doorAt(L, n)) < 0.1) continue;
          mk.box(u - 0.95, y - 0.16, 0, u + 0.95, y, 0.2, C.panelTrim, M.PANEL, 200, 240, 'kb');
          if (hash(b * 7 + i, f * 3 + part.key) > 0.86) acUnit(mk, u + 0.2, y - 0.85);
        }
      }
      if (k === 'd') {
        const u = doorAt(L, n);
        for (const s of [-1, 1]) { mk.box(u + s * 1.62 - 0.3, 0, 0, u + s * 1.62 + 0.3, 5.1, 0.55, C.panelTrim, M.PANEL, 190, 235, 'k'); lamp(mk, u + s * 1.62, 3.1, 0.55); }
        mk.box(u - 1.32, 3.5, 0, u + 1.32, 3.85, 0.5, C.panelTrim, M.PANEL); mk.box(u - 2.1, 5.1, 0, u + 2.1, 5.35, 0.75, C.panelTrim, M.PANEL);
        for (let s = 0; s < 2; s++) mk.box(u - 1.9 - s * 0.2, 0, 0, u + 1.9 + s * 0.2, 0.4 - s * 0.2, 0.95 + s * 0.35, C.granite, M.GRANITE, 200, 235, 'k');
        // the marble name over the Sharia faculty's door
        if (part.key === 4574) signs.push({ text: 'كلية الشريعة', kind: 'marble', w: 2.6, h: 0.95, at: mk.toLocal(u, 4.45, 0.36), n: mk.dirToLocal(0, 0, 1) });
      }
    }
    // stair heads and tanks on the flat roofs
    const [mx, my] = r.reduce((s, p) => [s[0] + p[0] / r.length, s[1] + p[1] / r.length], [0, 0]);
    let bi = 0; for (let i = 1; i < r.length; i++) if (lenOf(r, i) > lenOf(r, bi)) bi = i;
    const L = onWall(mk, r[bi], r[(bi + 1) % r.length]);
    for (const t of [0.3, 0.72]) mk.box(L * t - 2, H - 0.75, -6.4, L * t + 2, H + 2, -3, C.pale, M.PANEL);
    mk.resetFrame();
  }
  return mk;
}

// ---- both levels of detail for every group

const BUILD = { admin: buildAdmin, hall: buildHall, univ: buildFaculties };
export function buildAzharGeos(prepData, T) {
  const out = {};
  for (const k in BUILD) {
    if (!prepData[k]) continue;
    const signs = [];
    out[k] = { far: BUILD[k](prepData[k], false, []).geo(T), near: BUILD[k](prepData[k], true, signs).geo(T), signs, meta: prepData[k] };
  }
  return out;
}

// ---- Arabic lettering: ink on marble over the doors, metal letters in a frame on the roof

function signMesh(T, s, origin) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'), metal = s.kind === 'metal';
  c.width = metal ? 1024 : 512; c.height = Math.round((c.width * s.h) / s.w);
  const g = c.getContext('2d'), W = c.width, H = c.height;
  if (!g) return null;
  if (!metal) { g.fillStyle = '#d9d5cb'; g.fillRect(0, 0, W, H); g.strokeStyle = '#a89f8d'; g.lineWidth = 8; g.strokeRect(8, 8, W - 16, H - 16); }
  else { g.strokeStyle = '#2c2a27'; g.lineWidth = 7; g.strokeRect(4, 4, W - 8, H - 8); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = metal ? '#1f1e1c' : '#4d5156';
  g.font = `700 ${Math.round(H * (metal ? 0.66 : 0.56))}px "Amiri","Reem Kufi","Noto Naskh Arabic","Geeza Pro","Arabic Typesetting",serif`;
  g.fillText(s.text, W / 2, H * 0.52, W * 0.9);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new T.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0, emissiveMap: tex, emissive: new T.Color(0xffd9a0), emissiveIntensity: 0, alphaTest: metal ? 0.4 : 0, side: metal ? T.DoubleSide : T.FrontSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const geo = new T.PlaneGeometry(s.w, s.h), mesh = new T.Mesh(geo, mat);
  mesh.position.set(origin[0] + s.at[0], origin[1] + s.at[1], origin[2] + s.at[2]);
  mesh.rotation.y = Math.atan2(s.n[0], s.n[2]);
  mesh.receiveShadow = true; mesh.visible = false; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
  return { mesh, mat, tex, geo };
}

export async function initAzharUniv(w, getMarks, prepData) {
  const { T, S, U, cam, phone, mons, gy, dirty } = w;
  while (!getMarks || !getMarks()) await new Promise((r) => setTimeout(r, 120));
  const { mat } = getMarks(), data = prepData || prepAzharUniv({ BL: w.BL }), built = buildAzharGeos(data, T), items = [], boards = [];
  for (const k in built) {
    const e = built[k], m = e.meta, o = [m.cx, typeof gy === 'function' ? gy(m.cx, m.cy) : 0, -m.cy];
    const add = (geo, on) => {
      const q = new T.Mesh(geo, mat);
      q.position.set(...o); q.castShadow = q.receiveShadow = true; q.renderOrder = 21; q.visible = on; q.userData.name = m.name; q.matrixAutoUpdate = false; q.updateMatrix();
      S.add(q); if (mons) mons.push(q);
      return q;
    };
    const far = add(e.far, true), near = add(e.near, false), signs = [];
    for (const s of e.signs) { const b = signMesh(T, s, o); if (b) { b.mesh.userData.name = m.name; S.add(b.mesh); signs.push(b.mesh); boards.push(b); } }
    items.push({ x: o[0], z: o[2], r: m.r, far, near, signs, on: false });
  }
  const NR = phone ? 300 : 560;
  let night = -1;
  const frame = () => {
    const p = cam.position;
    let ch = false;
    for (const it of items) {
      const d = Math.hypot(p.x - it.x, p.z - it.z, p.y > 60 ? (p.y - 60) * 0.8 : 0) - it.r, on = d < NR + (it.on ? 14 : -14);
      if (on === it.on) continue;
      it.on = it.near.visible = on; it.far.visible = !on; ch = true;
      for (const s of it.signs) s.visible = on;
    }
    const nt = U?.uNight?.value || 0;
    if (Math.abs(nt - night) > 0.005) { night = nt; for (const b of boards) b.mat.emissiveIntensity = nt * 0.4; }
    if (ch && typeof dirty === 'function') dirty();
  };
  const dispose = () => {
    for (const it of items) for (const q of [it.far, it.near]) { S.remove(q); q.geometry.dispose(); const i = mons ? mons.indexOf(q) : -1; if (i >= 0) mons.splice(i, 1); }
    for (const b of boards) { S.remove(b.mesh); b.geo.dispose(); b.mat.dispose(); b.tex.dispose(); }
  };
  frame();
  if (typeof dirty === 'function') dirty();
  return { frame, meshes: [...items.flatMap((i) => [i.far, i.near]), ...boards.map((b) => b.mesh)], dispose };
}
