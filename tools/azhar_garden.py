#!/usr/bin/env python3
"""Lawns, palms, clipped trees and hedges of the Al-Azhar campus (seen on photographs, missing from the map).
Adds them once to site/layers.json (green) and site/trees.json (set c)."""
import base64, json, math, pathlib, random
import numpy as np
S = pathlib.Path(__file__).resolve().parent.parent / 'site'
LY = json.loads((S/'layers.json').read_text()); TR = json.loads((S/'trees.json').read_text()); BL = json.loads((S/'buildings.json').read_text())
O, N, E = (2195.9, -355.8), (.4033, .9151), (.9151, -.4033)
P = lambda a, b: (O[0]+N[0]*a+E[0]*b, O[1]+N[1]*a+E[1]*b)
RC = (2249.8, -389.3)
lawns = [
    [(RC[0]+8.6*math.cos(k*math.tau/18), RC[1]+8.6*math.sin(k*math.tau/18)) for k in range(18)],
    [(2277, -345), (2262, -374), (2266, -380), (2266, -392), (2284, -392), (2296, -359), (2293.5, -355.5), (2281, -350.5)],
    [(2212, -370.5), (2235, -380.5), (2239, -374), (2248, -372.5), (2255, -358), (2250, -356), (2241, -363), (2225, -366.5), (2211, -364)],
    [P(2, -2.6), P(27, -2.6), P(27, -9.4), P(2, -9.4)],
    [P(29, -3.6), P(47, -3.6), P(47, -30), P(29, -32)],
]
green = LY[[r[0] for r in LY].index('green')]
xy, ix = green[1], green[2]
mark = [round(v*10) for v in lawns[1][0]]
assert not any(xy[i] == mark[0] and xy[i+1] == mark[1] for i in range(0, len(xy), 2)), 'already added'
area = lambda p: sum(p[i][0]*p[(i+1) % len(p)][1]-p[(i+1) % len(p)][0]*p[i][1] for i in range(len(p)))/2
cr = lambda a, b, c: (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
def ears(p):
    q, o = list(range(len(p))), []
    while len(q) > 3:
        for i in range(len(q)):
            a, b, c = q[i-1], q[i], q[(i+1) % len(q)]
            if cr(p[a], p[b], p[c]) > 0 and not any(all(cr(p[u], p[v], p[k]) >= 0 for u, v in ((a, b), (b, c), (c, a))) for k in q if k not in (a, b, c)):
                o += [a, b, c]; q.pop(i); break
        else: raise SystemExit('bad outline')
    return o+q
for p in lawns:
    if area(p) < 0: p.reverse()
    n = len(xy)//2; ix += [n+k for k in ears(p)]
    for x, y in p: xy += [round(x*10), round(y*10)]
R = random.Random(7)
sp = dict(ficClip=0, ficPar=1, ficWild=2, elastica=5, flame=6, date=11, dateY=12, royal=13, wash=14)
c = TR['c']; pos = np.frombuffer(base64.b64decode(c['p']), np.int32); q = np.frombuffer(base64.b64decode(c['q']), np.uint8); l = np.frombuffer(base64.b64decode(c['l']), np.int32)
rows = q.reshape(-1, 5); ratio = {k: float(np.median((rows[rows[:, 2] == v][:, 1]/20)/(rows[rows[:, 2] == v][:, 0]/10))) for k, v in sp.items()}
box = [([b[4][i]/10 for i in range(0, len(b[4]), 2)], [b[4][i]/10 for i in range(1, len(b[4]), 2)]) if not isinstance(b[4][0], list) else ([v/10 for v in b[4][0][::2]], [v/10 for v in b[4][0][1::2]]) for b in BL]
box = [list(zip(*b)) for b in box if 2120 < b[0][0] < 2330 and -480 < b[1][0] < -270]
def off(x, y):  # distance to the nearest wall
    d = 1e9
    for b in box:
        for i in range(len(b)):
            (x0, y0), (x1, y1) = b[i-1], b[i]; dx, dy = x1-x0, y1-y0; t = max(0, min(1, ((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy or 1)))
            d = min(d, math.hypot(x0+dx*t-x, y0+dy*t-y))
    return d
def inside(p, x, y): return all(cr(p[i-1], p[i], (x, y)) > 0 for i in range(len(p))) if len(p) == 18 else sum((p[i][1] > y) != (p[i-1][1] > y) and x < (p[i-1][0]-p[i][0])*(y-p[i][1])/(p[i-1][1]-p[i][1])+p[i][0] for i in range(len(p))) % 2
T = []
def put(k, x, y, h):
    w = min(ratio[k]*h, off(x, y)*1.7) if k not in ('wash', 'royal', 'date') else ratio[k]*h
    T.append((round(x*10), round(y*10), round(h*10), max(20, min(255, round(w*20))), sp[k], R.randrange(256), 0))
def fill(p, mix, n, gap):
    x0, x1, y0, y1 = min(a for a, _ in p), max(a for a, _ in p), min(b for _, b in p), max(b for _, b in p); got = []
    for _ in range(4000):
        if len(got) >= n: break
        x, y = R.uniform(x0, x1), R.uniform(y0, y1)
        if not inside(p, x, y) or off(x, y) < 3.4 or any(math.hypot(x-a, y-b) < gap for a, b in got): continue
        got.append((x, y)); k, lo, hi = R.choice(mix); put(k, x, y, R.uniform(lo, hi))
put('royal', *RC, 14)
fill(lawns[0], [('royal', 10, 13), ('date', 9, 12)], 5, 4.5)
fill(lawns[1], [('ficWild', 8, 11), ('ficWild', 8, 11), ('royal', 11, 15), ('date', 10, 13), ('flame', 7, 9), ('elastica', 9, 12)], 15, 7)
fill(lawns[2], [('ficClip', 4.8, 6), ('ficWild', 6.5, 8), ('royal', 10, 13), ('date', 9, 12)], 9, 5.5)
for a in (5, 11, 17, 23): put('ficClip', *P(a, -6.6), R.uniform(3.9, 4.6))
for a, b, h in ((44.5, -8, 15), (42, -13, 17), (38.5, -9.5, 13.5), (45, -18, 16), (40, -20, 14.5)): put('wash', *P(a, b), h)
fill(lawns[4], [('ficClip', 4.5, 5.6), ('ficPar', 6.2, 7.2), ('dateY', 3.5, 4.5)], 7, 6.5)
low = []
for p in lawns:
    for i in range(len(p)):
        a, b = p[i-1], p[i]
        if p is lawns[0] or math.hypot(a[0]-b[0], a[1]-b[1]) > 9: low += [0]+[round(v*10) for v in (*a, *b)]
c['n'] += len(T); enc = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode()
c['p'] = enc(np.concatenate([pos, np.array([v for t in T for v in t[:2]])]), np.int32)
c['q'] = enc(np.concatenate([q, np.array([v for t in T for v in t[2:]])]), np.uint8)
c['l'] = enc(np.concatenate([l, np.array(low)]), np.int32)
(S/'layers.json').write_text(json.dumps(LY, separators=(',', ':'), ensure_ascii=False)); (S/'trees.json').write_text(json.dumps(TR, separators=(',', ':'), ensure_ascii=False))
print(len(T), 'trees', len(low)//5, 'hedges', {k: round(v, 2) for k, v in ratio.items()})
