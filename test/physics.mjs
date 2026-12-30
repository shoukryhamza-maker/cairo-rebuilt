// Headless physics & topology test suite for Cairo, rebuilt.
// Covers: buildingSDF, roundedOBBSDF, bridgeSolids.deck/hitPen, bird.top() courtyard fix,
// and initMoto fixed-timestep frame-rate invariance + grazing wall-slide + diegetic borders.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as T from 'three';

import { buildingSDF, roundedOBBSDF, bridgeSolids } from '../site/solid.js';
import { initBird } from '../site/bird.js';
import { initMoto } from '../site/moto.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(__dirname, '..', 'site');

const approx = (actual, expected, tol, msg) => {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg || 'approx'}: expected ${expected} ± ${tol}, got ${actual}`
  );
};

// Minimal DOM/browser stubs for headless Node execution of bird.js & moto.js
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.window = globalThis.window || {};
globalThis.document = globalThis.document || { hidden: false, addEventListener: () => {} };
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.createImageBitmap = globalThis.createImageBitmap || (async () => ({ width: 1, height: 1 }));

// Mock fetch for site/*.json and dummy textures
const jsonFiles = new Set(['bike.json', 'lm_quiet.json', 'rider.json']);
globalThis.fetch = async (url) => {
  const name = path.basename(String(url));
  if (jsonFiles.has(name)) {
    const data = readFileSync(path.join(SITE, name));
    return new Response(data, { status: 200, headers: { 'content-type': 'application/json' } });
  }
  return new Response(new Uint8Array(4), { status: 200, headers: { 'content-type': 'application/octet-stream' } });
};

const getJson = async (f) => {
  const r = await fetch(f);
  if (!r.ok) throw new Error(`fetch failed: ${f}`);
  return r.json();
};

// Helper: build spatial grid structure matching site/app.js
function makeBuildingWorld(defs) {
  const GRID = 40;
  const gk = (i, j) => i * 4096 + j;
  const grid = new Map();
  const BL = [];
  const box = new Float32Array(Math.max(1, defs.length) * 4);
  defs.forEach((ringsM, bi) => {
    const ringsDm = ringsM.map((ring) => ring.map((v) => v * 10));
    BL.push([100, 'm', `B${bi}`, 0, ringsDm, 1]);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const r = ringsM[0];
    for (let i = 0; i < r.length; i += 2) {
      x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]);
      y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]);
    }
    box.set([x0, y0, x1, y1], bi * 4);
    for (let i = Math.floor(x0 / GRID) + 2000; i <= Math.floor(x1 / GRID) + 2000; i++) {
      for (let j = Math.floor(y0 / GRID) + 2000; j <= Math.floor(y1 / GRID) + 2000; j++) {
        const k = gk(i, j);
        let a = grid.get(k);
        if (!a) grid.set(k, (a = []));
        a.push(bi);
      }
    }
  });
  return { BL, box, grid, gk, GRID };
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`PASS ${name}`);
}

// ---------------------------------------------------------------------------
// 1. buildingSDF
// ---------------------------------------------------------------------------
await test('buildingSDF: miss outside returns null', () => {
  const data = makeBuildingWorld([[[0, 0, 10, 0, 10, 10, 0, 10]]]);
  assert.equal(buildingSDF(11.0, 5.0, 0.5, data), null);
  assert.equal(buildingSDF(-0.6, 5.0, 0.5, data), null);
  assert.equal(buildingSDF(5.0, 10.6, 0.5, data), null);
  assert.equal(buildingSDF(50, 50, 1.0, data), null);
});

await test('buildingSDF: exact edge distance and unit outward normal', () => {
  const data = makeBuildingWorld([[[0, 0, 10, 0, 10, 10, 0, 10]]]);
  const out = {};
  const cases = [
    [10.2, 5.0, 0.5, 0.3, 1, 0],
    [-0.2, 5.0, 0.5, 0.3, -1, 0],
    [5.0, 10.15, 0.5, 0.35, 0, 1],
    [5.0, -0.15, 0.5, 0.35, 0, -1],
  ];
  for (const [x, y, r, ePen, enx, eny] of cases) {
    const res = buildingSDF(x, y, r, data, out);
    assert.ok(res, `expected hit at (${x},${y})`);
    assert.equal(res, out, 'must reuse out object (zero-alloc)');
    assert.equal(res.b, 0, 'building index');
    approx(res.pen, ePen, 1e-4, `pen at (${x},${y})`);
    approx(res.nx, enx, 1e-4, `nx at (${x},${y})`);
    approx(res.ny, eny, 1e-4, `ny at (${x},${y})`);
    approx(Math.hypot(res.nx, res.ny), 1, 1e-4, 'unit normal');
  }
});

await test('buildingSDF: corner distance and diagonal unit normal', () => {
  const data = makeBuildingWorld([[[0, 0, 10, 0, 10, 10, 0, 10]]]);
  // Distance from (10,10) to (10.3, 10.4) is 0.5
  const res = buildingSDF(10.3, 10.4, 0.8, data);
  assert.ok(res, 'expected corner hit');
  approx(res.pen, 0.3, 1e-4, 'corner pen');
  approx(res.nx, 0.6, 1e-4, 'corner nx');
  approx(res.ny, 0.8, 1e-4, 'corner ny');
  approx(Math.hypot(res.nx, res.ny), 1, 1e-4, 'corner unit normal');
  // Outside corner radius should miss
  assert.equal(buildingSDF(10.3, 10.4, 0.45, data), null);
});

await test('buildingSDF: interior penetration and shortest-edge normal', () => {
  const data = makeBuildingWorld([[[0, 0, 10, 0, 10, 10, 0, 10]]]);
  const r = 0.4;
  // Near east wall (x=10)
  const e = buildingSDF(9.0, 5.0, r, data, {});
  assert.ok(e, 'interior hit east');
  approx(e.pen, 1.0 + r, 1e-4, 'interior east pen');
  approx(e.nx, 1.0, 1e-4, 'interior east nx');
  approx(e.ny, 0.0, 1e-4, 'interior east ny');
  // Near south wall (y=0)
  const s = buildingSDF(5.0, 0.8, r, data, {});
  assert.ok(s, 'interior hit south');
  approx(s.pen, 0.8 + r, 1e-4, 'interior south pen');
  approx(s.nx, 0.0, 1e-4, 'interior south nx');
  approx(s.ny, -1.0, 1e-4, 'interior south ny');
  // Depenetration places point outside boundary by radius r
  const px = 9.0 + e.nx * e.pen;
  const py = 5.0 + e.ny * e.pen;
  approx(px, 10 + r, 1e-4, 'depenetrated east x');
  approx(py, 5.0, 1e-4, 'depenetrated east y');
});

await test('buildingSDF: courtyard hole stays open inside and pushes inward at inner wall', () => {
  // Outer 20x20 m, courtyard hole 5..15 x 5..15 m
  const data = makeBuildingWorld([[
    [0, 0, 20, 0, 20, 20, 0, 20],
    [5, 5, 5, 15, 15, 15, 15, 5],
  ]]);
  // Open courtyard center
  assert.equal(buildingSDF(10, 10, 0.5, data), null);
  assert.equal(buildingSDF(10, 10, 4.9, data), null);
  // Touching west inner courtyard wall (x=5) from inside courtyard (x=5.2)
  const inner = buildingSDF(5.2, 10, 0.5, data);
  assert.ok(inner, 'inner courtyard wall hit');
  approx(inner.pen, 0.3, 1e-4, 'inner wall pen');
  approx(inner.nx, 1.0, 1e-4, 'inner wall normal points into courtyard (+x)');
  approx(inner.ny, 0.0, 1e-4, 'inner wall ny');
  // Inside west solid wall (x=2) pushes out toward west (-x)
  const solid = buildingSDF(2.0, 10, 0.5, data);
  assert.ok(solid, 'solid ring wall hit');
  approx(solid.pen, 2.5, 1e-4, 'solid wall pen');
  approx(solid.nx, -1.0, 1e-4, 'solid wall normal points outward (-x)');
  // Inside solid wall closer to courtyard inner edge (x=4.5) pushes toward courtyard (+x)
  const innerSide = buildingSDF(4.5, 10, 0.5, data);
  assert.ok(innerSide, 'solid ring wall near courtyard hit');
  approx(innerSide.pen, 1.0, 1e-4, 'innerSide pen');
  approx(innerSide.nx, 1.0, 1e-4, 'innerSide normal points to nearest edge (+x)');
});

await test('buildingSDF: negative world coordinates work with grid key', () => {
  const data = makeBuildingWorld([[[-260, -360, -240, -360, -240, -340, -260, -340]]]);
  assert.equal(buildingSDF(-238, -350, 0.5, data), null);
  const res = buildingSDF(-239.7, -350, 0.5, data);
  assert.ok(res, 'negative coords hit');
  approx(res.pen, 0.2, 1e-4, 'neg pen');
  approx(res.nx, 1, 1e-4, 'neg nx');
  approx(res.ny, 0, 1e-4, 'neg ny');
});

// ---------------------------------------------------------------------------
// 2. roundedOBBSDF
// ---------------------------------------------------------------------------
await test('roundedOBBSDF: miss, face contact, and out reuse', () => {
  // Heading a=0 -> forward (sin0, -cos0) = (0, -1), width axis along x
  const cx = 0, cy = 0, a = 0, hl = 2.2, hw = 0.88, rc = 0.24;
  assert.equal(roundedOBBSDF(0, -3.5, 0.5, cx, cy, a, hl, hw, rc), null);
  assert.equal(roundedOBBSDF(2.0, 0, 0.5, cx, cy, a, hl, hw, rc), null);

  const out = {};
  // Front face at y = -hl
  const front = roundedOBBSDF(0, -hl - 0.1, 0.4, cx, cy, a, hl, hw, rc, out);
  assert.ok(front);
  assert.equal(front, out, 'must reuse out');
  approx(front.pen, 0.3, 1e-4, 'front pen');
  approx(front.nx, 0, 1e-4, 'front nx');
  approx(front.ny, -1, 1e-4, 'front ny');
  // Side face at x = +hw
  const side = roundedOBBSDF(hw + 0.15, 0, 0.4, cx, cy, a, hl, hw, rc);
  assert.ok(side);
  approx(side.pen, 0.25, 1e-4, 'side pen');
  approx(side.nx, 1, 1e-4, 'side nx');
  approx(side.ny, 0, 1e-4, 'side ny');
});

await test('roundedOBBSDF: smooth rounded corner normal continuity (no 90 deg flip)', () => {
  const cx = 0, cy = 0, a = 0, hl = 2.2, hw = 0.88, rc = 0.24;
  const r = 0.45;
  // Corner fillet center for (+hw, -hl) is (hw - rc, -(hl - rc))
  const icx = hw - rc;
  const icy = -(hl - rc);
  const d = rc + 0.08; // inside contact radius (rc + r)
  let prevAng = null;
  let maxStep = 0;
  let totalRot = 0;
  for (let deg = 0; deg <= 90; deg += 3) {
    const th = (deg * Math.PI) / 180;
    const x = icx + Math.cos(th) * d;
    const y = icy - Math.sin(th) * d;
    const res = roundedOBBSDF(x, y, r, cx, cy, a, hl, hw, rc);
    assert.ok(res, `corner hit at deg=${deg}`);
    approx(Math.hypot(res.nx, res.ny), 1, 1e-4, `unit normal at deg=${deg}`);
    approx(res.pen, rc + r - d, 1e-3, `constant pen at deg=${deg}`);
    const ang = Math.atan2(res.ny, res.nx);
    if (prevAng !== null) {
      const delta = Math.abs(Math.atan2(Math.sin(ang - prevAng), Math.cos(ang - prevAng)));
      maxStep = Math.max(maxStep, delta);
      totalRot += delta;
    }
    prevAng = ang;
  }
  assert.ok(maxStep < (8 * Math.PI) / 180, `normal jumped too abruptly: ${(maxStep * 180 / Math.PI).toFixed(2)} deg`);
  approx(totalRot, Math.PI / 2, 0.08, 'total normal rotation across corner ~90 deg');
});

await test('roundedOBBSDF: interior penetration and rotated box', () => {
  const cx = 5, cy = -3, a = Math.PI / 3, hl = 2.0, hw = 0.9, rc = 0.2;
  const s = Math.sin(a), c = -Math.cos(a); // forward unit vector in (x,y)
  const rx = -c, ry = s; // perpendicular unit vector
  // Point just outside front face along rotated forward axis
  const px = cx + s * (hl + 0.1), py = cy + c * (hl + 0.1);
  const res = roundedOBBSDF(px, py, 0.4, cx, cy, a, hl, hw, rc);
  assert.ok(res, 'rotated front hit');
  approx(res.pen, 0.3, 1e-4, 'rotated front pen');
  approx(res.nx, s, 1e-4, 'rotated front nx');
  approx(res.ny, c, 1e-4, 'rotated front ny');

  // Point just outside side face along rotated side axis
  const sx = cx + rx * (hw + 0.05), sy = cy + ry * (hw + 0.05);
  const sres = roundedOBBSDF(sx, sy, 0.35, cx, cy, a, hl, hw, rc);
  assert.ok(sres, 'rotated side hit');
  approx(sres.pen, 0.3, 1e-4, 'rotated side pen');
  approx(sres.nx, rx, 1e-4, 'rotated side nx');
  approx(sres.ny, ry, 1e-4, 'rotated side ny');

  // Interior point near side wall (0.3 m inside +side)
  const ix = cx + rx * (hw - 0.3), iy = cy + ry * (hw - 0.3);
  const ires = roundedOBBSDF(ix, iy, 0.25, cx, cy, a, hl, hw, rc);
  assert.ok(ires, 'rotated interior hit');
  assert.ok(ires.pen > 0.25, `interior pen should exceed radius: ${ires.pen}`);
  approx(ires.pen, 0.3 + 0.25, 1e-2, 'rotated interior pen');
  approx(ires.nx, rx, 1e-2, 'rotated interior nx');
  approx(ires.ny, ry, 1e-2, 'rotated interior ny');
});

// ---------------------------------------------------------------------------
// 3. bridgeSolids.deck & hitPen
// ---------------------------------------------------------------------------
await test('bridgeSolids.deck: sheet separation (onBridge false vs true)', () => {
  const BS = bridgeSolids(() => 0);
  // Flat 20 m deck at height 1.5, underside 0.5, width ±6 m
  BS.deckSeg(0, 0, 1.5, 0.5, 20, 0, 1.5, 0.5, 6, 6);
  // At z = 1.0, deck is 0.50 m above -> in (0.38, 0.65)
  assert.equal(BS.deck(10, 0, 1.0, 0), 0, 'onBridge=false (default) must NOT snap up 0.50 m');
  assert.equal(BS.deck(10, 0, 1.0, 0, false), 0, 'onBridge=false explicit must NOT snap up 0.50 m');
  assert.equal(BS.deck(10, 0, 1.0, 0, true), 1.5, 'onBridge=true MUST stay attached within 0.65 m');
  // At z = 1.2, deck is 0.30 m above -> < 0.38 -> both attach
  assert.equal(BS.deck(10, 0, 1.2, 0, false), 1.5, 'within 0.38 m attaches even when off bridge');
  assert.equal(BS.deck(10, 0, 1.2, 0, true), 1.5, 'within 0.38 m attaches when on bridge');
  // At z = 0.7, deck is 0.80 m above -> > 0.65 -> neither attaches
  assert.equal(BS.deck(10, 0, 0.7, 0, false), 0, '0.80 m above does not attach (off)');
  assert.equal(BS.deck(10, 0, 0.7, 0, true), 0, '0.80 m above does not attach (on)');
});

await test('bridgeSolids.deck: linear sidewalk bevel over [h, h+0.22]', () => {
  const BS = bridgeSolids(() => 0);
  const h = 4.0;
  // Deck along +x; l = dy*ux - dx*uy = y. Width ±8 m so L - h = 4.0 > 1.3.
  BS.deckSeg(0, 0, 3.0, 1.5, 20, 0, 3.0, 1.5, 8, 8, 8, 8, h);
  for (const sgn of [1, -1]) {
    approx(BS.deck(10, sgn * (h - 0.1), 3.0, 0, true), 3.0, 1e-4, `carriageway flat sgn=${sgn}`);
    approx(BS.deck(10, sgn * h, 3.0, 0, true), 3.0, 1e-4, `bevel start sgn=${sgn}`);
    approx(BS.deck(10, sgn * (h + 0.055), 3.0, 0, true), 3.04, 1e-3, `bevel 25% sgn=${sgn}`);
    approx(BS.deck(10, sgn * (h + 0.11), 3.0, 0, true), 3.08, 1e-3, `bevel 50% sgn=${sgn}`);
    approx(BS.deck(10, sgn * (h + 0.165), 3.0, 0, true), 3.12, 1e-3, `bevel 75% sgn=${sgn}`);
    approx(BS.deck(10, sgn * (h + 0.22), 3.0, 0, true), 3.16, 1e-3, `bevel end sgn=${sgn}`);
    approx(BS.deck(10, sgn * (h + 1.0), 3.0, 0, true), 3.16, 1e-4, `sidewalk flat sgn=${sgn}`);
  }
});

await test('bridgeSolids.hitPen: returns [nx, ny, pen] and matches hit()', () => {
  const BS = bridgeSolids(() => 0);
  // Wall along x-axis at y=5, from z=0 to z=2, half-thickness 0.2
  BS.wall(0, 5, 0, 2, 20, 5, 0, 2, 0.2);
  assert.equal(typeof BS.hitPen, 'function', 'hitPen must be exposed');
  assert.equal(BS.hitPen(10, 4.0, 0.5, 0.4), null, 'clear of wall');
  const out = [0, 0, 0];
  const hp = BS.hitPen(10, 4.7, 0.5, 0.4, out);
  assert.ok(hp, 'wall hitPen expected');
  assert.equal(hp, out, 'hitPen reuses out');
  approx(hp[0], 0, 1e-4, 'wall nx');
  approx(hp[1], -1, 1e-4, 'wall ny');
  approx(hp[2], 0.3, 1e-4, 'wall pen'); // (0.2 + 0.4) - 0.3 = 0.3
  const h = BS.hit(10, 4.7, 0.5, 0.4);
  assert.ok(h);
  approx(h[0], hp[0], 1e-4, 'hit matches hitPen nx');
  approx(h[1], hp[1], 1e-4, 'hit matches hitPen ny');
});

// ---------------------------------------------------------------------------
// 4. bird.top() courtyard ceiling fix (b[5] === 9)
// ---------------------------------------------------------------------------
await test('bird.top(): courtyard b[5]===9 stays open when cov is true', () => {
  const S = new T.Scene();
  // Create a real 3D mesh covering a 40x40 m region at y=2.0 (simulating landmark courtyard floor)
  const planeGeo = new T.PlaneGeometry(40, 40);
  planeGeo.rotateX(-Math.PI / 2);
  const courtMesh = new T.Mesh(planeGeo, new T.MeshBasicMaterial());
  courtMesh.position.set(0, 2.0, 0);
  courtMesh.userData.name = 'azhar_courtyard';
  S.add(courtMesh);

  // BL entries: [h_dm, src, name, g, rings, style]
  const BL = [
    [250, 'm', 'Al-Azhar Courtyard', 0, [], 9], // style=9, src='m' -> must stay open when cov
    [250, 'g', 'Cairo Univ Courtyard', 0, [], 9], // style=9, src='g' -> must stay open when cov
    [250, 'm', 'Regular Building', 0, [], 1], // style=1, src='m' -> still capped at 25m
    [250, 'w', 'Legacy Landmark', 0, [], 1], // src='w' -> open when cov
  ];

  let curB = -1;
  const U = {
    uNight: { value: 0 },
    uSun: { value: new T.Vector3(0.3, 0.9, 0.3) },
    uSunCol: { value: new T.Color(1, 1, 1) },
  };
  const bird = initBird({
    BR: { deck: (x, y, z, lo) => lo, hit: () => null },
    S,
    U,
    cam: new T.PerspectiveCamera(),
    shade: (m) => m,
    phone: false,
    gy: () => 0,
    inBuilding: () => curB,
    onLand: () => true,
    BL,
    baseZ: () => 0,
    mons: [courtMesh],
    spires: [],
    pyramids: () => [],
    muted: () => true,
    sdf: () => null,
  });

  // Trigger synchronous rasterization of courtMesh via place()
  bird.place(0, 0, 15, 0);
  assert.ok(bird.fields.size > 0, 'courtyard mesh should be rasterized into bird.fields');

  // Inside covered courtyard: style=9 with src='m' or 'g' must return floor ~2.0, NOT 25.0
  curB = 0;
  approx(bird.top(0, 0), 2.0, 0.3, 'style=9 src=m stays open inside courtyard');
  curB = 1;
  approx(bird.top(0, 0), 2.0, 0.3, 'style=9 src=g stays open inside courtyard');
  // Legacy src='w' also stays open
  curB = 3;
  approx(bird.top(0, 0), 2.0, 0.3, 'src=w stays open inside courtyard');
  // Normal building (style=1, src='m') is STILL capped at 25.0
  curB = 2;
  approx(bird.top(0, 0), 25.0, 0.3, 'normal building capped at roof height');
  // Outside covered mesh (x=100), even style=9 falls back to OSM height if inBuilding
  curB = 0;
  approx(bird.top(100, 0), 25.0, 0.3, 'uncovered style=9 falls back to OSM roof height');
});

// ---------------------------------------------------------------------------
// 5. initMoto frame-rate invariance, grazing wall-slide & diegetic borders
// ---------------------------------------------------------------------------
async function makeMoto({ gy = () => 0, gySmooth, inBuilding = () => -1, sdf = null, onLand = () => true } = {}) {
  const S = new T.Scene();
  const U = { uTime: { value: 0 }, uNight: { value: 0 } };
  const life = {
    deck: (x, y, z) => gy(x, y),
    solidAt: () => null,
    contactsAt: (x, y, r, z, out = []) => { out.length = 0; return out; },
    nearestStreet: (x, y) => ({ x, y, dx: 0, dy: -1 }),
  };
  const BR = {
    deck: (x, y, z, lo) => lo,
    hit: () => null,
    hitPen: () => null,
  };
  const opts = {
    BR,
    get: getJson,
    S,
    U,
    cam: new T.PerspectiveCamera(60, 16 / 9, 0.12, 5000),
    shade: (m) => m,
    phone: false,
    gy,
    gySmooth: gySmooth || gy,
    life,
    inBuilding,
    onLand,
    BL: [],
    baseZ: () => 0,
    sdf,
  };
  return initMoto(opts);
}

await test('initMoto: frame-rate invariance (30 Hz vs 60 Hz vs 120 Hz + jittered dt)', async () => {
  const sim = async (dts) => {
    const moto = await makeMoto();
    moto.place(0, 0, 0);
    for (let i = 0; i < dts.length; i++) {
      const dt = dts[i];
      // Accelerate straight for 1.5 s, then carve right for 1.5 s
      const t = dts.slice(0, i).reduce((a, b) => a + b, 0);
      const inp = { thr: 1, brk: 0, steer: t > 1.5 ? 0.5 : 0, hand: 0 };
      moto.step(dt, inp);
      moto.pose();
      moto.camera(dt);
    }
    return { x: moto.me.x, y: moto.me.y, a: moto.me.a, v: moto.me.v };
  };

  const T_TOT = 3.0;
  const fixedDts = (hz) => Array(Math.round(T_TOT * hz)).fill(1 / hz);
  // Deterministic jittered dt between ~1/120 and ~1/22 s, summing exactly to 3.0 s
  const jittered = [];
  let sum = 0, seed = 1337;
  while (sum < T_TOT - 1e-9) {
    seed = (seed * 16807) % 2147483647;
    const u = seed / 2147483647;
    const dt = Math.min(T_TOT - sum, 0.008 + u * 0.036);
    jittered.push(dt);
    sum += dt;
  }

  const r120 = await sim(fixedDts(120));
  const r60 = await sim(fixedDts(60));
  const r30 = await sim(fixedDts(30));
  const rJit = await sim(jittered);

  assert.ok(Math.hypot(r120.x, r120.y) > 20, `expected bike to travel >20 m, got ${Math.hypot(r120.x, r120.y).toFixed(2)}`);
  for (const [label, r] of [['60Hz', r60], ['30Hz', r30], ['jitter', rJit]]) {
    const dp = Math.hypot(r.x - r120.x, r.y - r120.y);
    const da = Math.abs(Math.atan2(Math.sin(r.a - r120.a), Math.cos(r.a - r120.a)));
    const dv = Math.abs(r.v - r120.v);
    assert.ok(dp < 0.25, `${label} vs 120Hz pos diff ${dp.toFixed(4)} m (limit 0.25 m)`);
    assert.ok(da < 0.03, `${label} vs 120Hz heading diff ${da.toFixed(4)} rad (limit 0.03 rad)`);
    assert.ok(dv < 0.25, `${label} vs 120Hz speed diff ${dv.toFixed(4)} m/s (limit 0.25 m/s)`);
  }
});

await test('initMoto: grazing wall-slide (no super-elastic bounce, no velcro stick)', async () => {
  // Long solid building wall along x = 10 (solid for x in [10, 30], y in [-150, 150])
  const data = makeBuildingWorld([[[10, -150, 30, -150, 30, 150, 10, 150]]]);
  const inB = (x, y) => (x >= 10 && x <= 30 && y >= -150 && y <= 150 ? 0 : -1);
  const sdf = (x, y, r, out) => buildingSDF(x, y, r, data, out);
  const moto = await makeMoto({ inBuilding: inB, sdf });

  // Heading slightly east of north (a = +0.20 rad ≈ 11.5° into wall x=10; sinInc ≈ 0.20 < 0.47)
  // Forward in (x, y) is (sin a, -cos a) -> moves +x, -y
  moto.place(8.2, 0, 0.20);

  let maxX = -Infinity;
  let maxOutVx = 0; // negative vx means bouncing away from wall
  let sawContact = false;
  for (let i = 0; i < 180; i++) {
    moto.step(1 / 60, { thr: 1, brk: 0, steer: 0, hand: 0 });
    maxX = Math.max(maxX, moto.me.x);
    if (moto.me.x > 9.1) sawContact = true;
    if (sawContact && moto.me.vx < 0) maxOutVx = Math.max(maxOutVx, -moto.me.vx);
  }

  assert.ok(sawContact, 'bike should reach and graze the wall at x=10');
  assert.ok(maxX < 10.0, `bike penetrated wall: maxX=${maxX.toFixed(3)}`);
  // No super-elastic bounce away from wall
  assert.ok(maxOutVx < 1.5, `super-elastic bounce detected: maxOutVx=${maxOutVx.toFixed(3)} m/s`);
  // No velcro stickiness: bike must slide far along -y and retain forward speed
  const slid = -moto.me.y;
  assert.ok(slid > 12, `bike stuck to wall: slid only ${slid.toFixed(2)} m`);
  assert.ok(moto.me.v > 4, `bike lost too much speed during grazing slide: v=${moto.me.v.toFixed(2)} m/s`);
});

await test('initMoto: diegetic quiet & edge soft cushions set B.quiet / B.edge', async () => {
  const moto = await makeMoto();
  assert.equal(typeof moto.B.edge, 'boolean', 'B.edge must be boolean');
  assert.equal(typeof moto.B.quiet, 'boolean', 'B.quiet must be boolean');
  assert.equal(typeof moto.B.onBr, 'boolean', 'B.onBr must be boolean');

  // Edge cushion: MOTO_BOX east limit is x = 2450 (cushion starts at 2390)
  // Heading east (a = Math.PI / 2)
  moto.place(2370, 0, Math.PI / 2);
  let sawEdge = false;
  for (let i = 0; i < 180; i++) {
    moto.step(1 / 60, { thr: 1, brk: 0, steer: 0, hand: 0 });
    if (moto.B.edge) sawEdge = true;
  }
  assert.ok(sawEdge, 'B.edge should trigger inside MOTO_BOX border cushion');
  assert.ok(moto.me.x <= 2460, `bike should be softly held near MOTO_BOX edge, got x=${moto.me.x.toFixed(2)}`);

  // Quiet sanctuary cushion: pick centroid of first polygon in lm_quiet.json
  const quiet = await getJson('lm_quiet.json');
  const ring = quiet[0];
  let cx = 0, cy = 0;
  for (let i = 0; i < ring.length; i += 2) { cx += ring[i]; cy += ring[i + 1]; }
  cx /= (ring.length / 2) * 10;
  cy /= (ring.length / 2) * 10;
  // Find a point just outside polygon along +x
  let startX = cx;
  while (moto.holy(startX, cy) && startX - cx < 400) startX += 2;
  moto.place(startX + 10, cy, -Math.PI / 2); // heading west toward quiet polygon
  let sawQuiet = false;
  for (let i = 0; i < 240; i++) {
    moto.step(1 / 60, { thr: 1, brk: 0, steer: 0, hand: 0 });
    if (moto.B.quiet) {
      sawQuiet = true;
      assert.equal(moto.B.shake, 0, 'quiet cushion should not shake');
    }
  }
  assert.ok(sawQuiet, 'B.quiet should trigger approaching lm_quiet polygon');
});

console.log(`\nALL ${passed} PHYSICS TESTS PASSED`);
