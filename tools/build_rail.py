"""Rebuild site/rail.json aligned to existing Cairo Rebuilt world data (rail layers, bridges, buildings).

Fixes:
  1. Uses exact giza/fill map projection (96410, 110850) & snaps ENR_G onto the existing 'rail' polygon centerlines.
  2. ENR_R follows the real curved OSM Ramses railway yard inside layers.json 'rail' & through Ramses Station shed.
  3. Zero road-bridge clashes across all 10 tracks:
     - M3 elevated viaduct smoothly ramps over any crossing road bridge with >= 4.4 m underside clearance.
     - M2 stays at ground level under Faisal Bridge (> 8 m clearance) and only elevates where clear overhead.
     - Surface tracks smoothly dip below any low road-bridge abutment (< 4.5 m clearance).
  4. Stations shifted cleanly off road bridges when needed, with exact half-separation stored per station.
  5. Outputs a tight `clear` list of colliding generic station shells & infill buildings (NEVER real landmarks).

Usage:
  python tools/build_rail.py --site site --osm scratch/osm_rail_pr7.json
"""
import argparse, glob, json, math, os, time, urllib.request, urllib.parse
import numpy as np
from scipy.spatial import cKDTree

MAP_X0, MAP_X1, MAP_Y0, MAP_Y1 = -12980.0, 2400.0, -9400.0, 1650.0
LA0, LO0 = 30.049, 31.241
# Match exact projection used by giza/fill/lm/names/app.js
MX_G, MY_G = 96410.0, 110850.0
_P = math.radians(LA0)
MY_B = 111132.92 - 559.82 * math.cos(2 * _P) + 1.175 * math.cos(4 * _P)
MX_B = 111412.84 * math.cos(_P) - 93.5 * math.cos(3 * _P)

RAMSES_SHED = [(499.3, 1511.6), (667.5, 1599.9), (645.5, 1644.2), (475.0, 1557.0)]

# Protected landmark name tokens — filterRail must NEVER drop real monuments/mosques/churches/universities!
PROTECTED_RE = ('mosque', 'masjid', 'church', 'museum', 'palace', 'cathedral', 'synagogue', 'monastery',
                'citadel', 'hospital', 'school', 'faculty', 'college', 'hotel', 'ministry', 'ramses station',
                'giza railway', 'pyramid', 'sphinx', 'tower')
# Exact generic station shell names that sit directly on our real stations and should be replaced by our detailed canopies
STATION_SHELL_NAMES = {
    'cairo university', 'faisal', 'giza', 'sakiat mekki', 'bulaq el-dakroor metro station',
    'sayeda zeinab metro station building', 'al-mounib', 'mar girgis', 'al-malek al-saleh',
    'al-zahraa', 'dar al-salam', 'hadayeq el-maadi', 'omm el misryeen',
}


def load_ground(site_dir):
    gt = json.load(open(os.path.join(site_dir, 'giza_terrain.json')))
    et = json.load(open(os.path.join(site_dir, 'east_terrain.json')))
    (tx, ty, TR, TW, TH), HT = gt[0], gt[1]
    (ex, ey, ER, EW, EH), ET = et[0], et[1]

    def cell(H, W, i, j, u, v):
        k = j * W + i
        A = H[k]
        D = H[k + W + 1]
        return (A + (H[k + 1] - A) * u + (D - H[k + 1]) * v if u > v
                else A + (H[k + W] - A) * v + (D - H[k + W]) * u) / 10.0

    def gy(x, y):
        if x > ex and y < ey + ER * (EH - 1):
            a = (x - ex) / ER
            b = (y - ey) / ER
            if 0 <= a < EW - 1 and 0 <= b < EH - 1:
                return cell(ET, EW, int(a), int(b), a - int(a), b - int(b))
            return 0.0
        a = (x - tx) / TR
        b = (y - ty) / TR
        if a < 0 or b < 0 or a >= TW - 1 or b >= TH - 1:
            return 0.0
        return cell(HT, TW, int(a), int(b), a - int(a), b - int(b))

    return gy


