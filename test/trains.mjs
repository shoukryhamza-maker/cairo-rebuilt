// Headless Node verification for PR #7: Living Cairo Metro & National Railways
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as T from 'three';
import { sampleTrack, stepTrain, buildTrainGeometries, prepRail, filterRail } from '../site/trains.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');
const readJ = f => JSON.parse(fs.readFileSync(path.join(SITE, f), 'utf8'));

const data = readJ('rail.json');
assert.ok(data.tracks.length === 10, `Expected 10 tracks, got ${data.tracks.length}`);
assert.ok(data.stations.length >= 14, `Expected >=14 stations, got ${data.stations.length}`);
assert.ok(data.viaduct.length >= 30, 'Expected elevated M3 viaduct polyline');
assert.ok(Array.isArray(data.clear) && data.clear.length > 0, 'Expected clear boxes for colliding generic shells');

const ptInPoly = (x, y, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const ptInRing10 = (x10, y10, r) => {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if ((r[i + 1] > y10) !== (r[j + 1] > y10) && x10 < (r[j] - r[i]) * (y10 - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  }
  return c;
};

// 1. Validate every track's geometry, elevation, and spacing
const RAMSES_SHED = [[499.3, 1511.6], [667.5, 1599.9], [645.5, 1644.2], [475.0, 1557.0]];
for (const tr of data.tracks) {
  assert.ok(tr.p.length >= 6 && tr.p.length % 3 === 0, `Bad points array in ${tr.id}`);
  assert.ok(tr.len > 400, `${tr.id} unexpectedly short (${tr.len}m)`);
  const pts = [], cum = [0];
  for (let i = 0; i < tr.p.length; i += 3) {
    const [x, y, z] = [tr.p[i] / 10, tr.p[i + 1] / 10, tr.p[i + 2] / 10];
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `Non-finite pt in ${tr.id}`);
    pts.push([x, y, z]);
  }
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  if (tr.elev) {
    for (const [, , z] of pts) assert.ok(z >= 10, `${tr.id} viaduct track too low (${z}m)`);
  }
  if (tr.line === 'ENR_R') {
    let inside = false;
    for (let s = 0; s <= cum[cum.length - 1]; s += 15) {
      const q = sampleTrack(pts, cum, s);
      if (ptInPoly(q.x, q.y, RAMSES_SHED)) { inside = true; break; }
    }
    assert.ok(inside, `${tr.id} does not pass inside Ramses vaulted shed`);
  }
  // Verify smooth timetable stepping + stop braking
  const sim = { s: 0, v: 0, vmax: 18, dwell: 0, dwellTime: 10, lastStop: -1, tailLen: 100 };
  for (let k = 0; k < 200; k++) stepTrain(sim, 0.25, tr.len, [300]);
  assert.ok(Number.isFinite(sim.s) && sim.s >= 0, `Bad sim state on ${tr.id}`);
}

// 2. Verify ALL 8 train archetypes build cleanly with wheels resting on railhead (y >= 0.12m)
const geos = buildTrainGeometries(T);
const archs = ['enrLoco', 'enrCoach', 'm1Cab', 'm1Car', 'm2Cab', 'm2Car', 'm3Cab', 'm3Car'];
for (const k of archs) {
  const g = geos[k];
  assert.ok(g, `Missing archetype ${k}`);
  const pos = g.getAttribute('position');
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `Non-finite vertex in ${k}`);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  assert.ok(minY >= 0.12 && minY <= 0.26, `${k} wheel base misaligned vs 0.14m railhead (minY=${minY.toFixed(3)})`);
  assert.ok(maxY >= 3.5 && maxY <= 5.2, `${k} height out of bounds (maxY=${maxY.toFixed(2)})`);
  console.log(`  geo ${k.padEnd(9)} verts=${pos.count} tris=${g.index.count / 3} y=[${minY.toFixed(2)}, ${maxY.toFixed(2)}]`);
}

