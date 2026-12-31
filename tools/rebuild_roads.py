"""Rebuild Cairo's outer elevated road network, Ring Road embankments, and interchanges.

Pure stdlib + numpy + scipy (no shapely required).
Reads:
  - site/{streets,giza_streets,fill_streets}.json
  - site/{layers,giza_layers,fill_layers}.json
  - site/{giza_terrain,east_terrain,plateau,names,nile}.json
  - site/{buildings,giza_buildings,fill_b*.json}
  - Optional live OSM Overpass cache (--osm path/to/osm_roads_pr6.json, ODbL 1.0)

Preserves untouched:
  - Central Nile bridges (Qasr el-Nil, 6 October, 15 May, Al-Galaa, University, Abbas, Azhar)
  - Qasr el-Nil lion plinths ('e') and Nile shore gaps ('q') in layers.json
  - All footbridges (c == 0 / st == 5 'F')
  - All non-bridge keys in layers/giza_layers/fill_layers.json
  - All Downtown ground streets, buildings, clutter, and baked asphalt

Usage:
  python tools/rebuild_roads.py --site site --osm scratch/osm_roads_pr6.json [--dry-run]
"""
import argparse, base64, collections, glob, gzip, json, math, os, sys, time
import numpy as np
from scipy.optimize import linprog
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree

SF = ('streets', 'giza_streets', 'fill_streets')
LF = ('layers', 'giza_layers', 'fill_layers')
S2L = dict(zip(SF, LF))
SI = 'QABRTF'
PAV = {'Q': 2.7, 'A': 0.95, 'B': 1.6, 'R': 0.5, 'T': 0.45, 'F': 0.12}
MAP_X0, MAP_X1, MAP_Y0, MAP_Y1 = -13000.0, 2420.0, -9420.0, 1650.0
QBOX = (-1300.0, -650.0, -835.0, -540.0)
NEED_DECK = 5.95
NEED_STREET = 5.45

# Preserved central Nile bridges matching tools/jn_data.py
MAIN_KEYS = {
    '6 أكتوبر': '6 October', '15 مايو': '15 May', '26 يوليو': '26 July axis',
    'قصر النيل': 'Qasr el-Nil', 'كوبري الجلاء': 'Al-Galaa', 'الجامعه': 'University',
    'عباس': 'Abbas', 'الازهر': 'Azhar', 'باب الخلق': 'Azhar',
    'مهمشه': '6 October', 'الاهرام': 'Abbas',
}
STOP_KEYS = ('كمال', 'صفط', 'فيصل', 'ثروت', 'بولاق', 'الدقى', 'الزمر', 'السودان', 'الصالح')

# Visual Google Maps Satellite/3D stack-order overrides (Imagery verified at 15z-19z, high confidence):
# Each entry: ((x, y, radius), upper_substr, lower_substr, note)
# No Google API/vector data stored — purely vertical ordering constraints on OSM geometry.
STACK_OVERRIDES = [
    # 1. Ring Road x Maryouteya / Manshiyet El-Bakary (30.0074, 31.1378):
    #    Curved directional flyover (L3) > Ring Road mainline & Route 75 (L2) > Maryouteya Canal road (ground)
    ((-9970, -4600, 180), 'الدائري', 'المريوطية', 'Ring Road over Maryouteya Canal road'),
    ((-9945, -4490, 160), 'منشأة البكاري', 'الدائري', 'Manshiyet El-Bakary curved flyover over Ring Road'),
    # 2. Mariottia Corridor / Ring Road spur x Al Haram & Tersa (29.9906, 31.1495 / 29.9881, 31.1508):
    #    Elevated twin-carriageway spur passes continuously over Al Haram & Tersa (surface)
    # 3. Kamal Amer x Saft el-Laban / Tharwat Bridge (30.0282, 31.2000):
    #    Kamal Amer Axis unbroken at L3 straight over BOTH Saft el-Laban northern ramp and Tharwat Bridge
    ((-3950, -2320, 240), 'كمال عامر', 'صفط', 'Kamal Amer over Saft el-Laban'),
    ((-3950, -2320, 240), 'كمال عامر', 'ثروت', 'Kamal Amer over Tharwat Bridge'),
    # 4. Kamal Amer x King Faisal Bridge (30.0148, 31.2043):
    #    Kamal Amer steel-truss span (L3) over King Faisal / Giza Bridge (L2)
    ((-3555, -3795, 180), 'كمال عامر', 'فيصل', 'Kamal Amer over King Faisal Bridge'),
    # 5. Ain El-Sira x NMEC (30.0074, 31.2545):
    #    Ain El-Sira Bridge (L3) over NMEC Civilization Museum Bridge (L2)
    ((1310, -4605, 180), 'عين الصيره', 'متحف الحضاره', 'Ain El-Sira over NMEC Bridge'),
    # 6. Ring Road x 26 July Axis (30.0622, 31.1749) & Nahia (30.0446, 31.1749):
    #    Ring Road continuously elevated straight over 26th of July Corridor
    ((-6400, 1460, 280), 'الدائري', '26 يوليو', 'Ring Road over 26 July Axis'),
]

nk = lambda p: (math.floor(p[0] * 2.0 + 0.5), math.floor(p[1] * 2.0 + 0.5))
Ln = lambda p: np.r_[0.0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]
cm = lambda v: int(round(float(v) * 100.0))
r1 = lambda v: round(float(v) * 10.0, 1)


def tang(v):
    l = float(np.hypot(v[0], v[1]))
    return v / l if l > 1e-9 else np.array([1.0, 0.0])


def densify(p, step=4.0):
    o = [p[0]]
    for a, b in zip(p, p[1:]):
        n = max(1, int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / step)))
        for i in range(1, n + 1):
            o.append(a + (b - a) * (i / n))
    return np.array(o, dtype=float)


def seg_intersect(ax, ay, bx, by, cx, cy, dx, dy, margin=0.0):
    ux, uy = bx - ax, by - ay
    vx, vy = dx - cx, dy - cy
    den = ux * vy - uy * vx
    if abs(den) < 1e-9:
        return None
    t = ((cx - ax) * vy - (cy - ay) * vx) / den
    u = ((cx - ax) * uy - (cy - ay) * ux) / den
    if margin <= t <= 1.0 - margin and margin <= u <= 1.0 - margin:
        lu = math.hypot(ux, uy)
        lv = math.hypot(vx, vy)
        cosa = abs(ux * vx + uy * vy) / max(1e-9, lu * lv)
        return (t, u, ax + t * ux, ay + t * uy, cosa)
    return None


def pt_seg_proj(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    l2 = dx * dx + dy * dy
    if l2 < 1e-12:
        return 0.0, ax, ay, math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / l2))
    qx, qy = ax + t * dx, ay + t * dy
    return t, qx, qy, math.hypot(px - qx, py - qy)


def pt_in_poly(x, y, ring):
    c = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        yi, yj = ring[i, 1], ring[j, 1]
        if (yi > y) != (yj > y):
            xi, xj = ring[i, 0], ring[j, 0]
            if x < (xj - xi) * (y - yi) / (yj - yi) + xi:
                c = not c
        j = i
    return c


def pt_in_tri(x, y, t):
    (x0, y0), (x1, y1), (x2, y2) = t
    d1 = (x - x1) * (y0 - y1) - (x0 - x1) * (y - y1)
    d2 = (x - x2) * (y1 - y2) - (x1 - x2) * (y - y2)
    d3 = (x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)
    has_neg = (d1 < 0) or (d2 < 0) or (d3 < 0)
    has_pos = (d1 > 0) or (d2 > 0) or (d3 > 0)
    return not (has_neg and has_pos)


def load_ground(site_dir):
    """Exact runtime gy(x, y) matching site/giza.js and site/plateau.js."""
    gt = json.load(open(os.path.join(site_dir, 'giza_terrain.json')))
    et = json.load(open(os.path.join(site_dir, 'east_terrain.json')))
    (tx, ty, TR, TW, TH), HT = gt[0], np.array(gt[1], dtype=np.float64)
    (ex, ey, ER, EW, EH), ET = et[0], np.array(et[1], dtype=np.float64)

    PL = json.load(open(os.path.join(site_dir, 'plateau.json')))
    px0, py0, PR, PNX, PNY, PQ = PL['g']
    PW = PNX + 1
    PN = PW * (PNY + 1)
    raw_b = gzip.decompress(base64.b64decode(PL['d']))
    lo = np.frombuffer(raw_b[:PN], dtype=np.uint8).astype(np.int32)
    hi = np.frombuffer(raw_b[PN:2 * PN], dtype=np.uint8).astype(np.int32)
    raw16 = lo | (hi << 8)
    dd = np.where(raw16 >= 32768, raw16 - 65536, raw16).reshape(PNY + 1, PW)
    PH = dd.cumsum(axis=1).cumsum(axis=0).ravel().astype(np.float64) / PQ
    px1, py1 = px0 + PNX * PR, py0 + PNY * PR

    def cell(H, W, i, j, u, v):
        k = j * W + i
        A = H[k]
        D = H[k + W + 1]
        return (A + (H[k + 1] - A) * u + (D - H[k + 1]) * v if u > v
                else A + (H[k + W] - A) * v + (D - H[k + W]) * u) / 10.0

    def gy(x, y):
        if px0 <= x <= px1 and py0 <= y <= py1:
            a = (x - px0) / PR
            b = (y - py0) / PR
            i = min(PNX - 1, int(a))
            j = min(PNY - 1, int(b))
            u = a - i
            v = b - j
            k = j * PW + i
            return float((PH[k] * (1.0 - u) + PH[k + 1] * u) * (1.0 - v) +
                         (PH[k + PW] * (1.0 - u) + PH[k + PW + 1] * u) * v)
        if x > ex and y < ey + ER * (EH - 1):
            a = (x - ex) / ER
            b = (y - ey) / ER
            if 0.0 <= a < EW - 1 and 0.0 <= b < EH - 1:
                return float(cell(ET, EW, int(a), int(b), a - int(a), b - int(b)))
            return 0.0
        a = (x - tx) / TR
        b = (y - ty) / TR
        if a < 0.0 or b < 0.0 or a >= TW - 1 or b >= TH - 1:
            return 0.0
        return float(cell(HT, TW, int(a), int(b), a - int(a), b - int(b)))

    return gy


