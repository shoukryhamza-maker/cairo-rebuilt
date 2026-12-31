// Headless geometry, footprint, hole-courtyard, budget, lantern, LOD, and disposal tests
// for Civic & Cultural Landmarks (Abdeen Palace, Museum of Islamic Art, Dar Al-Kutub, Maspero).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { prepCivic, buildCivicGeos, initCivic, LANDMARK_INFO } from '../site/civic_landmarks.js';

const BL = JSON.parse(readFileSync(new URL('../site/buildings.json', import.meta.url), 'utf8'));
const VALID_MATS = new Set([0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 14, 15, 18, 21, 22, 31]);

// 1. Verify footprint lookup, overlap suppression, and style=9 flags on real buildings.json
const prep = prepCivic({ BL });
assert.equal(prep.abdeen.idx, 23482, 'Abdeen Palace should resolve to BL[23482]');
assert.equal(prep.mia.idx, 3587, 'Museum of Islamic Art should resolve to BL[3587]');
assert.equal(prep.darAlKutub.idx, 3576, 'Dar Al-Kutub should resolve to BL[3576]');
assert.equal(prep.masperoPodium.idx, 9, 'Maspero podium should resolve to BL[9]');
assert.equal(prep.masperoTower.idx, 8, 'Maspero tower should resolve to BL[8]');
assert.equal(prep.overlapIdx, 19885, 'Maspero NE corner overlap should resolve to BL[19885]');

for (const idx of [23482, 3587, 3576, 9, 8, 19885]) {
  assert.equal(BL[idx][5], 9, `BL[${idx}] must be suppressed (style === 9)`);
}
assert.equal(prep.abdeen.holes.length, 8, 'Abdeen Palace must preserve all 8 real courtyard holes');
assert.ok(LANDMARK_INFO.abdeen.name && LANDMARK_INFO.mia.name && LANDMARK_INFO.darAlKutub.name && LANDMARK_INFO.maspero.name);

// Fallback check when BL omitted
const fbPrep = prepCivic({});
assert.equal(fbPrep.abdeen.idx, -1);
assert.equal(fbPrep.mia.idx, -1);
assert.equal(fbPrep.darAlKutub.idx, -1);
assert.equal(fbPrep.masperoPodium.idx, -1);
assert.equal(fbPrep.masperoTower.idx, -1);
assert.equal(fbPrep.abdeen.holes.length, 8);

// 2. Build geometries and validate attributes, winding, budgets, lanterns, and plaques
const built = buildCivicGeos(prep, T);
const SPECS = [
  ['abdeen', 'Abdeen Palace', 2500, 18000, 2, true],
  ['mia', 'Museum of Islamic Art', 2000, 10000, 1, true],
  ['darAlKutub', 'Dar Al-Kutub (Egyptian National Library)', 2000, 9000, 1, true],
  ['masperoPodium', 'Maspero Radio & TV Building', 2500, 12000, 1, true],
  ['masperoTower', 'Maspero Radio & TV Building', 2000, 10000, 0, false],
];

const summary = [];
for (const [key, label, maxFar, maxNear, minPlaques, requireLowLantern] of SPECS) {
  const entry = built[key];
  assert.ok(entry, `missing built entry for ${key}`);
  assert.equal(entry.meta.name, label);
  assert.ok(Array.isArray(entry.plaques) && entry.plaques.length >= minPlaques, `${key}: expected >= ${minPlaques} plaque(s)`);
  for (const pl of entry.plaques) {
    assert.ok(pl.ar && pl.en, `${key}: plaque missing bilingual text`);
    assert.ok(pl.pos.every(Number.isFinite) && pl.normal.every(Number.isFinite), `${key}: plaque pos/normal finite`);
  }

  for (const [lod, maxTris] of [['far', maxFar], ['near', maxNear]]) {
    const g = entry[lod];
    assert.ok(g instanceof T.BufferGeometry, `${key}.${lod}: BufferGeometry`);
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

    for (let i = 0; i < pos.array.length; i++) {
      assert.ok(Number.isFinite(pos.array[i]), `${key}.${lod}: non-finite pos at ${i}`);
    }
    for (let v = 0; v < nv; v++) {
      const nx = nor.array[v * 4], ny = nor.array[v * 4 + 1], nz = nor.array[v * 4 + 2];
      assert.ok(nx * nx + ny * ny + nz * nz > 0, `${key}.${lod}: zero normal at v=${v}`);
    }
    for (let i = 0; i < idx.count; i++) {
      const k = idx.array[i];
      assert.ok(k >= 0 && k < nv, `${key}.${lod}: index ${k} out of bounds`);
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
    if (lod === 'near' && requireLowLantern) {
      assert.ok(lowLanterns > 0, `${key}.near: expected warm m=14 lanterns at y <= 9 m`);
    }
    summary.push(`${key}.${lod}=${nt}t/${nv}v${lod === 'near' ? `(lan=${lowLanterns})` : ''}`);
  }
}

// 3. Test initCivic LOD switching with hysteresis and full dispose() cleanup
const scene = new T.Scene();
const mons = [];
const cam = new T.PerspectiveCamera();
const U = { uNight: { value: 0 } };
const mockMat = new T.MeshStandardMaterial();
const res = await initCivic(
  { T, S: scene, U, cam, phone: false, mons, gy: () => 0, dirty: () => {} },
  () => ({ mat: mockMat }),
  prep
);

assert.equal(res.items.length, 5);
assert.equal(mons.length, 10, '5 far + 5 near meshes registered in mons');
// Move far away -> all far visible
cam.position.set(5000, 100, 5000);
res.frame();
assert.ok(res.items.every((it) => it.far.visible && !it.near.visible), 'far LOD active when distant');
// Move right next to Abdeen Palace -> Abdeen near visible
cam.position.set(prep.abdeen.cx, 12, -prep.abdeen.cy);
res.frame();
assert.ok(res.items[0].near.visible && !res.items[0].far.visible, 'Abdeen near LOD active when close');
// Night lighting update should run cleanly
U.uNight.value = 1;
res.frame();
// Dispose everything cleanly
res.dispose();
assert.equal(mons.length, 0, 'dispose() must remove all meshes from mons');
assert.equal(scene.children.length, 0, 'dispose() must remove all meshes from scene');
mockMat.dispose();

console.log(`PASS civic_landmarks: ${summary.join(', ')}`);
