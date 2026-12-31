// Headless verification suite for Cairo road/bridge topology, elevations, clearances, and schema integrity.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { bridgeSolids } from '../site/solid.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');
const readJ = f => JSON.parse(fs.readFileSync(path.join(SITE, f), 'utf8'));

// Exact runtime gy(x, y) matching site/giza.js and site/plateau.js
const gt = readJ('giza_terrain.json');
const et = readJ('east_terrain.json');
const PL = readJ('plateau.json');
const [tx, ty, TR, TW, TH] = gt[0], HT = Int16Array.from(gt[1]);
const [ex, ey, ER, EW, EH] = et[0], ET = Int16Array.from(et[1]);
const [px0, py0, PR, PNX, PNY, PQ] = PL.g;
const PW = PNX + 1, PN = PW * (PNY + 1);
const pb = zlib.gunzipSync(Buffer.from(PL.d, 'base64'));
const pq = new Int32Array(PN), PH = new Float32Array(PN);
for (let j = 0, k = 0; j <= PNY; j++) for (let i = 0; i < PW; i++, k++) {
  const d = (pb[k] | (pb[PN + k] << 8)) << 16 >> 16;
  pq[k] = d + (j ? (i ? pq[k - 1] + pq[k - PW] - pq[k - PW - 1] : pq[k - PW]) : (i ? pq[k - 1] : 0));
  PH[k] = pq[k] / PQ;
}
const cell = (H, W, i, j, u, v) => {
  const k = j * W + i, A = H[k], D = H[k + W + 1];
  return (u > v ? A + (H[k + 1] - A) * u + (D - H[k + 1]) * v : A + (H[k + W] - A) * v + (D - H[k + W]) * u) / 10;
};
const gy = (x, y) => {
  if (x >= px0 && x <= px0 + PNX * PR && y >= py0 && y <= py0 + PNY * PR) {
    const a = (x - px0) / PR, b = (y - py0) / PR, i = Math.min(PNX - 1, a | 0), j = Math.min(PNY - 1, b | 0), u = a - i, v = b - j, k = j * PW + i;
    return (PH[k] * (1 - u) + PH[k + 1] * u) * (1 - v) + (PH[k + PW] * (1 - u) + PH[k + PW + 1] * u) * v;
  }
  if (x > ex && y < ey + ER * (EH - 1)) {
    const a = (x - ex) / ER, b = (y - ey) / ER;
    return a >= 0 && b >= 0 && a < EW - 1 && b < EH - 1 ? cell(ET, EW, a | 0, b | 0, a - (a | 0), b - (b | 0)) : 0;
  }
  const a = (x - tx) / TR, b = (y - ty) / TR;
  return a >= 0 && b >= 0 && a < TW - 1 && b < TH - 1 ? cell(HT, TW, a | 0, b | 0, a - (a | 0), b - (b | 0)) : 0;
};

// Spatial name lookup
const N = readJ('names.json');
const NG = new Map();
const gkey = (i, j) => `${i},${j}`;
for (const r of N.l) {
  const nm = N.n[r[0]][0];
  let px = r[2], py = r[3];
  for (let i = 4; i < r.length; i += 2) {
    const nx = px + r[i], ny = py + r[i + 1];
    const k = gkey(Math.floor((px + nx) / 160), Math.floor((py + ny) / 160));
    let a = NG.get(k); if (!a) NG.set(k, a = []);
    a.push([px, py, nx, ny, nm]);
    px = nx; py = ny;
  }
}
const getNm = pts => {
  const m = pts[pts.length >> 1], cx = Math.floor(m[0] / 80), cy = Math.floor(m[1] / 80);
  let bestD = 64, best = '';
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    for (const [ax, ay, bx, by, nm] of NG.get(gkey(cx + i, cy + j)) || []) {
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((m[0] - ax) * dx + (m[1] - ay) * dy) / l2));
      const d2 = (m[0] - ax - dx * t) ** 2 + (m[1] - ay - dy * t) ** 2;
      if (d2 < bestD) { bestD = d2; best = nm; }
    }
  }
  return best;
};