class NameIndex:
    def __init__(self, site_dir):
        N = json.load(open(os.path.join(site_dir, 'names.json'), encoding='utf-8'))
        self.grid = collections.defaultdict(list)
        for r in N['l']:
            ar, en = N['n'][r[0]]
            px, py = r[2], r[3]
            pts = [(px, py)]
            for i in range(4, len(r), 2):
                px += r[i]
                py += r[i + 1]
                pts.append((px, py))
            for a, b in zip(pts, pts[1:]):
                mx, my = (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5
                self.grid[(int(mx // 80), int(my // 80))].append((a, b, ar, en))

    def lookup(self, pts, max_d=8.0):
        m = pts[len(pts) // 2]
        cx, cy = int(m[0] // 80), int(m[1] // 80)
        best = (max_d * max_d, ('', ''))
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for a, b, ar, en in self.grid.get((cx + i, cy + j), ()):
                    _, _, _, d = pt_seg_proj(m[0], m[1], a[0], a[1], b[0], b[1])
                    d2 = d * d
                    if d2 < best[0]:
                        best = (d2, (ar, en))
        return best[1]


class SegIndex:
    """Fast spatial index of polyline segments using 25m grid."""
    def __init__(self, cell=25.0):
        self.cell = cell
        self.grid = collections.defaultdict(list)
        self.segs = []

    def add(self, owner, a, b, extra=None):
        idx = len(self.segs)
        self.segs.append((owner, float(a[0]), float(a[1]), float(b[0]), float(b[1]), extra))
        c = self.cell
        i0, i1 = int(math.floor(min(a[0], b[0]) / c)), int(math.floor(max(a[0], b[0]) / c))
        j0, j1 = int(math.floor(min(a[1], b[1]) / c)), int(math.floor(max(a[1], b[1]) / c))
        for i in range(i0, i1 + 1):
            for j in range(j0, j1 + 1):
                self.grid[(i, j)].append(idx)

    def query_box(self, x0, y0, x1, y1):
        c = self.cell
        seen = set()
        for i in range(int(math.floor(x0 / c)), int(math.floor(x1 / c)) + 1):
            for j in range(int(math.floor(y0 / c)), int(math.floor(y1 / c)) + 1):
                for idx in self.grid.get((i, j), ()):
                    if idx not in seen:
                        seen.add(idx)
                        yield self.segs[idx]

    def query_pt(self, x, y, r):
        return self.query_box(x - r, y - r, x + r, y + r)


class Ed:
    __slots__ = (
        'f', 'i', 'c', 'w', 'ow', 'br', 'p', 'z', 'row', 'nm', 'en', 'main',
        'sel', 'st', 'lay', 'orig', 'emb', 'd', 'K', 'dz', 'zo', 'g',
        's', 'P', 'Z', 'gr', 't', 'n', 'N', 'H', 'm0', 'm1', 'hi', 'lo',
        'cl', 'S', 'G', 'W', 'gz', 'PV', 'R', 'wet', 'T', 'sol', 'over_st',
        'k', 'L_seg', 'cum0', 'p0', 'z0', 'w0', 'osm_id', 'is_new', 'wk', 'hid',
    )

    def __init__(self):
        self.main = None
        self.sel = False
        self.st = 'A'
        self.lay = 1
        self.orig = True
        self.emb = False
        self.osm_id = 0
        self.is_new = False
        self.wk = 0
        self.hid = 0
        self.row = None
        self.z = None
        self.over_st = None


def style_of(e):
    a = e.nm or ''
    if e.c == 0:
        return 'F'
    if 'قصر النيل' in a:
        return 'Q'
    L = float(np.hypot(*np.diff(e.p, axis=0).T).sum())
    if e.c == 1 or (L < 45 and e.c == 2):
        return 'T'
    if any(k in a for k in ('الدائري', 'كمال عامر', 'المنيب', 'عمرو بن', 'صفط', 'عرابى',
                            'عرابي', 'الاوتوستراد', 'صلاح سالم', 'عين الصيره', 'عين الصيرة',
                            'والى', 'والي', 'مشعل', 'متحف الحضاره', 'متحف الحضارة')):
        return 'R'
    if any(k in a for k in ('الجلاء', 'الجامعه', 'الجامعة', 'عباس', 'الملك الصالح',
                            'عبد العزيز', 'السيالة', 'فيصل', 'ثروت')):
        return 'B'
    x, y = e.p[len(e.p) // 2]
    if x < -5200 or y < -4200 or y > 2300:
        return 'R'
    return 'A'


def load_osm(osm_path):
    if not osm_path or not os.path.exists(osm_path):
        return []
    data = json.load(open(osm_path, encoding='utf-8'))
    return [w for w in data.get('ways', []) if w.get('tunnel', 'no') == 'no' and len(w.get('pts', [])) >= 2]


def build_osm_index(osm_ways):
    idx = SegIndex(30.0)
    for wi, w in enumerate(osm_ways):
        pts = w['pts']
        for a, b in zip(pts, pts[1:]):
            idx.add(wi, a, b)
    return idx


def match_osm(e, osm_ways, osm_idx):
    """Return best matching OSM way dict for edge e, or None."""
    if len(e.p) < 2:
        return None
    L = Ln(e.p)
    tot = L[-1]
    if tot < 1.0:
        return None
    samples = np.linspace(0.15, 0.85, min(5, max(2, int(tot // 20) + 1)))
    votes = collections.Counter()
    for f in samples:
        s = f * tot
        k = min(len(L) - 2, max(0, int(np.searchsorted(L, s, side='right') - 1)))
        t = (s - L[k]) / max(1e-6, L[k + 1] - L[k])
        px = e.p[k, 0] + (e.p[k + 1, 0] - e.p[k, 0]) * t
        py = e.p[k, 1] + (e.p[k + 1, 1] - e.p[k, 1]) * t
        u = tang(e.p[k + 1] - e.p[k])
        best_wi = None
        best_d = 9.0
        for wi, ax, ay, bx, by, _ in osm_idx.query_pt(px, py, 9.0):
            _, _, _, d = pt_seg_proj(px, py, ax, ay, bx, by)
            if d < best_d:
                v = tang(np.array([bx - ax, by - ay]))
                if abs(float(u[0] * v[0] + u[1] * v[1])) > 0.72:
                    best_d = d
                    best_wi = wi
        if best_wi is not None:
            votes[best_wi] += 1
    if not votes:
        return None
    wi, cnt = votes.most_common(1)[0]
    if cnt < max(1, len(samples) // 2):
        return None
    return osm_ways[wi]


def load_water_and_buildings(site_dir, sel_edges):
    """Load water triangles (nile/pond), Nile boat lanes, and building footprints near sel."""
    # Nile boat lanes (for pier clearance)
    NJ = json.load(open(os.path.join(site_dir, 'nile.json')))
    lane_idx = SegIndex(40.0)
    for li, l in enumerate(NJ.get('loops', [])):
        arr = np.array(l[0], dtype=float).reshape(-1, 2) / 10.0
        for a, b in zip(arr, arr[1:]):
            lane_idx.add(li, a, b)

    # Water triangles
    water_grid = collections.defaultdict(list)
    water_tris = []
    for lf in LF:
        L = dict((r[0], r[1:]) for r in json.load(open(os.path.join(site_dir, lf + '.json'), encoding='utf-8')))
        for key in ('nile', 'pond'):
            if key in L and len(L[key]) > 1 and len(L[key][1]) >= 3:
                xy = np.array(L[key][0], dtype=float).reshape(-1, 2) / 10.0
                ix = np.array(L[key][1], dtype=np.int32).reshape(-1, 3)
                for a, b, c in ix:
                    t = (xy[a], xy[b], xy[c])
                    ti = len(water_tris)
                    water_tris.append(t)
                    x0 = min(t[0][0], t[1][0], t[2][0])
                    x1 = max(t[0][0], t[1][0], t[2][0])
                    y0 = min(t[0][1], t[1][1], t[2][1])
                    y1 = max(t[0][1], t[1][1], t[2][1])
                    for gx in range(int(x0 // 50), int(x1 // 50) + 1):
                        for gy_ in range(int(y0 // 50), int(y1 // 50) + 1):
                            water_grid[(gx, gy_)].append(ti)

    # Bridge bounding cells (filter buildings to those near sel decks)
    near_cells = set()
    for e in sel_edges:
        x0, y0 = e.p.min(axis=0) - 14.0
        x1, y1 = e.p.max(axis=0) + 14.0
        for gx in range(int(x0 // 50), int(x1 // 50) + 1):
            for gy_ in range(int(y0 // 50), int(y1 // 50) + 1):
                near_cells.add((gx, gy_))

    b_polys = []
    b_h = []
    b_grid = collections.defaultdict(list)

    def add_b(h, ring_flat):
        if len(ring_flat) < 6:
            return
        a = np.array(ring_flat, dtype=float).reshape(-1, 2) / 10.0
        x0, y0 = a.min(axis=0)
        x1, y1 = a.max(axis=0)
        keep = False
        for gx in range(int(x0 // 50), int(x1 // 50) + 1):
            for gy_ in range(int(y0 // 50), int(y1 // 50) + 1):
                if (gx, gy_) in near_cells:
                    keep = True
                    break
            if keep:
                break
        if not keep:
            return
        bi = len(b_polys)
        b_polys.append(a)
        b_h.append(h)
        for gx in range(int(x0 // 25), int(x1 // 25) + 1):
            for gy_ in range(int(y0 // 25), int(y1 // 25) + 1):
                b_grid[(gx, gy_)].append(bi)

    for fn in ('buildings', 'giza_buildings'):
        for b in json.load(open(os.path.join(site_dir, fn + '.json'), encoding='utf-8')):
            if b[4] and b[4][0]:
                add_b(b[0] / 10.0, b[4][0])
    for fp in sorted(glob.glob(os.path.join(site_dir, 'fill_b*.json'))):
        v = json.load(open(fp, encoding='utf-8'))['v']
        i = 0
        nv = len(v)
        while i < nv:
            h = v[i] / 10.0
            R = v[i + 4]
            i += 5
            for r in range(R):
                k = v[i]
                i += 1
                arr = np.array(v[i:i + 2 * k], dtype=np.int32).reshape(-1, 2).cumsum(axis=0)
                i += 2 * k
                if r == 0:
                    add_b(h, arr.ravel())

    def in_water(x, y):
        for ti in water_grid.get((int(x // 50), int(y // 50)), ()):
            if pt_in_tri(x, y, water_tris[ti]):
                return True
        return False

    def lane_dist(x, y, lim=5.5):
        best = lim + 1.0
        for _, ax, ay, bx, by, _ in lane_idx.query_pt(x, y, lim):
            _, _, _, d = pt_seg_proj(x, y, ax, ay, bx, by)
            if d < best:
                best = d
        return best

    def building_dist(x, y, min_h):
        """Return min distance from (x,y) to any building taller than min_h (0 if inside)."""
        best = 99.0
        seen = set()
        for gx in range(int((x - 4) // 25), int((x + 4) // 25) + 1):
            for gy_ in range(int((y - 4) // 25), int((y + 4) // 25) + 1):
                for bi in b_grid.get((gx, gy_), ()):
                    if bi in seen or b_h[bi] < min_h:
                        continue
                    seen.add(bi)
                    ring = b_polys[bi]
                    if pt_in_poly(x, y, ring):
                        return 0.0
                    m = len(ring)
                    for k in range(m):
                        p0 = ring[k]
                        p1 = ring[(k + 1) % m]
                        _, _, _, d = pt_seg_proj(x, y, p0[0], p0[1], p1[0], p1[1])
                        if d < best:
                            best = d
        return best

    return in_water, lane_dist, building_dist


def cum_rec(r, o, n):
    arr = np.array(r[o:], dtype=np.float64).reshape(-1, n)
    return arr.cumsum(axis=0) / 100.0


def keepers(cols, tols, s, mx=24.0):
    n = len(s)
    k = [0]
    i = 0
    while i < n - 1:
        j = min(n - 1, i + 1)
        b = j
        while j < n and s[j] - s[i] <= mx:
            span = s[j] - s[i]
            if span < 1e-6:
                j += 1
                continue
            t = (s[i:j + 1] - s[i]) / span
            ok = True
            for c, tl in zip(cols, tols):
                if float(np.max(np.abs(c[i:j + 1] - (c[i] + (c[j] - c[i]) * t)))) > tl:
                    ok = False
                    break
            if not ok:
                break
            b = j
            j += 1
        k.append(b)
        i = b
    return k


def delta_enc(rows):
    a = np.array(rows, dtype=np.int64)
    return np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), dtype=np.int64)).ravel().tolist()


def runs(a):
    o = []
    i = 0
    n = len(a)
    while i < n:
        j = i
        while j + 1 < n and a[j + 1] == a[i]:
            j += 1
        o.append((i, j, a[i]))
        i = j + 1
    return o


def simp3(p, z, mx=40.0):
    s = Ln(p)
    K = keepers([p[:, 0], p[:, 1], z], [0.05, 0.05, 0.03], s, mx=mx)
    out = []
    last = len(p) - 1
    for k in K:
        out.append(int(round(p[k, 0] * 10)) if k in (0, last) else r1(p[k, 0]))
        out.append(int(round(p[k, 1] * 10)) if k in (0, last) else r1(p[k, 1]))
        out.append(r1(z[k]))
    return out


def stack_override_order(e, o, x, y):
    """Return +1 if e over o, -1 if o over e, or 0 if no explicit override."""
    ne = (e.nm or '') + ' ' + (e.en or '')
    no = (o.nm or '') + ' ' + (o.en or '')
    for (ox, oy, rad), up_sub, lo_sub, _ in STACK_OVERRIDES:
        if math.hypot(x - ox, y - oy) <= rad:
            if up_sub in ne and lo_sub in no:
                return 1
            if up_sub in no and lo_sub in ne:
                return -1
    return 0


def tile_for_pt(x, y):
    """Match repo geographic split: Downtown=streets, Giza plateau/SW=giza_streets, else fill_streets."""
    if -2430 <= x <= 2435 and -1662 <= y <= 1663:
        return 'streets'
    if x < -1447 and y < -1663:
        return 'giza_streets'
    return 'fill_streets'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--site', default='site')
    ap.add_argument('--osm', default=None)
    ap.add_argument('--dry-run', action='store_true')
    args = ap.parse_args()
    t0 = time.time()
    site_dir = args.site

    print('Loading terrain and name index...')
    gy = load_ground(site_dir)
    nidx = NameIndex(site_dir)
    osm_ways = load_osm(args.osm)
    osm_idx = build_osm_index(osm_ways) if osm_ways else None
    print(f'  OSM ways loaded: {len(osm_ways)}')

    # ---- 1. Load existing streets & bridges
    rows = {f: json.load(open(os.path.join(site_dir, f + '.json'), encoding='utf-8')) for f in SF}
    BR = []
    GR = []
    FOOT = []
    for f in SF:
        for i, r in enumerate(rows[f]):
            c, wd, ow, br = r[:4]
            pts = np.array(r[4], dtype=np.float64).reshape(-1, 3 if br else 2) / 10.0
            if len(pts) < 2:
                continue
            e = Ed()
            e.f = f; e.i = i; e.c = c; e.w = wd / 10.0; e.ow = ow; e.br = br
            e.row = r; e.orig = True
            e.wk = r[5] if len(r) > 5 else 0
            e.hid = r[6] if len(r) > 6 else 0
            if br:
                e.p = pts[:, :2].copy()
                e.z = pts[:, 2].copy()
                e.nm, e.en = nidx.lookup(e.p)
                if c == 0:
                    e.st = 'F'
                    FOOT.append(e)
                else:
                    e.st = style_of(e)
                    BR.append(e)
            else:
                e.p = pts.copy()
                if c >= 1:
                    e.nm, e.en = nidx.lookup(e.p)
                    GR.append(e)

    # ---- 2. Identify preserved central Nile bridges (matching jn_data.py + Qasr el-Nil QBOX)
    J0 = collections.defaultdict(list)
    for e in BR:
        for w_ in (0, 1):
            J0[nk(e.p[-w_])].append(e)

    todo = []
    for e in BR:
        if (e.f == 'streets' and np.all((e.p[:, 0] > QBOX[0]) & (e.p[:, 0] < QBOX[2]) &
                                        (e.p[:, 1] > QBOX[1]) & (e.p[:, 1] < QBOX[3]))):
            e.main = 'Qasr el-Nil'
            todo.append(e)
            continue
        for a, b_ in MAIN_KEYS.items():
            if a in e.nm and not (b_ == 'Azhar' and e.p[0, 1] < -900) and np.max(np.abs(e.p[:, 0])) < 4000:
                e.main = b_
                todo.append(e)
                break
    while todo:
        e = todo.pop(0)
        for w_ in (0, 1):
            for o in J0[nk(e.p[-w_])]:
                if o.main is None and o.p[:, 0].min() > -4000 and not any(s in o.nm for s in STOP_KEYS):
                    if o.nm and 'ترعه' in o.nm:
                        continue
                    o.main = e.main
                    todo.append(o)

    pres = [e for e in BR if e.main is not None]
    sel = [e for e in BR if e.main is None]
    pres_set = set(id(e) for e in pres)
    print(f'Road bridges: total={len(BR)} preserved={len(pres)} rebuild_sel={len(sel)} foot={len(FOOT)}')

    # Keep an immutable snapshot of original centerlines/widths/heights for matching old layer records
    orig_br_all = list(BR)
    for e in orig_br_all:
        e.p0 = e.p.copy()
        e.z0 = e.z.copy()
        e.w0 = float(e.w)
        e.cum0 = Ln(e.p0)

    # ---- 3. OSM enrichment on sel (layer, lane count / symmetric width, name)
    osm_matched = 0
    if osm_idx is not None:
        for e in sel:
            ow = match_osm(e, osm_ways, osm_idx)
            if ow is None:
                continue
            osm_matched += 1
            e.osm_id = ow['id']
            try:
                ly = int(ow.get('layer', '0'))
            except ValueError:
                ly = 0
            e.lay = max(1, min(3, ly)) if ly > 0 else 1
            if not e.nm and (ow.get('name:ar') or ow.get('name')):
                e.nm = ow.get('name:ar') or ow.get('name')
                e.en = ow.get('name:en') or e.en
            # Preserve original carriageway widths so rebuilt decks never bloat into adjacent ramps or buildings
            if ow.get('oneway') in ('yes', '1', 'true'):
                e.ow = 1
            e.st = style_of(e)
    print(f'  OSM matched on sel: {osm_matched}/{len(sel)}')

    # ---- 4. Promote Ring Road embankment ground segments & short elevated expressway gaps
    br_nodes = set(nk(e.p[-w_]) for e in BR for w_ in (0, 1))
    sel_nodes = set(nk(e.p[-w_]) for e in sel for w_ in (0, 1))
    pres_nodes = set(nk(e.p[-w_]) for e in pres for w_ in (0, 1))
    gn = collections.defaultdict(list)
    for g in GR:
        for w_ in (0, 1):
            gn[nk(g.p[-w_])].append((g, w_))

    # Identify ground segments belonging to Ring Road mainline (c >= 2, named الدائري, NOT inside preserved zone)
    promoted_ids = set()
    for g in GR:
        L = float(np.hypot(*np.diff(g.p, axis=0).T).sum())
        if L < 3.0:
            continue
        is_ring_main = ('الدائري' in g.nm) and (g.c >= 3 or (g.c == 2 and g.w >= 12.0)) and not g.nm.startswith('حارة')
        # Also match short <140m br=0 gaps sandwiched between two sel bridge nodes on expressways
        n0, n1 = nk(g.p[0]), nk(g.p[-1])
        is_gap = (g.c >= 3 and L < 140.0 and n0 in sel_nodes and n1 in sel_nodes
                  and n0 not in pres_nodes and n1 not in pres_nodes)
        if not (is_ring_main or is_gap):
            continue
        # Don't promote ground segments whose OSM match explicitly says local street or tunnel
        if osm_idx is not None:
            ow = match_osm(g, osm_ways, osm_idx)
            if ow is not None and ow.get('tunnel', 'no') != 'no':
                continue
            if ow is not None:
                lanes_s = str(ow.get('lanes', '')).split(';')[0].strip()
                if lanes_s.isdigit() and int(lanes_s) >= 3 and 'الدائري' in g.nm:
                    g.w = max(g.w, min(16.0, int(lanes_s) * 3.3))
                if ow.get('highway') in ('motorway', 'trunk') and g.c < 3:
                    g.c = 3
        promoted_ids.add((g.f, g.i))
        e = Ed()
        e.f = g.f; e.i = g.i; e.c = g.c; e.w = g.w; e.ow = g.ow; e.br = 1
        e.p = g.p.copy()
        e.z = np.array([gy(q[0], q[1]) + 6.5 for q in e.p], dtype=float)
        e.nm = g.nm; e.en = g.en
        e.st = 'R' if ('الدائري' in g.nm or g.c == 3) else style_of(e)
        e.lay = 1
        e.orig = True
        e.emb = True
        sel.append(e)

    # Also promote Ring Road embankment nodes connected to short <120m c==3 bridges/ramps?
    # Keep active ground roads list excluding promoted Ring Road embankments
    active_GR = [g for g in GR if (g.f, g.i) not in promoted_ids]
    print(f'  Promoted Ring Road / gap embankments: {len(promoted_ids)} '
          f'({sum(np.hypot(*np.diff(e.p,axis=0).T).sum() for e in sel if e.emb)/1000:.2f} km)')

    # Build lookup of promoted nodes so crossing streets underneath don't ground-anchor Ring Road
    emb_nodes = set(nk(e.p[-w_]) for e in sel if e.emb for w_ in (0, 1))
    emb_dirs = collections.defaultdict(list)
    for e in sel:
        if e.emb or 'الدائري' in e.nm:
            emb_dirs[nk(e.p[0])].append(tang(e.p[1] - e.p[0]))
            emb_dirs[nk(e.p[-1])].append(tang(e.p[-2] - e.p[-1]))

    # Recompute ground-node map for active_GR
    agn = collections.defaultdict(list)
    for g in active_GR:
        for w_ in (0, 1):
            agn[nk(g.p[-w_])].append((g, w_))

    # ---- 5. Fix small snap gaps (<3.5m) for canal culverts & floating ends + remove doubled-back vertices
    # First straighten doubled-back vertices on sel
    straightened = 0
    for e in sel:
        k = 1
        while k < len(e.p) - 1:
            a = e.p[k] - e.p[k - 1]
            b = e.p[k + 1] - e.p[k]
            la, lb = math.hypot(*a), math.hypot(*b)
            if la > 1e-6 and lb > 1e-6 and (a[0] * b[0] + a[1] * b[1]) < -0.3 * la * lb:
                e.p = np.delete(e.p, k, axis=0)
                e.z = np.delete(e.z, k, axis=0)
                straightened += 1
                k = max(1, k - 1)
            else:
                k += 1

    # Snap dangling sel endpoints within 3.5m to nearest active ground street endpoint (fixes 6-10m culverts!)
    gr_end_pts = np.array([g.p[-w_] for g in active_GR for w_ in (0, 1)])
    gr_end_tree = cKDTree(gr_end_pts)
    J_sel = collections.defaultdict(list)
    for e in sel:
        for w_ in (0, 1):
            J_sel[nk(e.p[-w_])].append((e, w_))

    def is_map_edge(pt):
        return pt[0] < MAP_X0 + 80 or pt[0] > MAP_X1 - 80 or pt[1] < MAP_Y0 + 80 or pt[1] > MAP_Y1 - 80

    snapped_culv = 0
    for e in sel:
        for w_ in (0, 1):
            pt = e.p[-w_]
            k = nk(pt)
            if len(J_sel[k]) + len(J0[k] if k in pres_nodes else []) == 1 and k not in agn and not is_map_edge(pt):
                d, idx = gr_end_tree.query(pt)
                if d <= 3.5:
                    target = gr_end_pts[idx]
                    old_k = nk(pt)
                    e.p[-w_] = target.copy()
                    e.z[-w_] = gy(target[0], target[1]) + 0.06
                    J_sel[nk(target)].append((e, w_))
                    snapped_culv += 1

    # Check remaining floating degree-1 ends inside the map:
    # (a) bridge gap <= 25m to another bridge endpoint on same corridor -> add short connector bridge
    # (b) tiny orphan culvert (<20m) floating at both ends -> drop to ground level (anchor both ends)
    # (c) remaining floating end -> anchor gently to gy + 0.06 if L >= 40m so it ramps down instead of floating in mid-air
    # Note: streets[9088] and streets[9771] are preserved central 6 October stubs; handle connector cleanly!
    sel_node_counts = collections.Counter()
    for e in sel:
        sel_node_counts[nk(e.p[0])] += 1
        sel_node_counts[nk(e.p[-1])] += 1
    for e in pres:
        sel_node_counts[nk(e.p[0])] += 1
        sel_node_counts[nk(e.p[-1])] += 1

    sel_end_pts = []
    sel_end_meta = []
    for e in sel:
        for w_ in (0, 1):
            sel_end_pts.append(e.p[-w_])
            sel_end_meta.append((e, w_))
    sel_end_tree = cKDTree(np.array(sel_end_pts))

    added_conn = 0
    extra_anchors = set()
    used_conn = set()
    for e in list(sel):
        for w_ in (0, 1):
            pt = e.p[-w_]
            k = nk(pt)
            if sel_node_counts[k] != 1 or k in agn or is_map_edge(pt):
                continue
            # Look for another degree-1 bridge end within 25m
            ds, idxs = sel_end_tree.query(pt, k=min(8, len(sel_end_pts)))
            connected = False
            for d, idx in zip(np.atleast_1d(ds), np.atleast_1d(idxs)):
                o, ow_ = sel_end_meta[int(idx)]
                if o is e or d < 0.6 or d > 25.0:
                    continue
                ok = nk(o.p[-ow_])
                if ok == k or (k, ok) in used_conn or (ok, k) in used_conn:
                    continue
                if sel_node_counts[ok] == 1 and ok not in agn:
                    # Only bridge if tangents roughly oppose/continue (not parallel opposite lanes)
                    te = tang(e.p[-1] - e.p[-2]) if w_ else tang(e.p[0] - e.p[1])
                    to_ = tang(o.p[-ow_] - (o.p[-2] if ow_ else o.p[1]))
                    dv = tang(o.p[-ow_] - pt)
                    if float(te @ dv) > 0.35 and float(to_ @ (-dv)) > 0.35:
                        conn = Ed()
                        conn.f = e.f; conn.i = -1; conn.c = max(e.c, o.c)
                        conn.w = (e.w + o.w) * 0.5; conn.ow = e.ow; conn.br = 1
                        conn.p = np.array([pt.copy(), o.p[-ow_].copy()])
                        conn.z = np.array([e.z[-w_], o.z[-ow_]])
                        conn.nm = e.nm or o.nm; conn.en = e.en or o.en
                        conn.st = e.st; conn.lay = max(e.lay, o.lay)
                        conn.orig = False; conn.is_new = True
                        sel.append(conn)
                        sel_node_counts[k] += 1
                        sel_node_counts[ok] += 1
                        used_conn.add((k, ok))
                        added_conn += 1
                        connected = True
                        break
            if not connected:
                extra_anchors.add(k)

    # Also bridge the preserved 6 October northern stub streets[9088] <-> streets[9771] (7.4m gap)
    p9088 = next((e for e in pres if e.f == 'streets' and e.i == 9088), None)
    p9771 = next((e for e in pres if e.f == 'streets' and e.i == 9771), None)
    if p9088 is not None and p9771 is not None:
        d9 = math.hypot(*(p9088.p[-1] - p9771.p[-1]))
        if 0.6 < d9 < 15.0:
            conn = Ed()
            conn.f = 'streets'; conn.i = -1; conn.c = 3; conn.w = 7.2; conn.ow = 1; conn.br = 1
            conn.p = np.array([p9088.p[-1].copy(), p9771.p[-1].copy()])
            conn.z = np.array([p9088.z[-1], p9771.z[-1]])
            conn.nm = 'شارع مهمشه'; conn.en = '6th October Bridge'; conn.st = 'A'; conn.lay = 1
            conn.orig = False; conn.is_new = True
            sel.append(conn)
            added_conn += 1

    # Also check floating ends on preserved stubs (3748, 9771) -> anchor to ground only via small connector if in-map
    # Note: 3748 is a short 21m stub at (-2369, 1505) only 2.6m high -> leave preserved unless needed.
    print(f'  Straightened={straightened}, snapped_culverts={snapped_culv}, added_connectors={added_conn}, extra_anchors={len(extra_anchors)}')

    # ---- 6. Densify sel & build node graph + spatial indices
    for ki, e in enumerate(sel):
        e.k = ki
        e.d = densify(e.p, 4.0)
        e.zo = np.interp(Ln(e.d), Ln(e.p), e.z)

    ids = {}
    xy = []
    def node_id(key, pt):
        if key not in ids:
            ids[key] = len(xy)
            xy.append(np.array(pt, dtype=float))
        return ids[key]

    J = collections.defaultdict(list)
    for e in sel:
        n = len(e.d)
        e.K = [node_id(nk(e.d[0]), e.d[0])] + [node_id((e.k, j), e.d[j]) for j in range(1, n - 1)] + [node_id(nk(e.d[-1]), e.d[-1])]
        J[nk(e.d[0])].append((e, 0))
        J[nk(e.d[-1])].append((e, 1))

    # Build active ground segment index (store road half-width for accurate pier clearance)
    gr_idx = SegIndex(30.0)
    for gi, g in enumerate(active_GR):
        ghw = max(2.2, g.w * 0.5)
        for s_ in range(len(g.p) - 1):
            gr_idx.add(gi, g.p[s_], g.p[s_ + 1], ghw)

    # Build preserved bridge index (for boundary fixing & crossing clearance against central bridges)
    pres_idx = SegIndex(30.0)
    pres_node_z = {}
    for pi, p_ in enumerate(pres):
        pres_node_z[nk(p_.p[0])] = float(p_.z[0])
        pres_node_z[nk(p_.p[-1])] = float(p_.z[-1])
        c_ = Ln(p_.p)
        for s_ in range(len(p_.p) - 1):
            pres_idx.add(pi, p_.p[s_], p_.p[s_ + 1], (float(p_.z[s_]), float(p_.z[s_ + 1]), p_.w))

    # ---- 7. Determine ground anchors, preserved boundaries, targets
    n_nodes = len(xy)
    g_arr = np.array([gy(q[0], q[1]) for q in xy], dtype=float)
    tgt = g_arr + 6.75
    wt = np.full(n_nodes, 0.025)
    fix = {}
    anchors = set()

    for e in sel:
        is_wide = e.w >= 8.5 or e.st == 'R'
        lay_h = 6.75 if e.lay <= 1 else 12.8 if e.lay == 2 else 18.8
        for i, nid in enumerate(e.K):
            if e.emb:
                tgt[nid] = g_arr[nid] + 6.5
                wt[nid] = max(wt[nid], 0.14)
            else:
                tgt[nid] = max(tgt[nid], g_arr[nid] + lay_h) if e.lay > 1 else g_arr[nid] + max(6.5, min(7.2, e.zo[i] - g_arr[nid]))
                wt[nid] = max(wt[nid], 0.09 if is_wide else 0.03)

    # Identify ground anchors (endpoint nodes touching active_GR, excluding interior Ring Road embankment nodes)
    for k, lst in J.items():
        if k not in ids:
            continue
        nid = ids[k]
        if k in pres_node_z:
            fix[nid] = pres_node_z[k]
            continue
        # Promoted embankment endpoints stay elevated unless ONLY touching collinear ground continuation
        all_emb = all(e.emb for e, _ in lst)
        if k in agn:
            if all_emb or any(e.emb for e, _ in lst):
                # Only anchor if ground street continues nearly collinearly (not a crossing street underneath)
                ok_anch = False
                for g, gw in agn[k]:
                    gt_ = tang(g.p[1] - g.p[0]) if not gw else tang(g.p[-2] - g.p[-1])
                    if any(abs(float(gt_ @ ed)) > 0.85 for ed in emb_dirs.get(k, ())) and g.c >= 3:
                        ok_anch = True
                        break
                if ok_anch and not all(e.c >= 3 and e.emb for e, _ in lst):
                    fix[nid] = g_arr[nid] + 0.06
                    anchors.add(k)
            else:
                # Non-embankment bridge node touching ground street: fix to ground unless it's a crossing underpass
                fix[nid] = g_arr[nid] + 0.06
                anchors.add(k)
        elif k in extra_anchors and not any(e.emb for e, _ in lst):
            fix[nid] = g_arr[nid] + 0.06
            anchors.add(k)

    # Map-edge degree-1 ends keep their existing height (clamped above ground + 0.06)
    for e in sel:
        for w_ in (0, 1):
            k = nk(e.d[-w_])
            nid = ids[k]
            if nid in fix:
                continue
            if sel_node_counts[k] == 1 and is_map_edge(e.d[-w_]):
                fix[nid] = max(g_arr[nid] + 0.06, float(e.zo[-w_]))
                anchors.add(k)

    # Also anchor tiny 6-10m culverts that have ground on both ends (already in fix via agn!)
    # Remove self-contradiction on promoted Ring Road segments: keep them at >= gy + 5.6
    # ---- 8. Collect LP constraints: over (deck-deck), eq (merge/split), low (over street)
    sel_seg_idx = SegIndex(30.0)
    for e in sel:
        for s_ in range(len(e.d) - 1):
            sel_seg_idx.add(e.k, e.d[s_], e.d[s_ + 1], s_)

    # Precompute cumulative length & tangents for sel edges
    sel_cum = [Ln(e.d) for e in sel]
    sel_tan = []
    for e in sel:
        m = len(e.d)
        tt = np.zeros((m, 2), dtype=float)
        for i in range(m):
            a = e.d[max(0, i - 1)]
            b = e.d[min(m - 1, i + 1)]
            tt[i] = tang(b - a)
        sel_tan.append(tt)

    over = []   # (upper_nid, lower_nid) => z_upper - z_lower >= NEED_DECK
    eq = []     # (a, b, d, f) => z_a == (1-f)*z_b + f*z_d
    low = []    # (nid, z_min) => z_nid >= z_min
    over_pres = []  # (sel_nid, min_z or max_z, is_upper)
    over_seen = set()
    eq_seen = set()

    # Deck-vs-deck intersections & overlaps among sel
    for e in sel:
        L_e = sel_cum[e.k]
        for s1 in range(len(e.d) - 1):
            ax, ay = e.d[s1]
            bx, by = e.d[s1 + 1]
            x0, x1 = min(ax, bx) - 1.0, max(ax, bx) + 1.0
            y0, y1 = min(ay, by) - 1.0, max(ay, by) + 1.0
            candidates = {}
            for ok, cx, cy, dx, dy, s2 in sel_seg_idx.query_box(x0, y0, x1, y1):
                if ok <= e.k:
                    continue
                o = sel[ok]
                # Skip shared-endpoint junction segments
                if s1 == 0 and nk(e.d[0]) in (nk(o.d[0]), nk(o.d[-1])):
                    continue
                if s1 == len(e.d) - 2 and nk(e.d[-1]) in (nk(o.d[0]), nk(o.d[-1])):
                    continue
                hit = seg_intersect(ax, ay, bx, by, cx, cy, dx, dy, margin=0.01)
                if hit is None:
                    continue
                t, u, ix, iy, cosa = hit
                if cosa > 0.92 and e.lay == o.lay:
                    continue
                # Closest nodes on e and o
                ne = e.K[s1 if t < 0.5 else s1 + 1]
                no = o.K[s2 if u < 0.5 else s2 + 1]
                if ne == no or (ne, no) in over_seen or (no, ne) in over_seen:
                    continue
                # Decide upper vs lower
                ov = stack_override_order(e, o, ix, iy)
                if ov != 0:
                    up_e = (ov > 0)
                elif e.lay != o.lay:
                    up_e = (e.lay > o.lay)
                elif abs((e.zo[s1] + e.zo[s1 + 1]) * 0.5 - (o.zo[s2] + o.zo[s2 + 1]) * 0.5) > 0.45:
                    up_e = ((e.zo[s1] + e.zo[s1 + 1]) > (o.zo[s2] + o.zo[s2 + 1]))
                elif e.emb != o.emb:
                    up_e = e.emb
                else:
                    up_e = (e.w, L_e[-1], -e.k) > (o.w, sel_cum[ok][-1], -o.k)

                # If same-level merge (nearly parallel & same layer & near endpoint), emit eq instead of over
                near_end_e = min(L_e[s1], L_e[-1] - L_e[s1 + 1]) < 16.0
                near_end_o = min(sel_cum[ok][s2], sel_cum[ok][-1] - sel_cum[ok][s2 + 1]) < 16.0
                if ov == 0 and e.lay == o.lay and cosa > 0.55 and (near_end_e or near_end_o) and not (ne in fix and no in fix):
                    f = float(np.clip(u, 0.0, 1.0))
                    key = (ne, o.K[s2], o.K[s2 + 1])
                    if key not in eq_seen:
                        eq_seen.add(key)
                        eq.append((ne, o.K[s2], o.K[s2 + 1], f))
                    continue

                if ne in fix and no in fix:
                    continue
                if up_e:
                    over_seen.add((ne, no))
                    over.append((ne, no))
                else:
                    over_seen.add((no, ne))
                    over.append((no, ne))

    # Also check sel crossing preserved central bridges
    for e in sel:
        for s1 in range(len(e.d) - 1):
            ax, ay = e.d[s1]
            bx, by = e.d[s1 + 1]
            for pi, cx, cy, dx, dy, (zp0, zp1, pw) in pres_idx.query_box(
                min(ax, bx) - 1.0, min(ay, by) - 1.0, max(ax, bx) + 1.0, max(ay, by) + 1.0
            ):
                hit = seg_intersect(ax, ay, bx, by, cx, cy, dx, dy, margin=0.01)
                if hit is None:
                    continue
                t, u, ix, iy, cosa = hit
                if cosa > 0.90:
                    continue
                zp = zp0 + u * (zp1 - zp0)
                ze = e.zo[s1] + t * (e.zo[s1 + 1] - e.zo[s1])
                ne = e.K[s1 if t < 0.5 else s1 + 1]
                if ne in fix:
                    continue
                if ze >= zp:
                    over_pres.append((ne, zp + NEED_DECK, True))
                else:
                    over_pres.append((ne, zp - NEED_DECK, False))

    # Bridge-over-ground-street clearances & mark over_st on embankments
    for e in sel:
        e.over_st = np.zeros(len(e.d), dtype=bool)
        L_e = sel_cum[e.k]
        # Skip low-clearance push on short local (c==1, <45m) ground-level slope culverts
        is_culvert = (e.c == 1 and L_e[-1] < 45.0 and not e.emb)
        foot_s = [0.0 if w_ == 0 else L_e[-1] for w_ in (0, 1) if nk(e.d[-w_]) in anchors]
        for s1 in range(len(e.d) - 1):
            ax, ay = e.d[s1]
            bx, by = e.d[s1 + 1]
            x0, x1 = min(ax, bx) - 1.5, max(ax, bx) + 1.5
            y0, y1 = min(ay, by) - 1.5, max(ay, by) + 1.5
            for gi, cx, cy, dx, dy, _ in gr_idx.query_box(x0, y0, x1, y1):
                hit = seg_intersect(ax, ay, bx, by, cx, cy, dx, dy, margin=0.0)
                if hit is None:
                    continue
                t, u, ix, iy, cosa = hit
                # Ignore ground street meeting our own ground anchor endpoint
                if min(math.hypot(e.d[0, 0] - ix, e.d[0, 1] - iy),
                       math.hypot(e.d[-1, 0] - ix, e.d[-1, 1] - iy)) < 3.0:
                    continue
                i_hit = s1 if t < 0.5 else s1 + 1
                e.over_st[s1] = True
                e.over_st[s1 + 1] = True
                if is_culvert:
                    continue
                nid = e.K[i_hit]
                if nid in fix:
                    continue
                cap_by_ramp = min([NEED_STREET] + [0.064 * abs(L_e[i_hit] - fs) for fs in foot_s]) if foot_s else NEED_STREET
                if cap_by_ramp > 0.6:
                    low.append((nid, g_arr[nid] + cap_by_ramp))

    # Equalize heights where a smaller ramp shares a tangent merge with a wider deck at the same layer (no exact endpoint hit)
    # Also ensure non-endpoint same-layer overlaps get snapped cleanly into eq
    for e in sel:
        L_e = sel_cum[e.k]
        for w_ in (0, 1):
            end_k = nk(e.d[-w_])
            if end_k in fix or len(J[end_k]) < 2:
                continue
            # All edges sharing this node are already tied via shared node id!
            pass

    # ---- 9. Solve global HiGHS linear programme
    print(f'Solving LP: nodes={n_nodes}, over={len(over)}, over_pres={len(over_pres)}, eq={len(eq)}, low={len(low)}...')
    seg = [(e, i) for e in sel for i in range(len(e.K) - 1)]
    cur = []
    for e in sel:
        for i in range(1, len(e.K) - 1):
            cur.append((e.K[i - 1], e.K[i], e.K[i + 1]))
    # Smooth junctions across collinear decks
    xy_arr = np.array(xy, dtype=float)
    for k, lst in J.items():
        if k not in ids or ids[k] in fix:
            continue
        nid = ids[k]
        for a_i in range(len(lst)):
            for b_i in range(a_i + 1, len(lst)):
                (e1, w1), (e2, w2) = lst[a_i], lst[b_i]
                if len(e1.d) < 2 or len(e2.d) < 2:
                    continue
                p1 = e1.d[-2] if w1 else e1.d[1]
                p2 = e2.d[-2] if w2 else e2.d[1]
                c_ = xy_arr[nid]
                v1, v2 = p1 - c_, p2 - c_
                l1, l2 = math.hypot(*v1), math.hypot(*v2)
                if l1 > 0.2 and l2 > 0.2 and (v1 @ v2) < -0.8 * l1 * l2:
                    k1 = e1.K[-2] if w1 else e1.K[1]
                    k2 = e2.K[-2] if w2 else e2.K[1]
                    cur.append((k1, nid, k2))

    nS = len(seg)
    nC = len(cur)
    nO = len(over)
    nOP = len(over_pres)
    nW = len(low)
    nQ = len(eq)

    iT = n_nodes
    iS = iT + n_nodes
    iX = iS + nS
    iC = iX + nS
    iO = iC + nC
    iOP = iO + nO
    iW = iOP + nOP
    iQ = iW + nW
    N_var = iQ + nQ

    cost = np.zeros(N_var, dtype=float)
    cost[iT:iS] = wt
    cost[iS:iX] = 20.0
    cost[iX:iC] = 1600.0
    cost[iC:iO] = 28.0
    cost[iO:iOP] = 450.0
    cost[iOP:iW] = 450.0
    cost[iW:iQ] = 180.0
    cost[iQ:] = 420.0

    R_idx, C_idx, V_val, B_rhs = [], [], [], []
    row_i = 0

    def le(items, b):
        nonlocal row_i
        for col_i, val in items:
            R_idx.append(row_i)
            C_idx.append(col_i)
            V_val.append(val)
        B_rhs.append(b)
        row_i += 1

    # |z - tgt| <= t
    for k in range(n_nodes):
        le([(k, 1.0), (iT + k, -1.0)], tgt[k])
        le([(k, -1.0), (iT + k, -1.0)], -tgt[k])
    # Grade limits: <= 5.5% wide mainlines, <= 6.5% standard; soft slack to 8.0%, heavy penalty beyond 8.0%
    for m, (e, i) in enumerate(seg):
        l = max(0.3, float(math.hypot(*(e.d[i + 1] - e.d[i]))))
        a, b = e.K[i], e.K[i + 1]
        mx = 0.055 if (e.w >= 8.5 or e.st == 'R') else 0.065
        le([(a, 1.0), (b, -1.0), (iS + m, -l), (iX + m, -l)], mx * l)
        le([(a, -1.0), (b, 1.0), (iS + m, -l), (iX + m, -l)], mx * l)
    # Curvature
    for m, (a, b, d) in enumerate(cur):
        l1 = max(0.5, float(math.hypot(*(xy_arr[b] - xy_arr[a]))))
        l2 = max(0.5, float(math.hypot(*(xy_arr[d] - xy_arr[b]))))
        it = [(a, 1.0 / l1), (b, -1.0 / l1 - 1.0 / l2), (d, 1.0 / l2)]
        le(it + [(iC + m, -1.0)], 0.0)
        le([(k, -v) for k, v in it] + [(iC + m, -1.0)], 0.0)
    # Deck-over-deck separation: z_up - z_lo + slack >= NEED_DECK
    for m, (up, lo_) in enumerate(over):
        le([(lo_, 1.0), (up, -1.0), (iO + m, -1.0)], -NEED_DECK)
    # Preserved central bridge separation
    for m, (nid, zlim, is_up) in enumerate(over_pres):
        if is_up:
            le([(nid, -1.0), (iOP + m, -1.0)], -zlim)
        else:
            le([(nid, 1.0), (iOP + m, -1.0)], zlim)
    # Street clearance: z_nid + slack >= z_min
    for m, (nid, zmin) in enumerate(low):
        le([(nid, -1.0), (iW + m, -1.0)], -zmin)
    # Equal height at merges
    for m, (a, b, d, f) in enumerate(eq):
        le([(a, 1.0), (b, -(1.0 - f)), (d, -f), (iQ + m, -1.0)], 0.0)
        le([(a, -1.0), (b, (1.0 - f)), (d, f), (iQ + m, -1.0)], 0.0)

    bounds = (
        [(fix[k], fix[k]) if k in fix else (g_arr[k], None) for k in range(n_nodes)]
        + [(0.0, None)] * n_nodes       # iT
        + [(0.0, 0.020)] * nS           # iS (up to +2.0% extra -> 7.5-8.5% max)
        + [(0.0, None)] * nS            # iX (hard excess >8.5%)
        + [(0.0, None)] * nC            # iC
        + [(0.0, None)] * nO            # iO
        + [(0.0, None)] * nOP           # iOP
        + [(0.0, None)] * nW            # iW
        + [(0.0, None)] * nQ            # iQ
    )
    A_ub = coo_matrix((V_val, (R_idx, C_idx)), shape=(row_i, N_var)).tocsr()
    res = linprog(cost, A_ub=A_ub, b_ub=np.array(B_rhs, dtype=float), bounds=bounds, method='highs')
    if res.status != 0:
        raise RuntimeError(f'HiGHS LP failed: status={res.status} msg={res.message}')

    z_sol = res.x[:n_nodes]
    short_o = int((res.x[iO:iOP] > 0.15).sum())
    short_op = int((res.x[iOP:iW] > 0.15).sum())
    short_w = int((res.x[iW:iQ] > 0.45).sum())
    steep_x = int((res.x[iX:iC] > 0.005).sum())
    uneq_q = int((res.x[iQ:] > 0.05).sum())
    print(f'  LP solved in {time.time() - t0:.1f}s | short_deck={short_o} short_pres={short_op} '
          f'short_street={short_w} steep_excess={steep_x} unequal={uneq_q}')

    # Assign solved elevations + gentle 1-pass smoothing ONLY where grade stays <= 8.5% (preserving LP grade caps!)
    for e in sel:
        dz = z_sol[e.K].copy()
        if len(dz) >= 3:
            fixed_mask = np.array([nid in fix for nid in e.K], dtype=bool)
            for _ in range(2):
                nxt = dz.copy()
                for ii in range(1, len(dz) - 1):
                    if fixed_mask[ii]: continue
                    cand = 0.25 * dz[ii - 1] + 0.5 * dz[ii] + 0.25 * dz[ii + 1]
                    if cand < g_arr[e.K[ii]]: continue
                    l0 = max(0.3, float(math.hypot(*(e.d[ii] - e.d[ii - 1]))))
                    l1 = max(0.3, float(math.hypot(*(e.d[ii + 1] - e.d[ii]))))
                    old_g = max(abs(dz[ii] - dz[ii - 1]) / l0, abs(dz[ii + 1] - dz[ii]) / l1)
                    new_g = max(abs(cand - dz[ii - 1]) / l0, abs(dz[ii + 1] - cand) / l1)
                    if new_g <= max(0.084, old_g):
                        nxt[ii] = cand
                dz = nxt
        e.dz = dz
        e.g = g_arr[e.K].copy()

    # Keep track of any remaining short_deck nodes for diagnostic output
    if short_o:
        for m, (up, lo_) in enumerate(over):
            if res.x[iO + m] > 0.15:
                print(f'    short_deck {res.x[iO+m]:.2f}m at up=({xy_arr[up,0]:.0f},{xy_arr[up,1]:.0f}) z={z_sol[up]:.1f} lo=({xy_arr[lo_,0]:.0f},{xy_arr[lo_,1]:.0f}) z={z_sol[lo_]:.1f}')
    if short_op:
        for m, (nid, zlim, is_up) in enumerate(over_pres):
            if res.x[iOP + m] > 0.15:
                print(f'    short_pres {res.x[iOP+m]:.2f}m at ({xy_arr[nid,0]:.0f},{xy_arr[nid,1]:.0f}) z={z_sol[nid]:.1f} lim={zlim:.1f}')

    if args.dry_run:
        # Print Ring Road summary
        rr = [e for e in sel if 'الدائري' in e.nm]
        above = np.concatenate([e.dz - e.g for e in rr])
        print(f'DRY-RUN Ring Road: edges={len(rr)}, avg_above_g={above.mean():.2f}m, min={above.min():.2f}m, max={above.max():.2f}m')
        max_sl = 0.0
        for e in sel:
            dl = np.maximum(0.5, np.hypot(*np.diff(e.d, axis=0).T))
            sl = np.abs(np.diff(e.dz)) / dl
            if sl.max() > max_sl:
                max_sl = float(sl.max())
        print(f'DRY-RUN max grade across sel: {max_sl*100:.2f}%')
        return

    # ---- 10. Separate preserved vs rebuilt records in layers/giza_layers/fill_layers
    LY = {f: json.load(open(os.path.join(site_dir, f + '.json'), encoding='utf-8')) for f in LF}
    D_old = {f: next(r[1] for r in LY[f] if r[0] == 'bridges') for f in LF}

    # Build spatial index of ORIGINAL (pre-mutation) road bridge centerlines (pres vs sel)
    orig_br_idx = SegIndex(30.0)
    pres_pts = np.vstack([e.p0 for e in pres]) if pres else np.zeros((0, 2))
    pres_x0, pres_y0 = float(pres_pts[:, 0].min()) - 35.0, float(pres_pts[:, 1].min()) - 35.0
    pres_x1, pres_y1 = float(pres_pts[:, 0].max()) + 35.0, float(pres_pts[:, 1].max()) + 35.0
    for bi, b in enumerate(orig_br_all):
        for s_ in range(len(b.p0) - 1):
            orig_br_idx.add(bi, b.p0[s_], b.p0[s_ + 1], (s_, b.cum0[s_], b.cum0[s_ + 1], float(b.z0[s_]), float(b.z0[s_ + 1])))

    def owner_of(P_xy, z_arr, off_fn, tolz=2.0):
        mid = P_xy[len(P_xy) // 2]
        cand = {}
        for bi, ax, ay, bx, by, _ in orig_br_idx.query_pt(mid[0], mid[1], 24.0):
            cand[bi] = orig_br_all[bi]
        best = (9e9, None)
        for bi, b in cand.items():
            off = off_fn(b)
            tot_err = 0.0
            for idx_p in range(0, len(P_xy), max(1, len(P_xy) // 6)):
                px, py = P_xy[idx_p]
                pz = z_arr[idx_p]
                bd = 99.0
                bz = pz
                for s_ in range(len(b.p0) - 1):
                    t, _, _, d = pt_seg_proj(px, py, b.p0[s_, 0], b.p0[s_, 1], b.p0[s_ + 1, 0], b.p0[s_ + 1, 1])
                    if d < bd:
                        bd = d
                        bz = b.z0[s_] + t * (b.z0[s_ + 1] - b.z0[s_])
                tot_err += abs(bd - off) + 0.5 * abs(bz - pz)
            cnt = len(range(0, len(P_xy), max(1, len(P_xy) // 6)))
            err = tot_err / max(1, cnt)
            if err < best[0]:
                best = (err, b)
        return best[1] if best[0] < tolz else None

    def is_preserved_rec(P_xy, z_arr, off_fn, tolz=2.0):
        b = owner_of(P_xy, z_arr, off_fn, tolz)
        if b is not None:
            return id(b) in pres_set
        mid = P_xy[len(P_xy) // 2]
        mx, my = float(mid[0]), float(mid[1])
        if QBOX[0] <= mx <= QBOX[2] and QBOX[1] <= my <= QBOX[3]:
            return True
        if not (pres_x0 <= mx <= pres_x1 and pres_y0 <= my <= pres_y1):
            return False
        best_pres, best_sel = 9e9, 9e9
        for bi, ax, ay, bx, by, _ in orig_br_idx.query_pt(mx, my, 40.0):
            _, _, _, d = pt_seg_proj(mx, my, ax, ay, bx, by)
            if id(orig_br_all[bi]) in pres_set:
                if d < best_pres: best_pres = d
            else:
                if d < best_sel: best_sel = d
        return best_pres < best_sel

    rest = {f: {k: [] for k in 'srmplxgy'} for f in LF}
    old_gantries = []
    for f in LF:
        for r in D_old[f]['s']:
            if r[0] == 5:
                rest[f]['s'].append(r)
                continue
            p = cum_rec(r, 5, 7)
            if is_preserved_rec(p[:, :2], p[:, 2], lambda e: 0.0 + 3.0 * (abs(e.w0 - r[1] / 100.0) > 0.3)):
                rest[f]['s'].append(r)
        for r in D_old[f]['r']:
            if r[0] % 10 == 5:
                rest[f]['r'].append(r)
                continue
            p = cum_rec(r, 1, 5)
            med_pv = float(np.median(p[:, 4]))
            if is_preserved_rec(p[:, :2], p[:, 2], lambda e: e.w0 * 0.5 + med_pv):
                rest[f]['r'].append(r)
        for r in D_old[f]['m']:
            p = cum_rec(r, 2, 4)
            med_g = float(np.median(p[:, 3])) * 0.5
            if is_preserved_rec(p[:, :2], p[:, 2], lambda e: e.w0 * 0.5 + med_g):
                rest[f]['m'].append(r)
        for r in D_old[f]['p']:
            if r[0] in (3, 4):
                rest[f]['p'].append(r)
                continue
            q = np.array([[r[1] / 100.0, r[2] / 100.0]])
            if is_preserved_rec(q, np.array([r[4] / 100.0 + 1.1]), lambda e: 0.0, 9.0):
                rest[f]['p'].append(r)
        for r in D_old[f]['l']:
            q = np.array([[r[1] / 100.0, r[2] / 100.0]])
            off_l = 0.8 if r[0] != 0 else 2.4
            if is_preserved_rec(q, np.array([r[3] / 100.0]), lambda e: e.w0 * 0.5 + off_l, 4.5):
                rest[f]['l'].append(r)
        for r in D_old[f]['x']:
            q = np.array([[(r[0] + r[2]) / 200.0, (r[1] + r[3]) / 200.0]])
            if is_preserved_rec(q, np.array([r[4] / 100.0]), lambda e: 0.0, 3.5):
                rest[f]['x'].append(r)
        for r in D_old[f]['g']:
            q = np.array([[r[0] / 100.0, r[1] / 100.0]])
            if is_preserved_rec(q, np.array([r[2] / 100.0]), lambda e: 0.0, 3.5):
                rest[f]['g'].append(r)
            else:
                old_gantries.append(r)
        for r in D_old[f].get('y', []):
            p = cum_rec(r, 2, 6)
            mid_xy = (p[:, :2] + p[:, 2:4]) * 0.5
            if is_preserved_rec(mid_xy, p[:, 4], lambda e: e.w0 * 0.5, 4.5):
                rest[f]['y'].append(r)

    print('Preserved layer records:', {f: {k: len(rest[f][k]) for k in 'srmplxgy'} for f in LF})

    # ---- 11. Sample sel at 2m intervals & rebuild 3D bridge geometry
    print('Rebuilding 3D decks, gores, medians, railings, piers, lamps, gantries...')
    in_water, lane_dist, building_dist = load_water_and_buildings(site_dir, sel)

    def mate(e, end):
        k = nk(e.d[-1 if end else 0])
        d_ = tang(e.d[-1] - e.d[-2]) if end else tang(e.d[0] - e.d[1])
        best = (0.86, None, None)
        for o, w_ in J[k]:
            if o is e:
                continue
            q = o.d[-2] if w_ else o.d[1]
            c_ = float(d_ @ tang(q - e.d[-1 if end else 0]))
            c_ += 0.02 * (abs(o.w - e.w) < 1.5)
            if c_ > best[0]:
                best = (c_, q, o)
        return best[1], best[2]

    ST_STEP = 2.0
    for e in sel:
        c_ = Ln(e.d)
        n = max(3, int(round(c_[-1] / ST_STEP)) + 1)
        e.s = np.linspace(0.0, c_[-1], n)
        e.N = n
        e.P = np.c_[np.interp(e.s, c_, e.d[:, 0]), np.interp(e.s, c_, e.d[:, 1])]
        e.Z = np.interp(e.s, c_, e.dz)
        e.gr = np.array([gy(q[0], q[1]) for q in e.P], dtype=float)
        # Re-interpolate over_st flag
        os_f = np.interp(e.s, c_, e.over_st.astype(float))
        e.over_st = os_f > 0.25
        a_pt, e.m0 = mate(e, 0)
        b_pt, e.m1 = mate(e, 1)
        h = min(1.0, e.s[1])
        Q = np.r_[
            [e.P[0] + tang(a_pt - e.P[0]) * h if a_pt is not None else 2 * e.P[0] - e.P[1]],
            e.P,
            [e.P[-1] + tang(b_pt - e.P[-1]) * h if b_pt is not None else 2 * e.P[-1] - e.P[-2]],
        ]
        t_ = Q[2:] - Q[:-2]
        t_ /= np.maximum(1e-9, np.hypot(t_[:, 0], t_[:, 1]))[:, None]
        tt = t_.copy()
        for _ in range(2):
            tt[1:-1] = (tt[:-2] + tt[1:-1] * 2.0 + tt[2:]) * 0.25
        e.t = tt / np.maximum(1e-9, np.hypot(tt[:, 0], tt[:, 1]))[:, None]
        e.n = np.c_[-e.t[:, 1], e.t[:, 0]]
        e.H = np.full(n, e.w * 0.5)
        e.wet = np.array([in_water(q[0], q[1]) for q in e.P], dtype=bool)

    # Spatial index of all sampled sel deck segments (for neighbor/overlap/median/gore detection)
    allP = np.concatenate([e.P for e in sel])
    allT = np.concatenate([e.t for e in sel])
    allN = np.concatenate([e.n for e in sel])
    allZ = np.concatenate([e.Z for e in sel])
    allE = np.concatenate([np.full(e.N, e.k, dtype=np.int32) for e in sel])
    allI = np.concatenate([np.arange(e.N, dtype=np.int32) for e in sel])
    p_tree = cKDTree(allP)

    # Edge states per side (1=left, -1=right): 0=railing, 1=open(joined), 2=median, 3=nothing(level), 4=gore
    # Also compute hi/lo carriageway bounds (symmetric full width unless overlapping a wider same-level deck)
    prio = {e.k: (e.w, e.s[-1], -e.k) for e in sel}
    for e in sel:
        e.hi = e.H.copy()
        e.lo = -e.H.copy()
        e.cl = {1: np.zeros(e.N, dtype=int), -1: np.zeros(e.N, dtype=int)}
        e.S = {1: np.zeros(e.N, dtype=int), -1: np.zeros(e.N, dtype=int)}
        e.G = {1: np.full(e.N, 99.0), -1: np.full(e.N, 99.0)}
        e.W = {1: np.full(e.N, -1, dtype=int), -1: np.full(e.N, -1, dtype=int)}
        e.gz = {1: np.zeros(e.N), -1: np.zeros(e.N)}

    # Query nearby samples from other sel decks
    rad = 22.0
    for e in sel:
        idxs_list = p_tree.query_ball_point(e.P, rad)
        for i, nbrs in enumerate(idxs_list):
            if not nbrs:
                continue
            px, py = e.P[i]
            nx, ny = e.n[i]
            tx_, ty_ = e.t[i]
            zi = e.Z[i]
            hw = e.H[i]
            for j in nbrs:
                ok = int(allE[j])
                if ok == e.k:
                    continue
                o = sel[ok]
                oi = int(allI[j])
                dz = allZ[j] - zi
                if abs(dz) > 4.2:
                    continue
                dx = allP[j, 0] - px
                dy = allP[j, 1] - py
                # Lateral signed offset relative to e's normal
                lat = dx * nx + dy * ny
                along = abs(dx * tx_ + dy * ty_)
                if along > 2.2:
                    continue
                sd = 1 if lat >= 0 else -1
                d_edge = abs(lat) - hw - o.H[oi]
                # Track closest neighbor per side
                if d_edge < e.G[sd][i]:
                    e.G[sd][i] = d_edge
                    e.W[sd][i] = ok
                    e.gz[sd][i] = dz
                # Also skip any edge that jumps onto a narrower deck edge too quickly (already merged by runs)
                if d_edge < 0.35 and abs(dz) < 0.50:
                    if d_edge < -0.10 and prio[ok] > prio[e.k]:
                        trim_w = max(0.45, abs(lat) - o.H[oi])
                        if sd == 1:
                            e.hi[i] = min(e.hi[i], trim_w)
                        else:
                            e.lo[i] = max(e.lo[i], -trim_w)
                        e.cl[sd][i] = 1
                    e.S[sd][i] = 1

    # Detect opposing dual carriageways -> median (state 2)
    for e in sel:
        for sd in (1, -1):
            ok_arr = np.zeros(e.N, dtype=bool)
            for i in range(e.N):
                ok = e.W[sd][i]
                if ok < 0 or abs(e.gz[sd][i]) > 0.45:
                    continue
                o = sel[ok]
                g = e.G[sd][i]
                if g > 5.1 or g < -0.8:
                    continue
                if e.ow and o.ow:
                    # Find closest sample tangent on o
                    oi = int(np.argmin(np.hypot(o.P[:, 0] - e.P[i, 0], o.P[:, 1] - e.P[i, 1])))
                    dot_t = float(e.t[i] @ o.t[oi]) * (1 if e.ow > 0 else -1) * (1 if o.ow > 0 else -1)
                    if dot_t < -0.85:
                        ok_arr[i] = True
            for a, b, v in runs(ok_arr.astype(int)):
                if v and b - a >= 3:
                    e.S[sd][a:b + 1] = 2

    # Smooth trimmed deck edges gently (<= 0.35m per 2m step)
    for e in sel:
        for i in range(1, e.N):
            e.hi[i] = min(e.H[i], max(e.hi[i], e.hi[i - 1] - 0.35))
            e.lo[i] = max(-e.H[i], min(e.lo[i], e.lo[i - 1] + 0.35))
        for i in range(e.N - 2, -1, -1):
            e.hi[i] = min(e.H[i], max(e.hi[i], e.hi[i + 1] - 0.35))
            e.lo[i] = max(-e.H[i], min(e.lo[i], e.lo[i + 1] + 0.35))

    # Smooth short flicker & compute PV (pavement/kerb width) and R (outer offset)
    for e in sel:
        hg = e.Z - e.gr
        pv0 = PAV[e.st]
        e.PV = {}
        e.R = {}
        for sd in (1, -1):
            S_ = e.S[sd]
            g = e.G[sd]
            edge = e.hi if sd == 1 else -e.lo
            for i, j, v in runs(S_):
                if j - i < 3 and e.N > 6 and i > 0 and j + 1 < e.N:
                    nb = [S_[x] for x in (i - 1, j + 1) if 0 <= x < e.N]
                    if 1 in nb: S_[i:j + 1] = 1
                    elif 2 in nb: S_[i:j + 1] = 2
                    elif S_[i - 1] == S_[j + 1]: S_[i:j + 1] = S_[i - 1]
            # Ground-level transitions have no railing
            for i in range(e.N):
                if S_[i] == 0 and hg[i] < 0.35 and not e.wet[i]:
                    S_[i] = 3
            pv = np.full(e.N, pv0, dtype=float)
            k_close = g < 2.0 * pv0 + 0.1
            pv[k_close] = np.clip(g[k_close] * 0.5 - 0.02, 0.17, pv0)
            # Narrow kerb beside buildings
            for i in range(0, e.N, 2):
                if S_[i] != 0:
                    continue
                ex_pt = e.P[i] + e.n[i] * sd * edge[i]
                bd = building_dist(ex_pt[0], ex_pt[1], e.Z[i] - 1.0)
                if bd < pv[i] + 0.15:
                    pv[i] = min(pv[i], max(0.18, bd - 0.12))
                    if i + 1 < e.N:
                        pv[i + 1] = min(pv[i + 1], pv[i])
            for i in range(1, e.N):
                if S_[i - 1] == 0:
                    pv[i] = min(pv[i], pv[i - 1] + 0.25)
            for i in range(e.N - 2, -1, -1):
                if S_[i + 1] == 0:
                    pv[i] = min(pv[i], pv[i + 1] + 0.25)
            e.PV[sd] = pv
            e.R[sd] = np.where(S_ == 0, edge + pv, np.where(S_ == 2, edge + np.clip(g, 0.0, 5.2) * 0.5, edge))

        # Thickness and solid embankment mask (clean open-span viaducts in interchanges!)
        e.T = np.full(e.N, {'Q': 1.0, 'A': 1.25, 'B': 1.1, 'R': 1.3, 'T': 0.6}[e.st], dtype=float)
        if e.w < 7.5 and e.st in ('A', 'R'):
            e.T[:] = 1.05
        is_low_ramp = (e.Z - e.T - e.gr < 2.3)
        raw_emb = (e.emb & ~e.over_st) & ~e.wet
        # Only keep elevated Ring Road embankments for continuous >= 45m (22+ samples) runs!
        emb_clean = np.zeros(e.N, dtype=bool)
        for i, j, v in runs(raw_emb.astype(int)):
            if v and (e.s[j] - e.s[i]) >= 45.0:
                emb_clean[i:j + 1] = True
        e.sol = (is_low_ramp | emb_clean) & ~e.wet
        if e.st == 'T' and hg.max() < 1.4:
            e.sol[:] = False
        for i, j, v in runs(e.sol.astype(int)):
            if j - i < 4 and i > 0 and j + 1 < e.N:
                e.sol[i:j + 1] = (not v)

    # Detect painted gores where a ramp peels off or merges into a mainline
    gores = []
    NOSE = 1.5
    for e in sel:
        for sd in (1, -1):
            S_, g, wh = e.S[sd], e.G[sd], e.W[sd]
            for i, j, v in runs(S_):
                if v != 1:
                    continue
                for a, dr in ((j + 1, 1), (i - 1, -1)):
                    if not (0 <= a < e.N) or S_[a] != 0 or wh[a] < 0 or g[a] > 0.8 or abs(e.gz[sd][a]) > 0.4:
                        continue
                    ok = wh[a]
                    q = a
                    L_idx = [max(0, min(e.N - 1, a - dr))]
                    while 0 <= q < e.N and S_[q] == 0 and wh[q] == ok and g[q] < NOSE and abs(e.gz[sd][q]) < 0.4:
                        L_idx.append(q)
                        q += dr
                    end = 0 <= q < e.N and S_[q] == 0 and wh[q] == ok and abs(e.gz[sd][q]) < 0.4
                    if end:
                        L_idx.append(q)
                    if len(L_idx) >= 2:
                        for x in L_idx[1:]:
                            if x != q or not end:
                                S_[x] = 4
                        if prio[ok] >= prio[e.k]:
                            gores.append((e, sd, L_idx, ok, end))

    # Open mainline railing cleanly opposite every merging ramp gore (matching fix_junctions.py)
    def _openside(o, X0, X1):
        i_ = int(np.argmin(np.hypot(*(o.P - X0).T)))
        j_ = int(np.argmin(np.hypot(*(o.P - X1).T)))
        sd_ = 1 if (X1 - o.P[j_]) @ o.n[j_] > 0 else -1
        return sd_, min(i_, j_), max(i_, j_), j_ >= i_
    for e, sd, L_idx, ok, end in gores:
        o = sel[ok]
        q = L_idx[-1]; q0 = L_idx[0]
        ed_q = e.hi[q] if sd == 1 else -e.lo[q]
        ed_0 = e.hi[q0] if sd == 1 else -e.lo[q0]
        B_ = e.P[q] + e.n[q] * sd * (ed_q + min(1.6, e.G[sd][q]))
        s2, i_, j_, fw = _openside(o, e.P[q0] + e.n[q0] * sd * ed_0, B_)
        for x_ in range(i_, j_ + 1):
            if o.S[s2][x_] in (0, 4) or (o.S[s2][x_] == 2 and not end):
                o.S[s2][x_] = 4
        r_ = range(j_, min(o.N, j_ + 40)) if fw else range(i_, max(-1, i_ - 40), -1)
        for x_ in r_:
            if o.S[s2][x_] == 4:
                o.S[s2][x_] = 0
            elif o.S[s2][x_] == 0:
                break

    # ---- 12. Emit compact delta-encoded records into NEW[lf]
    NEW = {f: {k: [] for k in 'srmplxgy'} for f in LF}
    rail_items = []
    med_items = []
    for e in sel:
        D_ = NEW[S2L[e.f]]
        hd = np.unwrap(np.arctan2(e.t[:, 1], e.t[:, 0]))
        fl_arr = (
            8 * np.isin(e.S[1], (1, 4)).astype(int)
            + 16 * np.isin(e.S[-1], (1, 4)).astype(int)
        )
        # Smooth trimmed edges & emit continuous decks (skip splitting tiny open/solid flips!)
        key = fl_arr * 2 + e.sol.astype(int)
        ks = list(runs(key))
        # Merge interior < 4-sample (< 8m) runs into the neighbor run so decks don't fragment into slivers
        merged_ks = []
        for i0, i1, v in ks:
            if merged_ks and (i1 - i0) < 3 and e.N > 10:
                pi0, pi1, pv = merged_ks[-1]
                merged_ks[-1] = (pi0, i1, pv)
            else:
                merged_ks.append((i0, i1, v))
        ks = merged_ks
        for i0, i1, v in ks:
            b = min(e.N - 1, i1 + 1) if i1 + 1 < e.N else i1
            if b <= i0:
                continue
            a = slice(i0, b + 1)
            solid = bool(v & 1)
            fl_key = int(v >> 1)
            RL_ = np.where(e.S[1][a] == 4, e.hi[a], np.where(e.S[1][a] == 1, e.hi[a], e.R[1][a]))
            RR_ = np.where(e.S[-1][a] == 4, -e.lo[a], np.where(e.S[-1][a] == 1, -e.lo[a], e.R[-1][a]))
            K = keepers([e.P[a, 0], e.P[a, 1], e.Z[a], RL_, RR_, hd[a]], [0.05, 0.05, 0.035, 0.12, 0.12, 0.03], e.s[a])
            row = [
                (cm(e.P[i0 + k, 0]), cm(e.P[i0 + k, 1]), cm(e.Z[i0 + k]),
                 cm(RL_[k]), cm(RR_[k]),
                 cm(e.gr[i0 + k] - 0.5) if solid else cm(e.Z[i0 + k] - e.T[i0 + k]),
                 int(round(hd[i0 + k] * 1000)))
                for k in K
            ]
            fl_ = (1 if e.ow != 0 else 0) + fl_key + (4 if e.wet[a].mean() > 0.5 else 0)
            D_['s'].append([SI.index(e.st), cm(e.w), int(solid), fl_, cm(e.s[i0])] + delta_enc(row))

        # Retaining wall end faces at solid <-> open viaduct transitions
        for i, j, v in runs(e.sol.astype(int)):
            if not v:
                continue
            for k in ((i,) if i > 0 else ()) + ((j,) if j + 1 < e.N else ()):
                L_ = e.P[k] + e.n[k] * e.R[1][k]
                R_ = e.P[k] - e.n[k] * e.R[-1][k]
                D_['x'].append([cm(L_[0]), cm(L_[1]), cm(R_[0]), cm(R_[1]), cm(e.Z[k] - 0.05), cm(e.gr[k] - 0.4), int(i == k)])

        # Railings and medians
        for sd in (1, -1):
            for i, j, v in runs(e.S[sd]):
                if j - i < 1 or v not in (0, 2):
                    continue
                a = np.arange(i, j + 1)
                X = e.P[a] + e.n[a] * sd * e.R[sd][a][:, None]
                if v == 0:
                    rail_items.append((e, sd, i, j, X.copy(), e.Z[a].copy(),
                                       np.where(e.sol[a], e.gr[a] - 0.3, e.Z[a] - 0.5),
                                       e.PV[sd][a].copy()))
                else:
                    ok = int(collections.Counter(e.W[sd][a]).most_common(1)[0][0])
                    if ok >= 0 and sel[ok].k < e.k and sel[ok].st == e.st:
                        continue
                    med_items.append((e, sd, i, j, X, e.Z[a], np.clip(e.G[sd][a], 0.36, 5.2)))

    # Tie railing ends within 5.0m that run toward each other
    r_ends = [(idx, w_, item[4][-w_], item[5][-w_]) for idx, item in enumerate(rail_items) for w_ in (0, 1)]
    r_tied = collections.defaultdict(set)
    if r_ends:
        EP = np.array([q[2] for q in r_ends])
        et = cKDTree(EP)
        used = set()
        for a in range(len(r_ends)):
            if a in used:
                continue
            for b in et.query_ball_point(EP[a], 4.8):
                if b <= a or b in used:
                    continue
                ia, wa, pa, za = r_ends[a]
                ib, wb, pb, zb = r_ends[b]
                if ia == ib or abs(za - zb) > 0.5:
                    continue
                Xa, Xb = rail_items[ia][4], rail_items[ib][4]
                if len(Xa) < 2 or len(Xb) < 2:
                    continue
                ta = tang(Xa[-1] - Xa[-2]) if wa else tang(Xa[0] - Xa[1])
                tb = tang(Xb[-1] - Xb[-2]) if wb else tang(Xb[0] - Xb[1])
                if float(ta @ tb) > -0.25:
                    continue
                mid = (pa + pb) * 0.5
                zm = (za + zb) * 0.5
                for item, w_ in ((rail_items[ia], wa), (rail_items[ib], wb)):
                    X_, z_ = item[4], item[5]
                    n_ = min(4 if math.hypot(*(mid - X_[-w_])) < 0.6 else 8, len(X_) - 1)
                    dv = mid - X_[-w_]
                    dz = zm - z_[-w_]
                    for q in range(n_):
                        pos = -1 - q if w_ else q
                        X_[pos] += dv * (1.0 - q / n_)
                        z_[pos] += dz * (1.0 - q / n_)
                used.add(a); used.add(b)
                r_tied[ia].add(wa); r_tied[ib].add(wb)
                break

    for idx, (e, sd, i, j, X, z, b_arr, pv) in enumerate(rail_items):
        c_ = Ln(X)
        K = keepers([X[:, 0], X[:, 1], z, b_arr, pv], [0.035, 0.035, 0.035, 0.25, 0.06], c_)
        row = [(cm(X[k, 0]), cm(X[k, 1]), cm(z[k]), cm(b_arr[k]), cm(pv[k])) for k in K]
        if sd == 1:
            row = row[::-1]
        nose = lambda kk, q: int(e.st in 'ABRT' and ((0 <= kk < e.N and e.S[sd][kk] == 3) or (not (0 <= kk < e.N) and e.Z[q] - e.gr[q] < 0.6)))
        f0, f1 = nose(i - 1, i), nose(j + 1, j)
        tied = r_tied[idx]
        h0 = int(not f0 and 0 not in tied)
        h1 = int(not f1 and 1 not in tied)
        fl_ = (f1 + 2 * f0 + 4 * h1 + 8 * h0) if sd == 1 else (f0 + 2 * f1 + 4 * h0 + 8 * h1)
        NEW[S2L[e.f]]['r'].append([SI.index(e.st) + 10 * fl_] + delta_enc(row))

    for e, sd, i, j, X, z, g in med_items:
        g_ = g.copy()
        for _ in range(3):
            if len(g_) > 2:
                g_[1:-1] = (g_[:-2] + 2.0 * g_[1:-1] + g_[2:]) * 0.25
        c_ = Ln(X)
        K = keepers([X[:, 0], X[:, 1], z, g_], [0.035, 0.035, 0.035, 0.10], c_)
        row = [(cm(X[k, 0]), cm(X[k, 1]), cm(z[k]), cm(g_[k])) for k in K]
        NEW[S2L[e.f]]['m'].append([SI.index(e.st) + 10, cm(float(np.median(g_)))] + delta_enc(row))

    # Gores
    for e, sd, L_idx, ok, end in gores:
        row_pts = []
        for q in L_idx:
            ed = e.hi[q] if sd == 1 else -e.lo[q]
            g = min(1.6, e.G[sd][q]) if q != L_idx[0] else 0.0
            a_ = e.P[q] + e.n[q] * sd * (ed - 0.02)
            b_ = e.P[q] + e.n[q] * sd * (ed + max(0.0, g) + 0.04)
            l_pt, r_pt = (b_, a_) if sd == 1 else (a_, b_)
            row_pts.append((l_pt[0], l_pt[1], r_pt[0], r_pt[1], e.Z[q], e.gr[q] - 0.5 if e.sol[q] else e.Z[q] - 0.5))
        ra = np.array(row_pts)
        s_ = Ln((ra[:, :2] + ra[:, 2:4]) * 0.5)
        K = keepers([ra[:, k] for k in range(5)], [0.05] * 4 + [0.035], s_)
        rr = [tuple(cm(v) for v in ra[k]) for k in K]
        if len(rr) > 1:
            NEW[S2L[e.f]]['y'].append([int(end), int(e.sol[L_idx[-1]])] + delta_enc(rr))

    # Piers (only where not solid and Z - gy >= 3.2m or over water)
    SP = {'A': 30.0, 'R': 32.0, 'B': 26.0, 'T': 14.0}
    npier = 0
    for e in sel:
        if e.st == 'T' and e.s[-1] < 16.0:
            continue
        need = SP.get(e.st, 30.0)
        last_s = -99.0
        for i in range(1, e.N - 1):
            if e.sol[i]:
                last_s = e.s[i] - need + 9.0
                continue
            if e.s[i] - last_s < (need if not e.wet[i] else 46.0):
                continue
            if e.Z[i] - e.gr[i] < 3.2 and not e.wet[i]:
                continue
            placed = False
            for off_i in (0, 1, -1, 2, -2, 3, -3, 4):
                k = i + off_i
                if k < 1 or k > e.N - 2 or e.sol[k]:
                    continue
                c_pt = e.P[k]
                hl = e.H[k]
                wet = in_water(c_pt[0], c_pt[1])
                z_bot = e.Z[k] - e.T[k]
                stem = min(hl * 0.5, 3.4) if e.st in ('A', 'R') else hl * 0.72
                if wet:
                    stem = hl * 0.8
                    if lane_dist(c_pt[0], c_pt[1], 5.5) <= 4.5:
                        continue
                else:
                    # Check ground street clearance using ACTUAL road half-width (zero piers in wide traffic lanes!)
                    bad = False
                    for _, ax, ay, bx, by, ghw in gr_idx.query_pt(c_pt[0], c_pt[1], stem + 14.0):
                        _, _, _, d = pt_seg_proj(c_pt[0], c_pt[1], ax, ay, bx, by)
                        if d < (ghw if ghw is not None else 3.5) + stem + 0.5:
                            bad = True
                            break
                    if bad:
                        continue
                # Check lower decks for ALL piers (both dry AND wet!) so ZERO piers pierce any road deck!
                bad_dk = False
                for ok, ax, ay, bx, by, s2 in sel_seg_idx.query_pt(c_pt[0], c_pt[1], stem + 12.0):
                    if ok == e.k:
                        continue
                    o = sel[ok]
                    zo = (o.dz[s2] + o.dz[s2 + 1]) * 0.5
                    if zo < z_bot + 1.0:
                        _, _, _, d = pt_seg_proj(c_pt[0], c_pt[1], ax, ay, bx, by)
                        if d < o.w * 0.5 + stem + 0.9:
                            bad_dk = True
                            break
                if bad_dk:
                    continue
                for _, ax, ay, bx, by, pinfo in pres_idx.query_pt(c_pt[0], c_pt[1], stem + 12.0):
                    pz0, pz1, pw = pinfo
                    if min(pz0, pz1) < z_bot + 1.0:
                        _, _, _, d = pt_seg_proj(c_pt[0], c_pt[1], ax, ay, bx, by)
                        if d < pw * 0.5 + stem + 0.9:
                            bad_dk = True
                            break
                if bad_dk:
                    continue
                if not wet and building_dist(c_pt[0], c_pt[1], 1.0) < stem + 0.8:
                    continue
                typ = 1 if wet else (0 if e.st == 'A' else 2)
                NEW[S2L[e.f]]['p'].append([
                    typ, cm(c_pt[0]), cm(c_pt[1]),
                    int(round(math.atan2(e.t[k, 1], e.t[k, 0]) * 1000)),
                    cm(z_bot), cm(-3.5 if wet else e.gr[k]),
                    cm(max(0.5, hl - 0.25)), cm(max(0.4, stem))
                ])
                npier += 1
                last_s = e.s[k]
                placed = True
                break
            if not placed:
                last_s = e.s[i] - need + 12.0

    # Lamps
    LS = {'Q': 29.0, 'A': 34.0, 'B': 28.0, 'R': 38.0, 'T': 0.0, 'F': 0.0}
    lgrid = collections.defaultdict(list)
    for f in LF:
        for r in rest[f]['l']:
            lgrid[(int(r[1] / 3000), int(r[2] / 3000))].append((r[1] / 100.0, r[2] / 100.0, r[3] / 100.0))

    def near_lamp(x, y, rad_, z):
        cx, cy = int(x // 30), int(y // 30)
        for ii in (-1, 0, 1):
            for jj in (-1, 0, 1):
                for a, b, c_ in lgrid.get((cx + ii, cy + jj), ()):
                    if abs(c_ - z) < 3.0 and math.hypot(a - x, b - y) < rad_:
                        return True
        return False

    nlamp = 0
    for e, sd, i, j, X, z, b_arr, pv in rail_items:
        sp = LS.get(e.st, 0.0)
        if not sp or e.w < 4.0:
            continue
        if e.st == 'R' and (e.S[-sd][i:j + 1] == 2).mean() > 0.5:
            continue
        if e.w < 7.4 and sd == -1 and e.ow:
            continue
        L_ = e.s[j] - e.s[i]
        if L_ < 10.0:
            continue
        s_ = e.s[i] + min(L_ * 0.5, 10.0 if sd == 1 else 10.0 + sp * 0.5)
        while s_ < e.s[j] - 4.0:
            k = int(np.argmin(np.abs(e.s - s_)))
            q = X[k - i] - e.n[k] * sd * 0.16
            if e.Z[k] - e.gr[k] > 0.5 and pv[k - i] > 0.33 and not near_lamp(q[0], q[1], sp * 0.45, e.Z[k]):
                inw = -e.n[k] * sd
                NEW[S2L[e.f]]['l'].append([SI.index(e.st), cm(q[0]), cm(q[1]), cm(e.Z[k]),
                                           int(round(math.atan2(inw[1], inw[0]) * 1000))])
                lgrid[(int(q[0] // 30), int(q[1] // 30))].append((q[0], q[1], e.Z[k]))
                nlamp += 1
            s_ += sp

    # Re-anchor existing gantries onto rebuilt ramps
    ngan = 0
    gp = []
    for r in old_gantries:
        qx, qy = r[0] / 100.0, r[1] / 100.0
        best = (130.0, None)
        for e in sel:
            if e.c < 2 or not e.ow or e.emb:
                continue
            hg = e.Z - e.gr
            cand = np.where((hg > 0.5) & (hg < 1.1))[0]
            for i in cand:
                if i < 2 or i > e.N - 3 or e.S[1][i] not in (0, 3) or e.S[-1][i] not in (0, 3):
                    continue
                d = math.hypot(e.P[i, 0] - qx, e.P[i, 1] - qy)
                if d < best[0] and not any(math.hypot(e.P[i, 0] - o[0], e.P[i, 1] - o[1]) < 12.0 for o in gp):
                    best = (d, (e, i))
        if best[1] is None:
            continue
        e, i = best[1]
        t_ = e.t[i] * (1 if e.ow > 0 else -1)
        gp.append(e.P[i])
        NEW[S2L[e.f]]['g'].append([cm(e.P[i, 0]), cm(e.P[i, 1]), cm(e.Z[i]),
                                   int(round(math.atan2(t_[1], t_[0]) * 1000)),
                                   cm(e.H[i] + min(0.5, PAV[e.st]) - 0.12), r[5]])
        ngan += 1

    # ---- 13. Write updated layers & streets JSON files
    for f in LF:
        for row in LY[f]:
            if row[0] == 'bridges':
                d = row[1]
                for k in 'srmplxgy':
                    d[k] = rest[f][k] + NEW[f][k]
        out_p = os.path.join(site_dir, f + '.json')
        with open(out_p, 'w', encoding='utf-8') as fh:
            json.dump(LY[f], fh, separators=(',', ':'), ensure_ascii=False)
        print(f'  wrote {f}.json ({os.path.getsize(out_p)//1024} KB): '
              + ' '.join(f'{k}={len(NEW[f][k])}+{len(rest[f][k])}' for k in 'srmplxgy'))

    # Update street files: replace sel rows, remove promoted embankment br=0 rows, append new connectors
    new_rows = {f: [] for f in SF}
    kill_set = set(promoted_ids)
    for e in sel:
        l_open = (e.S[1] == 0).mean() > 0.6
        r_open = (e.S[-1] == 0).mean() > 0.6
        b_fl = 1 if PAV[e.st] < 1.5 else (2 if l_open and r_open else 3 if l_open else 4 if r_open else 1)
        row = [e.c, int(round(e.w * 10)), e.ow, b_fl, simp3(e.d, e.dz)]
        if e.orig and not e.emb and e.i >= 0:
            tail = list(e.row[5:]) if e.row and len(e.row) > 5 else []
            rows[e.f][e.i] = row + tail
        else:
            new_rows[e.f].append(row)

    for f in SF:
        out_list = [r for i, r in enumerate(rows[f]) if (f, i) not in kill_set] + new_rows[f]
        out_p = os.path.join(site_dir, f + '.json')
        with open(out_p, 'w', encoding='utf-8') as fh:
            json.dump(out_list, fh, separators=(',', ':'), ensure_ascii=False)
        print(f'  wrote {f}.json ({len(out_list)} rows, {os.path.getsize(out_p)//1024} KB)')

    print(f'DONE in {time.time() - t0:.1f}s | piers={npier} lamps={nlamp} gores={len(gores)} gantries={ngan}')


if __name__ == '__main__':
    main()