// 3. Verify ENR_G alignment to existing 'rail' polygon (>= 85%!)
const railTris = [];
const rtGrid = new Map();
for (const fn of ['layers.json', 'giza_layers.json', 'fill_layers.json']) {
  const r = readJ(fn).find(x => x[0] === 'rail');
  if (!r) continue;
  const xy = r[1], ix = r[2];
  for (let k = 0; k < ix.length; k += 3) {
    const a = ix[k], b = ix[k + 1], c = ix[k + 2];
    const p0 = [xy[a * 2] / 10, xy[a * 2 + 1] / 10];
    const p1 = [xy[b * 2] / 10, xy[b * 2 + 1] / 10];
    const p2 = [xy[c * 2] / 10, xy[c * 2 + 1] / 10];
    const id = railTris.length;
    const x0 = Math.min(p0[0], p1[0], p2[0]), x1 = Math.max(p0[0], p1[0], p2[0]);
    const y0 = Math.min(p0[1], p1[1], p2[1]), y1 = Math.max(p0[1], p1[1], p2[1]);
    railTris.push([x0, y0, x1, y1, p0, p1, p2]);
    for (let gx = Math.floor(x0 / 60); gx <= Math.floor(x1 / 60); gx++)
      for (let gy_ = Math.floor(y0 / 60); gy_ <= Math.floor(y1 / 60); gy_++) {
        const key = gx * 4096 + gy_;
        let arr = rtGrid.get(key); if (!arr) rtGrid.set(key, arr = []);
        arr.push(id);
      }
  }
}
const onRail = (x, y) => {
  const arr = rtGrid.get(Math.floor(x / 60) * 4096 + Math.floor(y / 60));
  if (!arr) return false;
  for (const id of arr) {
    const [x0, y0, x1, y1, a, b, c] = railTris[id];
    if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    const v0x = c[0] - a[0], v0y = c[1] - a[1], v1x = b[0] - a[0], v1y = b[1] - a[1], v2x = x - a[0], v2y = y - a[1];
    const d00 = v0x * v0x + v0y * v0y, d01 = v0x * v1x + v0y * v1y, d02 = v0x * v2x + v0y * v2y;
    const d11 = v1x * v1x + v1y * v1y, d12 = v1x * v2x + v1y * v2y;
    const den = d00 * d11 - d01 * d01;
    if (Math.abs(den) < 1e-12) continue;
    const u = (d11 * d02 - d01 * d12) / den, v = (d00 * d12 - d01 * d02) / den;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return true;
  }
  return false;
};
const enrN = data.tracks.find(t => t.id === 'ENR_G_N');
const enrS = data.tracks.find(t => t.id === 'ENR_G_S');
const enrNPts = [], enrNCum = [0], enrSPts = [], enrSCum = [0];
for (let i = 0; i < enrN.p.length; i += 3) enrNPts.push([enrN.p[i] / 10, enrN.p[i + 1] / 10, enrN.p[i + 2] / 10]);
for (let i = 1; i < enrNPts.length; i++) enrNCum.push(enrNCum[i - 1] + Math.hypot(enrNPts[i][0] - enrNPts[i - 1][0], enrNPts[i][1] - enrNPts[i - 1][1]));
for (let i = 0; i < enrS.p.length; i += 3) enrSPts.push([enrS.p[i] / 10, enrS.p[i + 1] / 10, enrS.p[i + 2] / 10]);
for (let i = 1; i < enrSPts.length; i++) enrSCum.push(enrSCum[i - 1] + Math.hypot(enrSPts[i][0] - enrSPts[i - 1][0], enrSPts[i][1] - enrSPts[i - 1][1]));
let onCnt = 0, totCnt = 0;
const len = Math.min(enrNCum.at(-1), enrSCum.at(-1));
for (let s = 20; s < len - 20; s += 20) {
  const a = sampleTrack(enrNPts, enrNCum, s);
  const b = sampleTrack(enrSPts, enrSCum, enrSCum.at(-1) - s);
  const cx = (a.x + b.x) * 0.5, cy = (a.y + b.y) * 0.5;
  totCnt++;
  if (onRail(cx, cy)) onCnt++;
}
console.log(`  ENR_G centerline samples on existing rail polygon: ${onCnt}/${totCnt} (${(100 * onCnt / totCnt).toFixed(1)}%)`);
assert.ok(onCnt / totCnt >= 0.85, `ENR_G poorly aligned to existing rail layer (${(100 * onCnt / totCnt).toFixed(1)}%)`);