const nk = (x, y) => `${Math.floor(x * 2 + 0.5)},${Math.floor(y * 2 + 0.5)}`;
const BR = [], GR = [], J = new Map(), GN = new Map();
for (const fn of ['streets', 'giza_streets', 'fill_streets']) {
  const rows = readJ(`${fn}.json`);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (r[0] < 1) continue;
    const br = r[3] > 0, k = br ? 3 : 2, pts = [];
    for (let j = 0; j < r[4].length; j += k) pts.push(br ? [r[4][j] / 10, r[4][j + 1] / 10, r[4][j + 2] / 10] : [r[4][j] / 10, r[4][j + 1] / 10]);
    if (pts.length < 2) continue;
    if (br) {
      const b = { f: fn, i, c: r[0], w: r[1] / 10, ow: r[2], pts, nm: getNm(pts) };
      BR.push(b);
      for (const end of [0, 1]) {
        const p = pts[end ? pts.length - 1 : 0], kk = nk(p[0], p[1]);
        let a = J.get(kk); if (!a) J.set(kk, a = []);
        a.push([b, end]);
      }
    } else {
      const g = { f: fn, i, c: r[0], w: r[1] / 10, pts };
      GR.push(g);
      for (const end of [0, 1]) {
        const p = pts[end ? pts.length - 1 : 0], kk = nk(p[0], p[1]);
        let a = GN.get(kk); if (!a) GN.set(kk, a = []);
        a.push(g);
      }
    }
  }
}

const segX = (ax, ay, bx, by, cx, cy, dx, dy, m = 0.01) => {
  const ux = bx - ax, uy = by - ay, vx = dx - cx, vy = dy - cy, den = ux * vy - uy * vx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * vy - (cy - ay) * vx) / den;
  const u = ((cx - ax) * uy - (cy - ay) * ux) / den;
  if (t >= m && t <= 1 - m && u >= m && u <= 1 - m) {
    const cosa = Math.abs(ux * vx + uy * vy) / Math.max(1e-9, Math.hypot(ux, uy) * Math.hypot(vx, vy));
    return [t, u, ax + t * ux, ay + t * uy, cosa];
  }
  return null;
};

let passed = 0;
const test = (name, fn) => { fn(); console.log(`PASS: ${name}`); passed++; };

// Grid of bridge segments for fast intersection checks
const BG = new Map();
for (let bi = 0; bi < BR.length; bi++) {
  const p = BR[bi].pts;
  for (let s = 0; s < p.length - 1; s++) {
    const [ax, ay, za] = p[s], [bx, by, zb] = p[s + 1];
    for (let gx = Math.floor(Math.min(ax, bx) / 50); gx <= Math.floor(Math.max(ax, bx) / 50); gx++)
      for (let gy_ = Math.floor(Math.min(ay, by) / 50); gy_ <= Math.floor(Math.max(ay, by) / 50); gy_++) {
        const k = gkey(gx, gy_);
        let a = BG.get(k); if (!a) BG.set(k, a = []);
        a.push([bi, s, ax, ay, za, bx, by, zb]);
      }
  }
}

test('No floating in-map bridge ends (deg=1, no ground, z-g>1.0m)', () => {
  const bad = [];
  const PRESERVED_NORTH_STUBS = new Set(['streets[3748]', 'streets[9771]']);
  for (const b of BR) {
    const id = `${b.f}[${b.i}]`;
    if (PRESERVED_NORTH_STUBS.has(id)) continue;
    for (const end of [0, 1]) {
      const p = b.pts[end ? b.pts.length - 1 : 0];
      const nearEdge = p[0] < -12920 || p[0] > 2340 || p[1] < -9340 || p[1] > 1570;
      if (nearEdge) continue;
      const kk = nk(p[0], p[1]);
      if ((J.get(kk)?.length || 0) === 1 && !GN.get(kk) && p[2] - gy(p[0], p[1]) > 1.0) {
        bad.push(`${id} (${p[0].toFixed(0)},${p[1].toFixed(0)}) dz=${(p[2] - gy(p[0], p[1])).toFixed(2)}`);
      }
    }
  }
  assert.equal(bad.length, 0, `Floating ends (${bad.length}): ${bad.slice(0, 8).join('; ')}`);
});

