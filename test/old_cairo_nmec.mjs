// Headless footprint-capture, geometry, hole-courtyard, budget, lantern, LOD and disposal tests
// for Old / Coptic Cairo & National Museum of Egyptian Civilisation (NMEC).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { filterOldCairo, buildOldCairoGeos, initOldCairo, LANDMARK_INFO } from '../site/old_cairo_nmec.js';

const read = (f) => JSON.parse(readFileSync(new URL('../site/' + f, import.meta.url), 'utf8'));
const VALID_MATS = new Set([0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 14, 15, 18, 21, 22, 31]);

function decodeFill(filename) {
  const { n, v } = read(filename);
  const SR = 'mfwgtex';
  const out = [];
  let i = 0;
  while (i < v.length) {
    const h = v[i++], s = SR[v[i++]], nm = n[v[i++]], f = v[i++], R = v[i++], rg = [];
    for (let r = 0; r < R; r++) {
      const c = v[i++], p = new Array(c * 2);
      let x = 0, y = 0;
      for (let k = 0; k < c; k++) { p[k * 2] = x += v[i++]; p[k * 2 + 1] = y += v[i++]; }
      rg.push(p);
    }
    out.push([h, s, nm, f & 1, rg, f >> 1]);
  }
  return out;
}

// 1. Test filterOldCairo on real decoded fill_b21.json & fill_b26.json
assert.equal(filterOldCairo(null), 0);
assert.equal(filterOldCairo([]), 0);

const fb21 = decodeFill('fill_b21.json');
const before21 = fb21.map((b) => b[5]);
const m21 = filterOldCairo(fb21);
assert.equal(m21, 8, `fill_b21.json should match 8 Old Cairo parts (got ${m21})`);
for (let i = 0; i < fb21.length; i++) {
  if (fb21[i][5] === 9 && before21[i] !== 9) {
    const r = fb21[i][4][0];
    let sx = 0, sy = 0;
    for (let k = 0; k < r.length; k += 2) { sx += r[k]; sy += r[k + 1]; }
    const cx = sx / r.length * 2 / 10, cy = sy / r.length * 2 / 10;
    assert.ok(cx > -1160 && cx < -880 && cy > -4930 && cy < -4660, `unexpected match outside Old Cairo: ${cx},${cy}`);
  }
}

const fb26 = decodeFill('fill_b26.json');
const m26 = filterOldCairo(fb26);
assert.equal(m26, 20, `fill_b26.json should match 20 NMEC parts incl. overlap suppression (got ${m26})`);
assert.equal(fb26[11249][5], 9, 'NMEC footprint fb26[11249] must be suppressed');
assert.equal(fb26[7361][5], 9, 'overlapping NW box fb26[7361] must be suppressed');

// 2. Build geometries and validate attributes, budgets, courtyard holes, lanterns, and plaques
const built = buildOldCairoGeos(null, T);
const SPECS = [
  ['hangingChurch', 2200, 10000, 1],
  ['romanTower', 1800, 6000, 1],
  ['stGeorge', 2000, 9000, 1],
  ['copticMuseumMain', 2000, 8000, 1],
  ['copticMuseumSouth', 2000, 8000, 0],
  ['abuSerga', 1500, 5000, 1],
  ['stBarbara', 1500, 5000, 1],
  ['benEzra', 1500, 5000, 1],
  ['nmec', 2500, 14000, 1],
];

assert.equal(built.nmec.meta.holes.length, 6, 'NMEC must preserve all 6 real courtyard holes');
assert.equal(Object.keys(LANDMARK_INFO).length, 8);

let nearTotal = 0;
let farTotal = 0;
const summary = [];