// 4. Verify ZERO non-landmark building collisions across ALL 241,653 buildings AFTER prepRail + filterRail!
const BL = readJ('buildings.json');
const rem0 = prepRail(BL, data);
const gizaB = readJ('giza_buildings.json');
const remG = filterRail(gizaB, data);
const fillIdx = readJ('fill_index.json');
const SR = 'mfwgtex';
let remF = 0;
const allB = [...BL, ...gizaB];
for (const [fn] of fillIdx) {
  const { n, v } = readJ(fn);
  const out = [];
  let i = 0;
  while (i < v.length) {
    const h = v[i++], s = SR[v[i++]], nm = n[v[i++]], f = v[i++], R = v[i++], rg = [];
    for (let r = 0; r < R; r++) {
      const c = v[i++], p = []; let x = 0, y = 0;
      for (let k = 0; k < c; k++) { p.push(x += v[i++], y += v[i++]); }
      rg.push(p);
    }
    out.push([h, s, nm, f & 1, rg, f >> 1]);
  }
  remF += filterRail(out, data);
  allB.push(...out);
}
console.log(`  prepRail/filterRail removed colliding shells: BL=${rem0}, giza=${remG}, fill=${remF}`);
// Ensure Ramses Station & Misr Station Mosque are preserved!
assert.ok(BL.some(b => (b[2] || '').includes('Ramses Station')), 'Ramses Station MUST be preserved!');
assert.ok(BL.some(b => (b[2] || '').includes('Misr Station Mosque')), 'Misr Station Mosque MUST be preserved!');

const GRID = 40;
const bg = new Map();
allB.forEach((b, bi) => {
  const r = b[4][0];
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < r.length; i += 2) {
    const x = r[i] / 10, y = r[i + 1] / 10;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  b._bb = [x0, y0, x1, y1];
  for (let gx = Math.floor(x0 / GRID); gx <= Math.floor(x1 / GRID); gx++)
    for (let gy_ = Math.floor(y0 / GRID); gy_ <= Math.floor(y1 / GRID); gy_++) {
      const k = gx * 4096 + gy_;
      let a = bg.get(k); if (!a) bg.set(k, a = []);
      a.push(bi);
    }
});
const hitNonLandmark = (x, y, pad = 2.0) => {
  let n = 0;
  for (let gx = Math.floor((x - pad) / GRID); gx <= Math.floor((x + pad) / GRID); gx++)
    for (let gy_ = Math.floor((y - pad) / GRID); gy_ <= Math.floor((y + pad) / GRID); gy_++) {
      const a = bg.get(gx * 4096 + gy_);
      if (!a) continue;
      for (const bi of a) {
        const b = allB[bi], [x0, y0, x1, y1] = b._bb;
        if (x + pad < x0 || x - pad > x1 || y + pad < y0 || y - pad > y1) continue;
        if ((b[2] || '').includes('Ramses Station')) continue;
        if (ptInRing10(x * 10, y * 10, b[4][0])) n++;
      }
    }
  return n;
};
let trackHits = 0, stHits = 0;
for (const tr of data.tracks) {
  for (let i = 0; i < tr.p.length - 3; i += 3) {
    const ax = tr.p[i] / 10, ay = tr.p[i + 1] / 10, bx = tr.p[i + 3] / 10, by = tr.p[i + 4] / 10;
    const L = Math.hypot(bx - ax, by - ay), steps = Math.max(1, Math.ceil(L / 8));
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      trackHits += hitNonLandmark(ax + (bx - ax) * u, ay + (by - ay) * u, 1.5);
    }
  }
}
for (const st of data.stations) {
  if (!st.canopy) continue;
  const ux = Math.sin(st.a), uy = -Math.cos(st.a), nx = -uy, ny = ux;
  const hl = st.elev ? 55 : 47, hw = (st.hs || 2.15) + 3.4;
  for (let v = -hl; v <= hl; v += 8) for (const u of [-hw, 0, hw]) {
    stHits += hitNonLandmark(st.x + nx * u + ux * v, st.y + ny * u + uy * v, 0.5);
  }
}
console.log(`  POST-FILTER building collisions: trackSamples=${trackHits}, stationSamples=${stHits}`);
assert.equal(trackHits, 0, `Tracks still collide with ${trackHits} building samples!`);
assert.equal(stHits, 0, `Station canopies still collide with ${stHits} building samples!`);

console.log(`PASS trains: ${data.tracks.length} tracks, ${data.stations.length} stations, 8 archetypes, ${(fs.statSync(path.join(SITE, 'rail.json')).size / 1024).toFixed(1)} KB rail.json`);