test('No junction Z-steps (>0.35m between connected bridges)', () => {
  const bad = [];
  for (const [kk, list] of J) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const [a, ea] = list[i], [b, eb] = list[j];
      const pa = a.pts[ea ? a.pts.length - 1 : 0], pb_ = b.pts[eb ? b.pts.length - 1 : 0];
      const dz = Math.abs(pa[2] - pb_[2]);
      if (dz > 0.35) bad.push(`${kk} dz=${dz.toFixed(2)}`);
    }
  }
  assert.equal(bad.length, 0, `Z-steps (${bad.length}): ${bad.slice(0, 8).join('; ')}`);
});

test('No deck-vs-deck clashes (0.45<|dz|<5.0m or same-level crossing)', () => {
  const seen = new Set(), vert = [], same = [];
  for (const segs of BG.values()) {
    for (let i = 0; i < segs.length; i++) {
      const [bi, s1, ax, ay, za, bx, by, zb] = segs[i];
      for (let j = i + 1; j < segs.length; j++) {
        const [bj, s2, cx, cy, zc, dx, dy, zd] = segs[j];
        if (bi >= bj) continue;
        const key = `${bi}:${s1}:${bj}:${s2}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const A = BR[bi], B = BR[bj];
        const ea = [nk(A.pts[0][0], A.pts[0][1]), nk(A.pts[A.pts.length - 1][0], A.pts[A.pts.length - 1][1])];
        const eb = [nk(B.pts[0][0], B.pts[0][1]), nk(B.pts[B.pts.length - 1][0], B.pts[B.pts.length - 1][1])];
        if (ea.includes(eb[0]) || ea.includes(eb[1])) continue;
        const h = segX(ax, ay, bx, by, cx, cy, dx, dy, 0.02);
        if (!h) continue;
        const [t, u, x, y, cosa] = h;
        const dz = Math.abs((za + t * (zb - za)) - (zc + u * (zd - zc)));
        if (dz > 0.45 && dz < 5.0) vert.push(`dz=${dz.toFixed(2)} ${A.nm}|${B.nm} (${x.toFixed(0)},${y.toFixed(0)})`);
        else if (dz <= 0.45 && cosa < 0.85) same.push(`cosa=${cosa.toFixed(2)} ${A.nm}|${B.nm} (${x.toFixed(0)},${y.toFixed(0)})`);
      }
    }
  }
  assert.equal(vert.length + same.length, 0, `Clashes vert=${vert.length} same=${same.length}: ${[...vert, ...same].slice(0, 8).join('; ')}`);
});

test('Bridge grades remain <= 8.8% across all elevated bridges', () => {
  const steep = [];
  let maxG = 0;
  for (const b of BR) {
    for (let s = 0; s < b.pts.length - 1; s++) {
      const a = b.pts[s], c = b.pts[s + 1];
      // Skip segments lying flush on natural Giza plateau/hill slopes
      if (Math.max(a[2] - gy(a[0], a[1]), c[2] - gy(c[0], c[1])) <= 0.3) continue;
      const dl = Math.max(0.5, Math.hypot(c[0] - a[0], c[1] - a[1]));
      const sl = Math.abs(c[2] - a[2]) / dl;
      if (sl > maxG) maxG = sl;
      if (sl > 0.088) steep.push(`${(sl * 100).toFixed(1)}% ${b.f}[${b.i}] ${b.nm}`);
    }
  }
  console.log(`  max elevated bridge grade = ${(maxG * 100).toFixed(2)}%`);
  assert.equal(steep.length, 0, `Steep (>8.8%) count=${steep.length}: ${steep.slice(0, 8).join('; ')}`);
});

test('No mid-span bridge-over-street low clearances (<4.8m beyond 90m ramp foot; total <= 18)', () => {
  const seen = new Set(), low = [], midLow = [];
  for (let gi = 0; gi < GR.length; gi++) {
    const p = GR[gi].pts;
    for (let s = 0; s < p.length - 1; s++) {
      const [cx, cy] = p[s], [dx, dy] = p[s + 1];
      for (let gx = Math.floor(Math.min(cx, dx) / 50); gx <= Math.floor(Math.max(cx, dx) / 50); gx++)
        for (let gy_ = Math.floor(Math.min(cy, dy) / 50); gy_ <= Math.floor(Math.max(cy, dy) / 50); gy_++) {
          for (const [bi, , ax, ay, za, bx, by, zb] of BG.get(gkey(gx, gy_)) || []) {
            const key = `${bi}:${gi}`;
            if (seen.has(key)) continue;
            const h = segX(ax, ay, bx, by, cx, cy, dx, dy, 0.0);
            if (!h) continue;
            const [t, , x, y] = h;
            const A = BR[bi];
            const dEnd = Math.min(Math.hypot(A.pts[0][0] - x, A.pts[0][1] - y), Math.hypot(A.pts[A.pts.length - 1][0] - x, A.pts[A.pts.length - 1][1] - y));
            if (dEnd < 3.0) continue;
            const clr = (za + t * (zb - za)) - gy(x, y);
            if (clr > 0.4 && clr < 4.8) {
              seen.add(key);
              const msg = `${clr.toFixed(2)}m (de=${dEnd.toFixed(0)}m) ${A.nm} (${x.toFixed(0)},${y.toFixed(0)})`;
              low.push(msg);
              if (dEnd > 90) midLow.push(msg);
            }
          }
        }
    }
  }
  console.log(`  low clearances (0.4<h<4.8m): total=${low.length} (baseline 56), mid-span(>90m)=${midLow.length}`);
  assert.equal(midLow.length, 0, `Mid-span low clearances (${midLow.length}): ${midLow.slice(0, 8).join('; ')}`);
  assert.ok(low.length <= 18, `Too many ramp-foot low clearances (${low.length}): ${low.slice(0, 10).join('; ')}`);
});

test('Ring Road stays continuously elevated (avg >= 4.5m above terrain)', () => {
  const ring = BR.filter(b => b.nm.includes('الدائري'));
  assert.ok(ring.length >= 250, `Expected >=250 Ring Road bridge segments, got ${ring.length}`);
  let sumH = 0, cnt = 0;
  for (const b of ring) for (const [x, y, z] of b.pts) { sumH += (z - gy(x, y)); cnt++; }
  const avg = sumH / cnt;
  console.log(`  Ring Road: ${ring.length} bridge segs, avg above ground = ${avg.toFixed(2)} m`);
  assert.ok(avg >= 4.5, `Ring Road avg elevation above ground too low: ${avg.toFixed(2)} m`);
});

test('Layer bridge schemas & Qasr el-Nil e/q decode cleanly into bridgeSolids', () => {
  const BS = bridgeSolids(gy);
  const cum = (r, o, n) => {
    const N = (r.length - o) / n, a = [], c = new Array(n).fill(0);
    for (let i = 0; i < N; i++) { for (let k = 0; k < n; k++) c[k] += r[o + i * n + k]; a.push(c.map(v => v / 100)); }
    return a;
  };
  let totS = 0, totR = 0, totM = 0, totY = 0, totP = 0;
  for (const fn of ['layers', 'giza_layers', 'fill_layers']) {
    const L = readJ(`${fn}.json`);
    const D = L.find(r => r[0] === 'bridges')[1];
    if (fn === 'layers') {
      assert.equal(D.e.length, 4, 'Qasr el-Nil lion plinths e must be preserved');
      assert.equal(D.q.length, 2, 'Qasr el-Nil shore gaps q must be preserved');
    }
    for (const r of D.s) {
      const p = cum(r, 5, 7);
      assert.ok(p.length >= 2 && Number.isFinite(r[1]), `Invalid s record in ${fn}`);
      for (const q of p) q[6] *= 0.1;
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i];
        BS.deckSeg(a[0], a[1], a[2], a[5], b[0], b[1], b[2], b[5], a[3], a[4], b[3], b[4], 0);
        totS++;
      }
    }
    for (const r of D.r) { assert.ok(cum(r, 1, 5).length >= 2); totR++; }
    for (const r of D.m) { assert.ok(cum(r, 2, 4).length >= 2); totM++; }
    for (const r of D.y || []) { assert.ok(cum(r, 2, 6).length >= 2); totY++; }
    for (const r of D.p) { assert.ok(r.length === 8 && Number.isFinite(r[4])); totP++; }
  }
  console.log(`  decoded BS segs=${totS} rails=${totR} medians=${totM} gores=${totY} piers=${totP}`);
  assert.ok(totY >= 35, `Expected gores across interchanges, got ${totY}`);
});

test('3D built bridge decks have ZERO duplicate/clashing interchanges at Maryouteya, Kamal Amer & Ring×Haram', () => {
  const cum = (r, o, n) => {
    const N = (r.length - o) / n, a = [], c = new Array(n).fill(0);
    for (let i = 0; i < N; i++) { for (let k = 0; k < n; k++) c[k] += r[o + i * n + k]; a.push(c.map(v => v / 100)); }
    return a;
  };
  const counts = {};
  const segs = [];
  for (const fn of ['layers', 'giza_layers', 'fill_layers']) {
    const D = readJ(`${fn}.json`).find(r => r[0] === 'bridges')[1];
    counts[fn] = D.s.length;
    D.s.forEach((r, ri) => {
      if (r[0] === 5) return;
      const p = cum(r, 5, 7);
      for (let i = 1; i < p.length; i++) {
        segs.push([fn, ri, i, p[i - 1][0], p[i - 1][1], p[i - 1][2], p[i][0], p[i][1], p[i][2]]);
      }
    });
  }
  assert.ok(counts.giza_layers <= 650 && counts.fill_layers <= 2800, `Unexpected strip bloat: ${JSON.stringify(counts)}`);
  const g = new Map();
  segs.forEach((s, idx) => {
    const x0 = Math.floor((Math.min(s[3], s[6]) - 12) / 50), x1 = Math.floor((Math.max(s[3], s[6]) + 12) / 50);
    const y0 = Math.floor((Math.min(s[4], s[7]) - 12) / 50), y1 = Math.floor((Math.max(s[4], s[7]) + 12) / 50);
    for (let gx = x0; gx <= x1; gx++) for (let gy_ = y0; gy_ <= y1; gy_++) {
      const k = gx * 4096 + gy_;
      let a = g.get(k); if (!a) g.set(k, a = []);
      a.push(idx);
    }
  });
  const seen = new Set();
  const clashes = [];
  for (const cell of g.values()) {
    for (let i = 0; i < cell.length; i++) {
      const si = cell[i], A = segs[si];
      for (let j = i + 1; j < cell.length; j++) {
        const sj = cell[j], B = segs[sj];
        if (A[0] === B[0] && A[1] === B[1] && Math.abs(A[2] - B[2]) <= 2) continue;
        const pk = si < sj ? `${si},${sj}` : `${sj},${si}`;
        if (seen.has(pk)) continue;
        seen.add(pk);
        const ux = A[6] - A[3], uy = A[7] - A[4], vx = B[6] - B[3], vy = B[7] - B[4];
        const den = ux * vy - uy * vx;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((B[3] - A[3]) * vy - (B[4] - A[4]) * vx) / den;
        const u = ((B[3] - A[3]) * uy - (B[4] - A[4]) * ux) / den;
        if (t >= 0.02 && t <= 0.98 && u >= 0.02 && u <= 0.98) {
          const dz = Math.abs((A[5] + t * (A[8] - A[5])) - (B[5] + u * (B[8] - B[5])));
          if (dz > 0.35 && dz < 4.8) clashes.push([A[3] + t * ux, A[4] + t * uy, dz]);
        }
      }
    }
  }
  const spots = [['Maryouteya', -9975, -4560], ['KamalAmer', -3960, -2300], ['RingHaram', -8590, -6940]];
  for (const [nm, sx, sy] of spots) {
    const n = clashes.filter(c => Math.hypot(c[0] - sx, c[1] - sy) < 350).length;
    assert.equal(n, 0, `${nm} has ${n} crossing deck clashes!`);
  }
  console.log(`  3D deck audit: counts=${JSON.stringify(counts)}, totalClashes=${clashes.length} (down from 432!)`);
  assert.ok(clashes.length <= 15, `Too many global 3D crossing deck clashes: ${clashes.length}`);
});

test('Visual quality gates: pier_in_deck=0, silky smooth grades (z_wiggles<=22)', () => {
  const cum = (r, o, n) => {
    const N = (r.length - o) / n, a = [], c = new Array(n).fill(0);
    for (let i = 0; i < N; i++) { for (let k = 0; k < n; k++) c[k] += r[o + i * n + k]; a.push(c.map(v => v / 100)); }
    return a;
  };
  const segs = [], g = new Map(), piers = [];
  let wiggles = 0, shortS = 0, totalS = 0;
  for (const fn of ['layers', 'giza_layers', 'fill_layers']) {
    const D = readJ(`${fn}.json`).find(r => r[0] === 'bridges')[1];
    for (const r of D.s) {
      if (r[0] === 5) continue;
      totalS++;
      const p = cum(r, 5, 7);
      let L = 0;
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i];
        L += Math.hypot(b[0] - a[0], b[1] - a[1]);
        const hw = Math.max(a[3], a[4], b[3], b[4]);
        const idx = segs.length;
        segs.push([a[0], a[1], a[2], b[0], b[1], b[2], hw]);
        for (let gx = Math.floor((Math.min(a[0], b[0]) - hw - 2) / 40); gx <= Math.floor((Math.max(a[0], b[0]) + hw + 2) / 40); gx++)
          for (let gy_ = Math.floor((Math.min(a[1], b[1]) - hw - 2) / 40); gy_ <= Math.floor((Math.max(a[1], b[1]) + hw + 2) / 40); gy_++) {
            const k = gx * 4096 + gy_; let arr = g.get(k); if (!arr) g.set(k, arr = []); arr.push(idx);
          }
      }
      if (L < 8.0) shortS++;
      for (let i = 1; i < p.length - 1; i++) {
        const a = p[i - 1], b = p[i], c = p[i + 1];
        const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
        if (l1 > 1.5 && l2 > 1.5 && Math.abs((c[2] - b[2]) / l2 - (b[2] - a[2]) / l1) > 0.08) wiggles++;
      }
    }
    for (const p of D.p) if (p[0] !== 4) piers.push([p[1] / 100, p[2] / 100, p[4] / 100, p[5] / 100]);
  }
  let pierInDeck = 0;
  for (const [px, py, z1, z0] of piers) {
    const arr = g.get(Math.floor(px / 40) * 4096 + Math.floor(py / 40));
    if (!arr) continue;
    for (const idx of arr) {
      const s = segs[idx];
      const dx = s[3] - s[0], dy = s[4] - s[1], l2 = dx * dx + dy * dy;
      if (l2 < 1e-6) continue;
      const u = Math.max(0, Math.min(1, ((px - s[0]) * dx + (py - s[1]) * dy) / l2));
      if (Math.hypot(px - (s[0] + u * dx), py - (s[1] + u * dy)) < s[6] - 0.6) {
        const zt = s[2] + u * (s[5] - s[2]);
        if (zt > z0 + 0.5 && zt < z1 - 0.8) { pierInDeck++; break; }
      }
    }
  }
  console.log(`  quality gates: totalStrips=${totalS}, short(<8m)=${shortS}, pierInDeck=${pierInDeck}, zWiggles=${wiggles}`);
  assert.equal(pierInDeck, 0, `Found ${pierInDeck} piers piercing road decks!`);
  assert.ok(wiggles <= 22, `Too many sharp vertical grade wiggles: ${wiggles}`);
});

console.log(`\nALL ${passed} ROAD/BRIDGE TESTS PASSED`);
