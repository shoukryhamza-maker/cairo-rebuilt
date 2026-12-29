// Headless checks of the Al-Azhar buildings: outlines found, sizes, valid parts, nothing outside its plot, near/far switching.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { prepAzharUniv, buildAzharGeos, initAzharUniv } from '../site/azhar_univ.js';

const BL = JSON.parse(readFileSync(new URL('../site/buildings.json', import.meta.url), 'utf8'));
const VALID_MATS = new Set([0, 1, 2, 4, 5, 6, 12, 13, 14, 30, 31]);
const WANT = { admin: ['Al-Azhar Administration', [3575]], hall: ['Imam Muhammad Abduh Hall', [3621, 4590, 4664, 4578, 10901]], univ: ['Al-Azhar University', [4574, 3589, 4572, 3622]] };

const prep = prepAzharUniv({ BL });
for (const k in WANT) {
  assert.equal(prep[k].name, WANT[k][0]);
  assert.deepEqual(prep[k].parts.map((p) => p.idx), WANT[k][1], `${k}: outlines`);
  for (const p of prep[k].parts) { assert.equal(BL[p.idx][5], 9, 'the plain box must be hidden'); assert.equal(BL[p.idx][0], Math.round(p.h * 10), 'and as tall as what is drawn'); }
}
const built = buildAzharGeos(prep, T), summary = [];
const TOP = { admin: 21, hall: 45, univ: 20 };
for (const k in WANT) {
  const e = built[k], m = e.meta;
  assert.ok(e.signs.length === 1 && e.signs[0].at.every(Number.isFinite) && Math.abs(Math.hypot(...e.signs[0].n) - 1) < 0.02, `${k}: one sign, facing out`);
  for (const [lod, max] of [['far', 3000], ['near', 20000]]) {
    const g = e[lod], pos = g.attributes.position, nor = g.attributes.normal, aM = g.attributes.aM, ix = g.index;
    assert.ok(ix.count / 3 <= max, `${k} ${lod}: ${ix.count / 3} triangles, over ${max}`);
    assert.ok(nor.array instanceof Int8Array && g.attributes.aC.array instanceof Uint8Array && aM.array instanceof Uint8Array);
    for (const v of pos.array) assert.ok(Number.isFinite(v));
    let lamps = 0;
    for (let v = 0; v < pos.count; v++) {
      assert.ok(nor.array[v * 4] || nor.array[v * 4 + 1] || nor.array[v * 4 + 2], `${k} ${lod}: no normal at ${v}`);
      assert.ok(VALID_MATS.has(aM.array[v * 4]), `${k} ${lod}: part ${aM.array[v * 4]}`);
      if (aM.array[v * 4] === 14 && pos.array[v * 3 + 1] < 9) lamps++;
    }
    for (const v of ix.array) assert.ok(v < pos.count);
    if (lod === 'near') assert.ok(lamps > 0, `${k}: lanterns`);
    const b = g.boundingBox, [x0, x1, y0, y1] = m.box, pad = 3;
    assert.ok(b.min.x >= x0 - pad && b.max.x <= x1 + pad && b.min.z >= -y1 - pad && b.max.z <= -y0 + pad, `${k} ${lod}: outside its plot`);
    assert.ok(b.min.y > -0.5 && b.max.y < TOP[k], `${k} ${lod}: top at ${b.max.y}`);
    summary.push(`${k}.${lod} ${ix.count / 3}`);
  }
}

const S = new T.Scene(), cam = new T.PerspectiveCamera(), mons = [], mat = new T.MeshStandardMaterial();
let calls = 0;
cam.position.set(0, 100, 0);
const inst = await initAzharUniv({ T, S, U: { uNight: { value: 0 } }, cam, phone: false, mons, gy: () => 0, dirty: () => { calls++; } }, () => ({ mat }), prep);
assert.equal(mons.length, 6);
assert.equal(mons.filter((m) => m.visible).length, 3, 'one light model each from afar');
cam.position.set(prep.hall.cx, 30, -prep.hall.cy); inst.frame();
const near = mons.filter((m) => m.visible && m.userData.name === 'Imam Muhammad Abduh Hall');
assert.equal(near.length, 1);
assert.equal(near[0].geometry.index.count, built.hall.near.index.count, 'the full model up close');
assert.ok(calls >= 2);
inst.dispose();
assert.equal(mons.length + S.children.length, 0);
console.log('azhar_univ.mjs PASS:', summary.join(' | '));