for (const [key, maxFar, maxNear, minPlaques] of SPECS) {
  const e = built[key];
  assert.ok(e, `missing built entry ${key}`);
  assert.ok(Array.isArray(e.plaques) && e.plaques.length >= minPlaques, `${key}: expected >= ${minPlaques} plaque(s)`);
  for (const pl of e.plaques) {
    assert.ok(pl.ar && pl.en, `${key}: bilingual plaque required`);
    assert.ok(pl.pos.every(Number.isFinite) && pl.normal.every(Number.isFinite));
  }

  for (const [lod, maxTris] of [['far', maxFar], ['near', maxNear]]) {
    const g = e[lod];
    assert.ok(g instanceof T.BufferGeometry);
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const aC = g.getAttribute('aC');
    const aM = g.getAttribute('aM');
    const idx = g.getIndex();

    assert.ok(pos && pos.itemSize === 3 && pos.array instanceof Float32Array && pos.count > 0);
    assert.ok(nor && nor.itemSize === 4 && nor.normalized && nor.array instanceof Int8Array && nor.count === pos.count);
    assert.ok(aC && aC.itemSize === 4 && aC.normalized && aC.array instanceof Uint8Array && aC.count === pos.count);
    assert.ok(aM && aM.itemSize === 4 && aM.array instanceof Uint8Array && aM.count === pos.count);
    assert.ok(idx && idx.array instanceof Uint16Array && idx.count > 0 && idx.count % 3 === 0);

    const nv = pos.count;
    const nt = idx.count / 3;
    assert.ok(nv <= 65535, `${key}.${lod}: vertex count ${nv} exceeds Uint16 limit`);
    assert.ok(nt <= maxTris, `${key}.${lod}: tris ${nt} exceeded budget ${maxTris}`);
    if (lod === 'far') farTotal += nt;
    else nearTotal += nt;

    for (let i = 0; i < pos.array.length; i++) assert.ok(Number.isFinite(pos.array[i]));
    for (let v = 0; v < nv; v++) {
      const nx = nor.array[v * 4], ny = nor.array[v * 4 + 1], nz = nor.array[v * 4 + 2];
      assert.ok(nx * nx + ny * ny + nz * nz > 0, `${key}.${lod}: zero normal at ${v}`);
    }
    for (let i = 0; i < idx.count; i++) {
      const k = idx.array[i];
      assert.ok(k >= 0 && k < nv, `${key}.${lod}: index ${k} out of range`);
    }
    // Winding consistency against stored unit normals (prevents backface-culled roofs/walls)
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.array[i], b = idx.array[i + 1], c = idx.array[i + 2];
      const ux = pos.array[b * 3] - pos.array[a * 3], uy = pos.array[b * 3 + 1] - pos.array[a * 3 + 1], uz = pos.array[b * 3 + 2] - pos.array[a * 3 + 2];
      const vx = pos.array[c * 3] - pos.array[a * 3], vy = pos.array[c * 3 + 1] - pos.array[a * 3 + 1], vz = pos.array[c * 3 + 2] - pos.array[a * 3 + 2];
      const dot = (uy * vz - uz * vy) * nor.array[a * 4] + (uz * vx - ux * vz) * nor.array[a * 4 + 1] + (ux * vy - uy * vx) * nor.array[a * 4 + 2];
      assert.ok(dot >= 0, `${key}.${lod}: inverted triangle winding at tri ${i / 3}`);
    }

    let lowLanterns = 0;
    for (let v = 0; v < nv; v++) {
      let mid = aM.array[v * 4];
      if (mid > 31) mid -= 32;
      assert.ok(VALID_MATS.has(mid), `${key}.${lod}: invalid material id ${mid}`);
      if (mid === 14 && pos.array[v * 3 + 1] <= 9.0) lowLanterns++;
    }
    if (lod === 'near' && key !== 'copticMuseumSouth') {
      assert.ok(lowLanterns > 0, `${key}.near: expected warm m=14 lanterns at y <= 9 m`);
    }
    if (lod === 'near') summary.push(`${key}=${nt}t`);
  }
}

assert.ok(nearTotal < 60000, `cluster near total ${nearTotal} exceeded 60,000 tris`);

// 3. Test initOldCairo LOD switching, syncGround(), and dispose()
const scene = new T.Scene();
const mons = [];
const cam = new T.PerspectiveCamera();
const U = { uNight: { value: 0 } };
const mockMat = new T.MeshStandardMaterial();
const res = await initOldCairo(
  { T, S: scene, U, cam, phone: false, mons, gy: () => 0, dirty: () => {} },
  () => ({ mat: mockMat })
);

assert.equal(res.items.length, 9);
assert.equal(mons.length, 18);
cam.position.set(5000, 120, 0);
res.frame();
assert.ok(res.items.every((it) => it.far.visible && !it.near.visible));
cam.position.set(-1060, 20, 4723);
res.frame();
assert.ok(res.items.find((it) => it.key === 'stGeorge').near.visible);
res.syncGround();
U.uNight.value = 1;
res.frame();
res.dispose();
assert.equal(mons.length, 0);
assert.equal(scene.children.length, 0);
mockMat.dispose();

console.log(`PASS old_cairo_nmec: matched b21=${m21} b26=${m26} | farTotal=${farTotal}t nearTotal=${nearTotal}t | ${summary.join(', ')}`);