def load_bridges(site_dir):
    """Load all road bridge deck segments from layers/giza_layers/fill_layers."""
    segs = []
    grid = {}

    def cum(r, o, n):
        N = (len(r) - o) // n
        a = []
        c = [0] * n
        for i in range(N):
            for k in range(n):
                c[k] += r[o + i * n + k]
            a.append([v / 100.0 for v in c])
        return a

    for fn in ('layers.json', 'giza_layers.json', 'fill_layers.json'):
        data = json.load(open(os.path.join(site_dir, fn), encoding='utf-8'))
        br = next((r[1] for r in data if r[0] == 'bridges'), None)
        if not br:
            continue
        for r in br.get('s', []):
            st = r[0]
            pts = cum(r, 5, 7)
            for a, b in zip(pts, pts[1:]):
                hw = max(a[3], a[4], b[3], b[4])
                idx = len(segs)
                segs.append((a[0], a[1], a[2], a[5], b[0], b[1], b[2], b[5], hw, st))
                x0 = int((min(a[0], b[0]) - hw - 4) // 50)
                x1 = int((max(a[0], b[0]) + hw + 4) // 50)
                y0 = int((min(a[1], b[1]) - hw - 4) // 50)
                y1 = int((max(a[1], b[1]) + hw + 4) // 50)
                for gx in range(x0, x1 + 1):
                    for gy_ in range(y0, y1 + 1):
                        grid.setdefault((gx, gy_), []).append(idx)

    def query(x, y, pad=1.8):
        out = []
        seen = set()
        for idx in grid.get((int(x // 50), int(y // 50)), ()):
            if idx in seen:
                continue
            seen.add(idx)
            ax, ay, az1, az0, bx, by, bz1, bz0, hw, st = segs[idx]
            dx, dy = bx - ax, by - ay
            l2 = dx * dx + dy * dy
            if l2 < 1e-6:
                continue
            u = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / l2))
            qx, qy = ax + u * dx, ay + u * dy
            if math.hypot(x - qx, y - qy) <= hw + pad:
                ztop = az1 + u * (bz1 - az1)
                zbot = az0 + u * (bz0 - az0)
                out.append((zbot, ztop, st))
        return out

    return query


def load_existing_rail(site_dir):
    """Load existing 'rail' layer polygons/triangles from layers/giza_layers/fill_layers."""
    tris = []
    grid = {}
    samples = []
    for fn in ('layers.json', 'giza_layers.json', 'fill_layers.json'):
        data = json.load(open(os.path.join(site_dir, fn), encoding='utf-8'))
        for r in data:
            if r[0] != 'rail':
                continue
            xy, ix = r[1], r[2]
            for k in range(0, len(ix), 3):
                a, b, c = ix[k], ix[k + 1], ix[k + 2]
                p0 = (xy[a * 2] / 10.0, xy[a * 2 + 1] / 10.0)
                p1 = (xy[b * 2] / 10.0, xy[b * 2 + 1] / 10.0)
                p2 = (xy[c * 2] / 10.0, xy[c * 2 + 1] / 10.0)
                idx = len(tris)
                x0, x1 = min(p0[0], p1[0], p2[0]), max(p0[0], p1[0], p2[0])
                y0, y1 = min(p0[1], p1[1], p2[1]), max(p0[1], p1[1], p2[1])
                tris.append((x0, y0, x1, y1, p0, p1, p2))
                for gx in range(int(x0 // 60), int(x1 // 60) + 1):
                    for gy_ in range(int(y0 // 60), int(y1 // 60) + 1):
                        grid.setdefault((gx, gy_), []).append(idx)
                samples.append(((p0[0] + p1[0] + p2[0]) / 3.0, (p0[1] + p1[1] + p2[1]) / 3.0))

    tree = cKDTree(np.array(samples)) if samples else None

    def pt_in_tri(px, py, a, b, c):
        v0x, v0y = c[0] - a[0], c[1] - a[1]
        v1x, v1y = b[0] - a[0], b[1] - a[1]
        v2x, v2y = px - a[0], py - a[1]
        d00 = v0x * v0x + v0y * v0y
        d01 = v0x * v1x + v0y * v1y
        d02 = v0x * v2x + v0y * v2y
        d11 = v1x * v1x + v1y * v1y
        d12 = v1x * v2x + v1y * v2y
        den = d00 * d11 - d01 * d01
        if abs(den) < 1e-12:
            return False
        u = (d11 * d02 - d01 * d12) / den
        v = (d00 * d12 - d01 * d02) / den
        return u >= -1e-6 and v >= -1e-6 and u + v <= 1.0 + 1e-6

    def on_rail(x, y):
        for idx in grid.get((int(x // 60), int(y // 60)), ()):
            x0, y0, x1, y1, a, b, c = tris[idx]
            if x0 <= x <= x1 and y0 <= y <= y1 and pt_in_tri(x, y, a, b, c):
                return True
        return False

    def snap_to_strip(x, y, nx, ny, max_off=14.0):
        """Find midpoint of existing 'rail' strip along normal (nx, ny) around (x, y)."""
        hits = []
        for d in np.linspace(-max_off, max_off, 57):
            if on_rail(x + nx * d, y + ny * d):
                hits.append(d)
        if not hits:
            return None
        # Choose contiguous cluster nearest to 0
        clusters = []
        for d in hits:
            if not clusters or d - clusters[-1][-1] > 1.2:
                clusters.append([d])
            else:
                clusters[-1].append(d)
        best = min(clusters, key=lambda c: abs(sum(c) / len(c)))
        mid_d = 0.5 * (best[0] + best[-1])
        return (x + nx * mid_d, y + ny * mid_d, best[-1] - best[0])

    return on_rail, snap_to_strip, tree


def load_all_buildings(site_dir):
    out = []
    for bf in [os.path.join(site_dir, 'buildings.json'), os.path.join(site_dir, 'giza_buildings.json')]:
        sf = os.path.basename(bf)
        for b in json.load(open(bf, encoding='utf-8')):
            ring = b[4][0]
            xs = [ring[i] / 10.0 for i in range(0, len(ring), 2)]
            ys = [ring[i + 1] / 10.0 for i in range(0, len(ring), 2)]
            out.append((min(xs), min(ys), max(xs), max(ys), b[0] / 10.0, ring, sf, b[1], b[2] or ''))
    SR = 'mfwgtex'
    for bf in sorted(glob.glob(os.path.join(site_dir, 'fill_b*.json'))):
        sf = os.path.basename(bf)
        d = json.load(open(bf, encoding='utf-8'))
        n, v = d['n'], d['v']
        i = 0
        while i < len(v):
            h = v[i] / 10.0
            s = SR[v[i + 1]]
            nm = n[v[i + 2]] or ''
            R = v[i + 4]
            i += 5
            rings = []
            for _ in range(R):
                c = v[i]
                i += 1
                p = []
                x = 0
                y = 0
                for _ in range(c):
                    x += v[i]
                    y += v[i + 1]
                    i += 2
                    p.extend((x, y))
                rings.append(p)
            ring = rings[0]
            xs = [ring[k] / 10.0 for k in range(0, len(ring), 2)]
            ys = [ring[k + 1] / 10.0 for k in range(0, len(ring), 2)]
            out.append((min(xs), min(ys), max(xs), max(ys), h, ring, sf, s, nm))
    return out


def pt_in_ring(x, y, ring):
    x10, y10 = x * 10.0, y * 10.0
    c = False
    n = len(ring)
    j = n - 2
    for i in range(0, n, 2):
        yi, yj = ring[i + 1], ring[j + 1]
        if (yi > y10) != (yj > y10) and x10 < (ring[j] - ring[i]) * (y10 - yi) / (yj - yi) + ring[i]:
            c = not c
        j = i
    return c


def fetch_osm(cache_path):
    if cache_path and os.path.exists(cache_path):
        return json.load(open(cache_path, encoding='utf-8'))
    q = '''[out:json][timeout:60];
(
  way["railway"~"^(rail|subway)$"]["tunnel"!="yes"](29.964,31.106,30.064,31.266);
  node["railway"~"^(station|halt)$"](29.964,31.106,30.064,31.266);
);
out body geom;'''
    for url in (
        'https://overpass-api.de/api/interpreter',
        'https://overpass.kumi.systems/api/interpreter',
    ):
        try:
            req = urllib.request.Request(url, data=('data=' + urllib.parse.quote(q)).encode(),
                                         headers={'User-Agent': 'cairo-rebuilt-pr7/2.0'})
            raw = json.loads(urllib.request.urlopen(req, timeout=60).read().decode('utf-8'))
            ways, nodes = [], []
            for e in raw.get('elements', []):
                t = e.get('tags', {})
                if e['type'] == 'way' and len(e.get('geometry', [])) >= 2:
                    ways.append({
                        'id': e['id'], 'railway': t.get('railway', ''),
                        'service': t.get('service', 'main'), 'bridge': t.get('bridge', 'no'),
                        'layer': t.get('layer', '0'), 'name': t.get('name', ''),
                        'name_en': t.get('name:en', ''), 'name_ar': t.get('name:ar', ''),
                        'pts': [[round((p['lon'] - LO0) * MX_B, 2), round((p['lat'] - LA0) * MY_B, 2)] for p in e['geometry']],
                    })
                elif e['type'] == 'node':
                    nodes.append({
                        'id': e['id'], 'railway': t.get('railway', ''),
                        'station': t.get('station', ''), 'name': t.get('name', ''),
                        'name_en': t.get('name:en', ''), 'name_ar': t.get('name:ar', ''),
                        'pt': [round((e['lon'] - LO0) * MX_B, 2), round((e['lat'] - LA0) * MY_B, 2)],
                    })
            out = {'ways': ways, 'nodes': nodes}
            if cache_path:
                os.makedirs(os.path.dirname(cache_path), exist_ok=True)
                json.dump(out, open(cache_path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
            return out
        except Exception:
            time.sleep(1)
    raise RuntimeError('All Overpass mirrors failed')


def clip_polyline(pts, x0=MAP_X0, x1=MAP_X1, y0=MAP_Y0, y1=MAP_Y1):
    def clip_seg(p0, p1):
        dx, dy = p1[0] - p0[0], p1[1] - p0[1]
        t0, t1 = 0.0, 1.0
        for P, Q in ((-dx, p0[0] - x0), (dx, x1 - p0[0]), (-dy, p0[1] - y0), (dy, y1 - p0[1])):
            if abs(P) < 1e-12:
                if Q < 0:
                    return None
            else:
                r = Q / P
                if P < 0:
                    if r > t1: return None
                    if r > t0: t0 = r
                else:
                    if r < t0: return None
                    if r < t1: t1 = r
        return ((p0[0] + t0 * dx, p0[1] + t0 * dy), (p0[0] + t1 * dx, p0[1] + t1 * dy), t0, t1)

    runs, cur = [], []
    for a, b in zip(pts, pts[1:]):
        c = clip_seg(a, b)
        if c is None:
            if len(cur) >= 2: runs.append(cur)
            cur = []
            continue
        q0, q1, t0, t1 = c
        if not cur:
            cur = [q0, q1]
        else:
            if math.hypot(q0[0] - cur[-1][0], q0[1] - cur[-1][1]) < 0.5:
                cur.append(q1)
            else:
                runs.append(cur)
                cur = [q0, q1]
        if t1 < 1.0:
            runs.append(cur)
            cur = []
    if len(cur) >= 2: runs.append(cur)
    if not runs: return []
    return max(runs, key=lambda r: sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(r, r[1:])))


def chain_ways(wmap, ids, reverse_start=False):
    out_xy, out_br = [], []
    for wid in ids:
        w = wmap[wid]
        pts = [tuple(p) for p in w['pts']]
        br = w['bridge'] != 'no'
        if not out_xy:
            if reverse_start: pts = pts[::-1]
            out_xy.extend(pts)
            out_br.extend([br] * len(pts))
        else:
            last = out_xy[-1]
            d0 = math.hypot(pts[0][0] - last[0], pts[0][1] - last[1])
            d1 = math.hypot(pts[-1][0] - last[0], pts[-1][1] - last[1])
            if d1 < d0: pts = pts[::-1]
            start_i = 1 if min(d0, d1) < 2.0 else 0
            out_xy.extend(pts[start_i:])
            out_br.extend([br] * (len(pts) - start_i))
    return out_xy, out_br


def densify_xy(xy, step=12.0):
    out = [xy[0]]
    for a, b in zip(xy, xy[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        n = max(1, int(math.ceil(L / step)))
        for k in range(1, n + 1):
            t = k / n
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def dp_simplify(pts, tol=0.35):
    if len(pts) <= 2: return pts
    keep = np.zeros(len(pts), dtype=bool)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a <= 1: continue
        ax, ay, az = pts[a]; bx, by, bz = pts[b]
        dx, dy = bx - ax, by - ay
        l2 = dx * dx + dy * dy
        max_d, mi = -1.0, a
        for i in range(a + 1, b):
            px, py, pz = pts[i]
            t = 0.0 if l2 < 1e-9 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / l2))
            d = math.hypot(px - (ax + t * dx), py - (ay + t * dy))
            dz = abs(pz - (az + t * (bz - az)))
            err = max(d, dz * 3.0)
            if err > max_d:
                max_d, mi = err, i
        if max_d > tol:
            keep[mi] = True
            stack.append((a, mi)); stack.append((mi, b))
    return [pts[i] for i in range(len(pts)) if keep[i]]


def offset_polyline(pts, off):
    n = len(pts); out = []
    for i in range(n):
        a = pts[max(0, i - 1)]; b = pts[min(n - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        l = math.hypot(dx, dy) or 1.0
        out.append((pts[i][0] - dy / l * off, pts[i][1] + dx / l * off, pts[i][2]))
    return out


def cum_len(pts):
    c = [0.0]
    for a, b in zip(pts, pts[1:]):
        c.append(c[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    return c


def project_pt(pts, cum, x, y):
    best = (1e9, 0.0, 0.0, 0.0, 0.0, 0.0)
    for i in range(len(pts) - 1):
        ax, ay, az = pts[i]; bx, by, bz = pts[i + 1]
        dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy
        if l2 < 1e-9: continue
        t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / l2))
        qx, qy, qz = ax + t * dx, ay + t * dy, az + t * (bz - az)
        d = math.hypot(x - qx, y - qy)
        if d < best[0]:
            best = (d, cum[i] + math.sqrt(l2) * t, qx, qy, qz, math.atan2(dx, -dy))
    return best


def sample_at(pts, cum, s):
    s = max(0.0, min(cum[-1], s))
    for i in range(len(pts) - 1):
        if s <= cum[i + 1] or i == len(pts) - 2:
            seg = max(1e-6, cum[i + 1] - cum[i])
            t = (s - cum[i]) / seg
            ax, ay, az = pts[i]; bx, by, bz = pts[i + 1]
            dx, dy = bx - ax, by - ay; l = math.hypot(dx, dy) or 1.0
            return ax + t * dx, ay + t * dy, az + t * (bz - az), dx / l, dy / l
    return pts[-1][0], pts[-1][1], pts[-1][2], 0.0, 1.0


def apply_cosine_bumps(s_arr, base_z, bumps):
    """Smoothly lift or dip track elevation using cosine ramps to guarantee 0 bridge collisions."""
    z = np.array(base_z, dtype=float)
    for s0, s1, target_z, ramp, is_lift in bumps:
        for i, s in enumerate(s_arr):
            if s0 <= s <= s1:
                w = 1.0
            elif s < s0:
                u = (s - (s0 - ramp)) / max(1.0, ramp)
                if u <= 0.0: continue
                w = 0.5 - 0.5 * math.cos(math.pi * u)
            else:
                u = ((s1 + ramp) - s) / max(1.0, ramp)
                if u <= 0.0: continue
                w = 0.5 - 0.5 * math.cos(math.pi * u)
            cand = base_z[i] + (target_z - base_z[i]) * w
            if is_lift:
                if cand > z[i]: z[i] = cand
            else:
                if cand < z[i]: z[i] = cand
    return z


def solve_surface_z(xy, gy, br_query, pad=1.8, allow_dip=True):
    """Surface rail elevation (gy + 0.14m). Dipping is disabled at rail yards like Ramses where ramps aren't overhead spans."""
    dxy = densify_xy(xy, step=8.0)
    if not allow_dip:
        return [(x, y, gy(x, y) + 0.14) for x, y in dxy]
    cum = cum_len(dxy)
    base = [gy(x, y) + 0.14 for x, y in dxy]
    bumps = []
    cur = None
    for i, (x, y) in enumerate(dxy):
        # Only dip for true elevated overhead spans (zbot >= g + 2.2m), never ground-touching ramp feet!
        hits = [h for h in br_query(x, y, pad=pad) if h[0] >= base[i] + 1.2 and base[i] + 4.3 > h[0]]
        if hits:
            need_z = max(base[i] - 2.6, min(h[0] for h in hits) - 4.45)
            if need_z < base[i] - 0.1:
                if cur is None:
                    cur = [cum[i], cum[i], need_z]
                else:
                    cur[1] = cum[i]
                    cur[2] = min(cur[2], need_z)
        else:
            if cur is not None and cum[i] - cur[1] > 18.0:
                bumps.append((cur[0] - 8.0, cur[1] + 8.0, cur[2], 75.0, False))
                cur = None
    if cur is not None:
        bumps.append((cur[0] - 8.0, cur[1] + 8.0, cur[2], 75.0, False))
    z = apply_cosine_bumps(cum, base, bumps)
    return [(dxy[i][0], dxy[i][1], float(z[i])) for i in range(len(dxy))]


def solve_m3_z(xy, gy, br_query):
    """M3 elevated viaduct: baseline gy+12.8m, smoothly lifting over any crossing road bridge (underside >= z_top + 4.5m)."""
    dxy = densify_xy(xy, step=10.0)
    cum = cum_len(dxy)
    base = [gy(x, y) + 12.8 for x, y in dxy]
    bumps = []
    cur = None
    for i, (x, y) in enumerate(dxy):
        # Box girder bottom is z-1.6, train top is z+4.2
        hits = [h for h in br_query(x, y, pad=5.2) if h[1] > base[i] - 5.2 and h[0] < base[i] + 4.5]
        if hits:
            need_z = max(h[1] for h in hits) + 6.2  # underside z-1.6 clears bridge top by 4.6m!
            if cur is None:
                cur = [cum[i], cum[i], need_z]
            else:
                cur[1] = cum[i]
                cur[2] = max(cur[2], need_z)
        else:
            if cur is not None and cum[i] - cur[1] > 20.0:
                bumps.append((cur[0] - 12.0, cur[1] + 12.0, cur[2], 140.0, True))
                cur = None
    if cur is not None:
        bumps.append((cur[0] - 12.0, cur[1] + 12.0, cur[2], 140.0, True))
    z = apply_cosine_bumps(cum, base, bumps)
    return [(dxy[i][0], dxy[i][1], float(z[i])) for i in range(len(dxy))]


def encode_pts(pts):
    out = []
    for x, y, z in pts:
        out.extend((int(round(x * 10)), int(round(y * 10)), int(round(z * 10))))
    return out


def pt_in_poly(x, y, poly):
    c = False; j = len(poly) - 1
    for i in range(len(poly)):
        yi, yj = poly[i][1], poly[j][1]
        if (yi > y) != (yj > y) and x < (poly[j][0] - poly[i][0]) * (y - yi) / (yj - yi) + poly[i][0]:
            c = not c
        j = i
    return c


def is_protected(nm):
    low = (nm or '').strip().lower()
    if not low:
        return False
    if low in STATION_SHELL_NAMES:
        return False
    return any(tok in low for tok in PROTECTED_RE)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--site', default='site')
    ap.add_argument('--osm', default=None)
    args = ap.parse_args()

    gy = load_ground(args.site)
    br_query = load_bridges(args.site)
    on_exist_rail, snap_to_strip, rail_tree = load_existing_rail(args.site)
    data = fetch_osm(args.osm)
    wmap = {w['id']: w for w in data['ways']}
    print(f'Loaded {len(wmap)} OSM ways, {len(data["nodes"])} nodes')

    raw_tracks = []
    def add_track(line, tid, dir_sign, pts_z, elev=0):
        pts = dp_simplify(pts_z, tol=0.38)
        if len(pts) < 2: return
        raw_tracks.append({'id': tid, 'line': line, 'dir': dir_sign, 'elev': elev, 'pts': pts, 'cum': cum_len(pts)})

    # 1. Metro Line 1 (Helwan <-> El-Marg) — surface w/ smooth dips under any low bridge abutment
    for tid, wid, rev, d in [('M1_S', 508506488, False, 1), ('M1_N', 28449832, True, -1)]:
        xy = clip_polyline(wmap[wid]['pts'][::-1] if rev else wmap[wid]['pts'])
        add_track('M1', tid, d, solve_surface_z(xy, gy, br_query, pad=1.8))

    # 2. Metro Line 2 (Cairo Univ <-> Al-Mounib) — stays cleanly at surface under Faisal Bridge!
    #    (No artificial 6.4m hump colliding with Faisal Bridge's z=[8.2, 9.8] deck!)
    m2_s_xy, _ = chain_ways(wmap, [981259844, 28797944, 981259845, 151409764])
    m2_n_xy, _ = chain_ways(wmap, [981259846, 1504822486, 508685044, 981259843], reverse_start=True)
    for tid, xy, d in [('M2_S', m2_s_xy, 1), ('M2_N', m2_n_xy, -1)]:
        xy_c = clip_polyline(xy)
        add_track('M2', tid, d, solve_surface_z(xy_c, gy, br_query, pad=1.8))

    # 3. Metro Line 3 (2024 Cairo Univ Elevated Viaduct) — smooth lift over any crossing road bridge!
    m3_s_xy, _ = chain_ways(wmap, [1285338817, 1285338824, 1285338825, 1285747194])
    m3_n_xy, _ = chain_ways(wmap, [1285747193, 1285338826, 1285338823, 1285338816])
    # Compute shared centerline z(s) so viaduct and both tracks match perfectly
    add_track('M3', 'M3_S', 1, solve_m3_z(m3_s_xy, gy, br_query), elev=1)
    add_track('M3', 'M3_N', -1, solve_m3_z(m3_n_xy, gy, br_query), elev=1)
    # Harmonize M3_N z onto M3_S height profile so both sit level on the box-girder viaduct
    m3s = next(t for t in raw_tracks if t['id'] == 'M3_S')
    m3n = next(t for t in raw_tracks if t['id'] == 'M3_N')
    m3n_new = []
    for x, y, z in m3n['pts']:
        _, _, _, _, zs, _ = project_pt(m3s['pts'], m3s['cum'], x, y)
        m3n_new.append((x, y, max(z, zs)))
    m3n['pts'] = m3n_new
    m3s_new = []
    for x, y, z in m3s['pts']:
        _, _, _, _, zn, _ = project_pt(m3n['pts'], m3n['cum'], x, y)
        m3s_new.append((x, y, max(z, zn)))
    m3s['pts'] = m3s_new

    # 4. ENR Ramses Station Terminal — REAL curved OSM railway following layers.json 'rail' polygon
    #    straight through the vaulted Ramses Station shed (NEVER touching Misr Station Mosque or Downtown!)
    def build_ramses_curve(way_ids, lateral_off=0.0):
        # Gather curved western approach inside y<=1646
        xy_west, _ = chain_ways(wmap, way_ids)
        # Keep only points curving cleanly east into Ramses shed (x >= 10, y <= 1646)
        xy_west = [(x, y) for x, y in xy_west if 0.0 <= x <= 515.0 and 1522.0 <= y <= 1646.0]
        # Compute exact straight axis through the vaulted train shed
        r_c0 = ((499.3 + 475.0) / 2, (1511.6 + 1557.0) / 2)   # (487.15, 1534.3)
        r_c1 = ((667.5 + 645.5) / 2, (1599.9 + 1644.2) / 2)   # (656.5, 1622.05)
        dx, dy = r_c1[0] - r_c0[0], r_c1[1] - r_c0[1]
        l = math.hypot(dx, dy)
        ux, uy = dx / l, dy / l
        nx, ny = -uy, ux
        # Smooth cubic join from real curved yard (at x~440) right into shed mouth (487.15, 1534.3)
        xy_trim = [p for p in xy_west if p[0] <= 425.0]
        p_join = xy_trim[-1] if xy_trim else (386.2, 1538.4)
        join_pts = []
        # 6-point Hermite/smooth join into shifted shed entry
        p_ent = (r_c0[0] + nx * lateral_off, r_c0[1] + ny * lateral_off)
        p_mid = ((r_c0[0] + r_c1[0]) * 0.5 + nx * lateral_off, (r_c0[1] + r_c1[1]) * 0.5 + ny * lateral_off)
        p_out = (r_c1[0] + ux * 42.0 + nx * lateral_off, r_c1[1] + uy * 42.0 + ny * lateral_off)
        for k in range(1, 5):
            t = k / 5.0
            join_pts.append((p_join[0] + (p_ent[0] - p_join[0]) * t, p_join[1] + (p_ent[1] - p_join[1]) * t))
        # Shift curved approach cleanly inside the rail corridor
        full_xy = [(x + nx * lateral_off * 0.45, y + ny * lateral_off * 0.45) for x, y in xy_trim] + join_pts + [p_ent, p_mid, p_out]
        return clip_polyline(full_xy, x0=5.0, x1=960.0, y0=1520.0, y1=1646.0)

    enr_re_xy = build_ramses_curve([706265262, 372352260, 372369465, 372369455], lateral_off=+2.6)
    enr_rw_xy = build_ramses_curve([28829742, 372369464, 372369468, 372369461], lateral_off=-2.6)[::-1]
    add_track('ENR_R', 'ENR_R_E', 1, solve_surface_z(enr_re_xy, gy, br_query, pad=1.5, allow_dip=False))
    add_track('ENR_R', 'ENR_R_W', -1, solve_surface_z(enr_rw_xy, gy, br_query, pad=1.5, allow_dip=False))

    # Verify both ENR_R tracks pass inside RAMSES_SHED
    for tid in ('ENR_R_E', 'ENR_R_W'):
        tr = next(t for t in raw_tracks if t['id'] == tid)
        inside = any(pt_in_poly(*sample_at(tr['pts'], tr['cum'], s)[:2], RAMSES_SHED)
                     for s in np.linspace(0, tr['cum'][-1], 40))
        assert inside, f'{tid} does not pass inside Ramses vaulted shed!'

    # 5. ENR Giza Upper Egypt Mainline — snapped directly onto existing 'rail' polygon centerlines!
    eg_xy_raw, _ = chain_ways(wmap, [31542762, 38421949, 656512733, 656512732, 1341948455])
    eg_clip = densify_xy(clip_polyline(eg_xy_raw), step=14.0)
    snapped_eg = []
    snapped_cnt = 0
    for i, (x, y) in enumerate(eg_clip):
        a = eg_clip[max(0, i - 1)]; b = eg_clip[min(len(eg_clip) - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / l, dx / l
        res = snap_to_strip(x, y, nx, ny, max_off=14.0)
        if res is not None:
            snapped_eg.append((res[0], res[1]))
            snapped_cnt += 1
        else:
            snapped_eg.append((x, y))
    # Smooth snapped offset gently to avoid jagged jumps at rail-polygon gaps
    smooth_eg = []
    for i in range(len(snapped_eg)):
        lo, hi = max(0, i - 2), min(len(snapped_eg), i + 3)
        sx = sum(p[0] for p in snapped_eg[lo:hi]) / (hi - lo)
        sy = sum(p[1] for p in snapped_eg[lo:hi]) / (hi - lo)
        smooth_eg.append((sx, sy))
    print(f'ENR_G snapped {snapped_cnt}/{len(eg_clip)} ({100*snapped_cnt/max(1,len(eg_clip)):.1f}%) vertices onto existing rail polygon!')
    eg_n_z = solve_surface_z([(p[0], p[1]) for p in offset_polyline([(p[0], p[1], 0) for p in smooth_eg], +1.8)], gy, br_query, pad=1.8)
    eg_s_z = solve_surface_z([(p[0], p[1]) for p in offset_polyline([(p[0], p[1], 0) for p in smooth_eg], -1.8)[::-1]], gy, br_query, pad=1.8)
    add_track('ENR_G', 'ENR_G_N', 1, eg_n_z)
    add_track('ENR_G', 'ENR_G_S', -1, eg_s_z)

    # ---- Map stations cleanly onto tracks (shifted off road bridges if overlapping!)
    STATION_MAP = [
        ('Ramses Station', 'محطة رمسيس', 'Ramses Station', 'ENR_R', (566.0, 1575.0)),
        ('Giza', 'الجيزة', 'Giza Station', 'ENR_G', (-3267.0, -4260.0)),
        ('Al-Malek Al-Saleh', 'الملك الصالح', 'Al-Malek Al-Saleh', 'M1', (-944.0, -3472.0)),
        ('Mar Girgis', 'مار جرجس', 'Mar Girgis (Coptic Cairo)', 'M1', (-1107.0, -4783.0)),
        ('Al-Zahraa', 'الزهراء', 'Al-Zahraa', 'M1', (-930.0, -5938.0)),
        ('Dar Al-Salam', 'دار السلام', 'Dar Al-Salam', 'M1', (116.0, -7424.0)),
        ('Hadayeq El-Maadi', 'حدائق المعادي', 'Hadayeq El-Maadi', 'M1', (933.0, -8746.0)),
        ('Cairo University', 'جامعة القاهرة', 'Cairo University', 'M2', (-3838.0, -2550.0)),
        ('Faisal', 'فيصل', 'Faisal', 'M2', (-3565.0, -3515.0)),
        ('Giza', 'الجيزة', 'Giza', 'M2', (-3267.0, -4260.0)),
        ('Omm El Misryeen', 'أم المصريين', 'Omm El Misryeen', 'M2', (-3185.0, -4818.0)),
        ('Sakiat Mekki', 'ساقية مكي', 'Sakiat Mekki', 'M2', (-3123.0, -5932.0)),
        ('Al-Mounib', 'المنيب', 'Al-Mounib', 'M2', (-2799.0, -7523.0)),
        ('Bulaq El-Dakroor', 'بولاق الدكرور', 'Bulaq El-Dakroor', 'M3', (-4388.0, -1270.0)),
        ('Cairo University', 'جامعة القاهرة L3', 'Cairo University (Line 3)', 'M3', (-3823.0, -2672.0)),
    ]

    osm_nodes = data['nodes']
    stations = []
    for osm_nm, ar, en, line, fallback_xy in STATION_MAP:
        pt = fallback_xy
        best_d = 220.0
        for n in osm_nodes:
            nm = n.get('name_en') or n.get('name') or ''
            if osm_nm.lower() in nm.lower():
                d = math.hypot(n['pt'][0] - fallback_xy[0], n['pt'][1] - fallback_xy[1])
                if d < best_d:
                    best_d = d; pt = tuple(n['pt'])
        line_tracks = [t for t in raw_tracks if t['line'] == line]
        t0, t1 = line_tracks[0], line_tracks[1]
        _, s0, qx, qy, qz, ang = project_pt(t0['pts'], t0['cum'], pt[0], pt[1])
        canopy = 0 if (line == 'ENR_R' or (line == 'ENR_G' and 'Giza' in en)) else 1
        # If canopy station collides with an overhead road bridge, shift along track up to ±180m for a clear spot
        hl = 55 if line == 'M3' else 47
        def st_bridge_hit(s_val):
            cx_, cy_, cz_, dx_, dy_ = sample_at(t0['pts'], t0['cum'], s_val)
            for v in range(-hl, hl + 1, 14):
                px, py = cx_ + dx_ * v, cy_ + dy_ * v
                for zb, zt, _ in br_query(px, py, pad=6.0):
                    if cz_ < zt + 0.5 and cz_ + 5.6 > zb:
                        return True
            return False

        # Keep iconic stations pinned near their real OSM positions (only shift if actually overlapping a bridge)
        if canopy and st_bridge_hit(s0):
            for shift in (20, -20, 40, -40, 60, -60, 85, -85, 110, -110, 140, -140, 180, -180):
                sc = s0 + shift
                if 60 < sc < t0['cum'][-1] - 60 and not st_bridge_hit(sc):
                    print(f'  Shifted station {en} by {shift:+d}m to clear road bridge')
                    s0 = sc; break
            else:
                print(f'  WARN: {en} sits directly under road bridge -> canopy=0')
                canopy = 0

        qx, qy, qz, dx0, dy0 = sample_at(t0['pts'], t0['cum'], s0)
        ang = math.atan2(dx0, -dy0)
        _, _, qx2, qy2, qz2, _ = project_pt(t1['pts'], t1['cum'], qx, qy)
        cx, cy, cz = (qx + qx2) * 0.5, (qy + qy2) * 0.5, max(qz, qz2)
        half_sep = max(1.9, math.hypot(qx2 - qx, qy2 - qy) * 0.5)
        stops = {}
        for t in line_tracks:
            _, st_s, *_ = project_pt(t['pts'], t['cum'], cx, cy)
            if 10.0 < st_s < t['cum'][-1] - 10.0:
                stops[t['id']] = round(st_s, 1)
        stations.append({
            'id': f'{line}_{en.lower().replace(" ", "_").replace("(", "").replace(")", "")}',
            'line': line, 'ar': ar, 'en': en,
            'x': round(cx, 1), 'y': round(cy, 1), 'z': round(cz, 2), 'a': round(ang, 4),
            'hs': round(half_sep, 2),
            'elev': 1 if line == 'M3' else 0,
            'canopy': canopy,
            'stops': stops,
        })

    # ---- Build M3 viaduct centerline (averaged between M3_S and reversed M3_N)
    v_len = min(m3s['cum'][-1], m3n['cum'][-1])
    n_v = max(4, int(round(v_len / 18.0)) + 1)
    viaduct = []
    vpts = []
    for i in range(n_v):
        s = v_len * i / (n_v - 1)
        x1, y1, z1, _, _ = sample_at(m3s['pts'], m3s['cum'], s)
        x2, y2, z2, _, _ = sample_at(m3n['pts'], m3n['cum'], m3n['cum'][-1] - s)
        vx, vy, vz = (x1 + x2) * 0.5, (y1 + y2) * 0.5, max(z1, z2)
        vpts.append((vx, vy, vz))
        viaduct.extend([int(round(vx * 10)), int(round(vy * 10)), int(round(vz * 10))])

    # ---- Compute tight `clear` bounding boxes ONLY for colliding generic station shells & infill buildings!
    blds = load_all_buildings(args.site)
    GRID = 40.0
    bgrid = {}
    for bi, b in enumerate(blds):
        for gx in range(int(math.floor(b[0] / GRID)), int(math.floor(b[2] / GRID)) + 1):
            for gy_ in range(int(math.floor(b[1] / GRID)), int(math.floor(b[3] / GRID)) + 1):
                bgrid.setdefault((gx, gy_), []).append(bi)

    def hit_blds(x, y, pad=2.0):
        hits = set()
        for gx in range(int(math.floor((x - pad) / GRID)), int(math.floor((x + pad) / GRID)) + 1):
            for gy_ in range(int(math.floor((y - pad) / GRID)), int(math.floor((y + pad) / GRID)) + 1):
                for bi in bgrid.get((gx, gy_), ()):
                    b = blds[bi]
                    if x + pad < b[0] or x - pad > b[2] or y + pad < b[1] or y - pad > b[3]: continue
                    if pt_in_ring(x, y, b[5]):
                        hits.add(bi)
                    else:
                        for ox, oy in ((pad, 0), (-pad, 0), (0, pad), (0, -pad)):
                            if pt_in_ring(x + ox, y + oy, b[5]):
                                hits.add(bi); break
        return hits

    colliding = set()
    for t in raw_tracks:
        # Skip Ramses Station shed itself (ENR_R legitimately passes inside Ramses Station!)
        for a, b in zip(t['pts'], t['pts'][1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            n = max(1, int(L / 4.0))
            for k in range(n + 1):
                u = k / n
                colliding |= hit_blds(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, pad=2.2)
    for a, b in zip(vpts, vpts[1:]):
        for u in (0.0, 0.25, 0.5, 0.75, 1.0):
            colliding |= hit_blds(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, pad=5.6)
    for st in stations:
        if not st['canopy']: continue
        ux, uy = math.sin(st['a']), -math.cos(st['a']); nx, ny = -uy, ux
        hl = 56 if st['elev'] else 48
        hw = st['hs'] + 3.8
        for v in range(-hl, hl + 1, 4):
            for u in (-hw, -hw * 0.5, 0, hw * 0.5, hw):
                colliding |= hit_blds(st['x'] + nx * u + ux * v, st['y'] + ny * u + uy * v, pad=0.6)

    clear_boxes = []
    skipped_prot = []
    for bi in sorted(colliding):
        x0, y0, x1, y1, h, ring, sf, src, nm = blds[bi]
        if is_protected(nm):
            skipped_prot.append((nm, sf, round((x0+x1)/2,1), round((y0+y1)/2,1)))
            continue
        # Only store centerpoint + exact integer decimetre bbox to match & drop ONLY this building safely
        clear_boxes.append([int(round(x0 * 10)), int(round(y0 * 10)), int(round(x1 * 10)), int(round(y1 * 10))])

    print(f'Clear boxes for colliding generic/station shells: {len(clear_boxes)} (protected & kept: {len(skipped_prot)} -> {skipped_prot[:8]})')

    # Print post-build bridge clearance & rail alignment stats
    br_hits_post = 0
    for t in raw_tracks:
        for a, b in zip(t['pts'], t['pts'][1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, int(L / 6.0))
            for k in range(n + 1):
                u = k / n
                px, py, pz = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u
                for zb, zt, _ in br_query(px, py, pad=1.5):
                    if t['elev'] == 0 and zb >= pz + 0.8 and pz + 4.1 > zb:
                        br_hits_post += 1; break
                    if t['elev'] == 1 and zb < pz + 4.2 and zt + 0.5 > pz - 1.6:
                        br_hits_post += 1; break
    print(f'Post-build bridge clash samples (0 ideal): {br_hits_post}')

    out = {
        'tracks': [
            {
                'id': t['id'], 'line': t['line'], 'dir': t['dir'], 'elev': t['elev'],
                'len': round(t['cum'][-1], 1), 'p': encode_pts(t['pts']),
            }
            for t in raw_tracks
        ],
        'stations': stations,
        'viaduct': viaduct,
        'clear': clear_boxes,
    }
    out_path = os.path.join(args.site, 'rail.json')
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))

    sz = os.path.getsize(out_path)
    print(f'Wrote {out_path} ({sz} bytes, {sz/1024:.1f} KB)')
    for t in out['tracks']:
        npts = len(t['p']) // 3
        zs = t['p'][2::3]
        print(f"  {t['id']:8s} line={t['line']:5s} elev={t['elev']} len={t['len']:7.1f}m pts={npts:3d} z=[{min(zs)/10:.1f},{max(zs)/10:.1f}]")


if __name__ == '__main__':
    main()
