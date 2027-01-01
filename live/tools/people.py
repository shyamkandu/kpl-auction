#!/usr/bin/env python3
"""Builds assets3d/people.bin and assets3d/skin.webp: the players and umpires in the 3D graphics.

Source: MakeHuman base mesh, shape targets, skeleton and weights (CC0 1.0, github.com/makehumancommunity/makehuman, LICENSE.ASSETS.md).
Clothes, shoes, hair, texture masks and shading are made here. Not needed to run the site. Run: python3 tools/people.py <makehuman/data> <out folder>
Needs numpy, scipy, trimesh, embreex, pillow. SPDX-License-Identifier: GPL-3.0-only
"""
import collections, json, struct, sys
import numpy as np
from scipy.spatial import cKDTree
import trimesh
from PIL import Image, ImageFilter

D, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'
rng = np.random.default_rng(7)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ---- base mesh ----
V, VT, G, g = [], [], collections.OrderedDict(), None
for l in open(D + '3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': g = p[1]; G.setdefault(g, [])
    elif p[0] == 'f': G[g].append([tuple(int(y) - 1 for y in x.split('/')[:2]) for x in p[1:]])
V, VT = np.array(V), np.array(VT)

def target(name):
    d = np.zeros_like(V)
    for l in open(D + 'targets/' + name + '.target'):
        p = l.split()
        if len(p) == 4 and p[0] != '#': d[int(p[0])] += [float(x) for x in p[1:]]
    return d
M = 'macrodetails/'
def person(race, muscle, weight, tall, extra=()):
    P = V.copy()
    for r, w in race.items(): P += w * target(f'{M}{r}-male-young')
    for m, a in (('averagemuscle', 1 - muscle), ('maxmuscle', muscle)):
        for w, b in (('averageweight', 1 - abs(weight)), ('maxweight' if weight > 0 else 'minweight', abs(weight))):
            if a * b > 0:
                P += a * b * target(f'{M}universal-male-young-{m}-{w}')
                P += a * b * tall * target(f'{M}height/male-young-{m}-{w}-maxheight')
                P += a * b * .6 * target(f'{M}proportions/male-young-{m}-{w}-idealproportions')
    for n, w in extra: P += w * target(n)
    return P
A = person({'caucasian': .5, 'asian': .3, 'african': .2}, .22, .0, .12, (('nose/nose-scale-vert-incr', .3), ('chin/chin-width-incr', .4)))
B = person({'caucasian': .35, 'asian': .4, 'african': .25}, .12, .3, .05, (('nose/nose-scale-horiz-incr', .3), ('chin/chin-jaw-drop-incr', .2)))

# ---- skeleton: 163 bones become 24 ----
S = json.load(open(D + 'rigs/default.mhskel')); W = json.load(open(D + 'rigs/default_weights.mhw'))['weights']
par = {b: S['bones'][b]['parent'] for b in S['bones']}
KEEP = [('hips', 'root', None, 'spine05____head'), ('spine', 'spine04', 'hips', None), ('chest', 'spine02', 'spine', None), ('neck', 'neck01', 'chest', None), ('head', 'head', 'neck', None)]
for s, k in (('L', 'L'), ('R', 'R')):
    KEEP += [('clav' + s, 'clavicle.' + k, 'chest', None), ('arm' + s, 'upperarm01.' + k, 'clav' + s, None), ('fore' + s, 'lowerarm01.' + k, 'arm' + s, None), ('hand' + s, 'wrist.' + k, 'fore' + s, None),
             ('fing' + s, 'finger3-1.' + k, 'hand' + s, None), ('tip' + s, 'finger3-2.' + k, 'fing' + s, None), ('thumb' + s, 'finger1-1.' + k, 'hand' + s, None),
             ('thigh' + s, 'upperleg01.' + k, 'hips', None), ('shin' + s, 'lowerleg01.' + k, 'thigh' + s, None), ('foot' + s, 'foot.' + k, 'shin' + s, None), ('toe' + s, 'toe2-1.' + k, 'foot' + s, None)]
NAMES = [k[0] for k in KEEP]; SRC = {k[1]: k[0] for k in KEEP}
def reduced(b):
    q = b
    while q:
        if q in SRC: return SRC[q]
        n = q.split('.')[0]; side = q[-1]
        if n.startswith('finger') and not n.startswith('finger1'): return ('fing' if n.endswith('-1') else 'tip') + side
        if n.startswith('finger1') and not n.endswith('-1'): return 'thumb' + side
        if n.startswith('toe'): return 'toe' + side
        q = par[q]
    return 'hips'
WM = np.zeros((len(V), len(NAMES)))
for b, l in W.items():
    j = NAMES.index(reduced(b))
    for i, w in l: WM[i, j] += w
WM /= np.maximum(WM.sum(1, keepdims=True), 1e-9)
def joints(P): return np.array([P[S['joints'][k[3] or S['bones'][k[1]]['head']]].mean(0) for k in KEEP])
JA, JB = joints(A), joints(B); jn = lambda J, n: J[NAMES.index(n)]

# ---- a mesh with both people in it, so that every step is done once ----
class Mesh:
    def __init__(s, a, b, w, f, uv=None): s.a, s.b, s.w, s.f, s.uv = a, b, w, f, uv
    def copy(s): return Mesh(s.a.copy(), s.b.copy(), s.w.copy(), s.f.copy(), None if s.uv is None else s.uv.copy())
def grab(groups, pick):
    q = [f for n in groups for f in G[n]]; vid = np.array([v for f in q for v, _ in f]).reshape(-1, 4); keep = pick(vid); vid = vid[keep]; key = {}; rows = []; F = []
    for f in [q[i] for i in np.where(keep)[0]]:
        r = []
        for v, t in f:
            if (v, t) not in key: key[(v, t)] = len(rows); rows.append((v, t))
            r.append(key[(v, t)])
        F += [[r[0], r[1], r[2]], [r[0], r[2], r[3]]]
    v = np.array([r[0] for r in rows]); return Mesh(A[v], B[v], WM[v], np.array(F), VT[[r[1] for r in rows]]), v
def weld(m):
    """Same place, same vertex: texture seams are not wanted while the cloth is shaped."""
    _, i, inv = np.unique(np.round(m.a, 4), axis=0, return_index=True, return_inverse=True); f = inv.reshape(-1)[m.f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; return Mesh(m.a[i], m.b[i], m.w[i], f)
def normals(p, f):
    n = np.zeros_like(p); c = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def divide(m):
    e = np.sort(np.vstack([m.f[:, [0, 1]], m.f[:, [1, 2]], m.f[:, [2, 0]]]), axis=1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(-1); n, t = len(m.a), len(m.f); mid = lambda x: (x[u[:, 0]] + x[u[:, 1]]) / 2; x, y, z = n + inv[:t], n + inv[t:2 * t], n + inv[2 * t:]
    f = np.vstack([np.c_[m.f[:, 0], x, z], np.c_[x, m.f[:, 1], y], np.c_[z, y, m.f[:, 2]], np.c_[x, y, z]]); return Mesh(np.vstack([m.a, mid(m.a)]), np.vstack([m.b, mid(m.b)]), np.vstack([m.w, mid(m.w)]), f, None if m.uv is None else np.vstack([m.uv, mid(m.uv)]))
def neighbours(f, n):
    e = np.unique(np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1), axis=0); return e, np.bincount(e.reshape(-1), minlength=n)
def smooth(p, f, times, k=.5, hold=None, edge=True):
    e, d = neighbours(f, len(p)); p = p.copy(); q = np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1); u, c = np.unique(q, axis=0, return_counts=True); rim = np.zeros(len(p), bool); rim[u[c == 1].reshape(-1)] = True
    for _ in range(times):
        s = np.zeros_like(p); np.add.at(s, e[:, 0], p[e[:, 1]]); np.add.at(s, e[:, 1], p[e[:, 0]]); t = p + k * (s / np.maximum(d, 1)[:, None] - p)
        if edge: t[rim] = p[rim]
        p = t if hold is None else hold(t)
    return p
def clip(m, fld):
    """Cuts along fld = 0 and keeps the side below zero, so hems are clean lines."""
    a, b, w, uv = [list(x) if x is not None else None for x in (m.a, m.b, m.w, m.uv)]; F, cut = [], {}
    def at(i, j):
        k = (min(i, j), max(i, j))
        if k not in cut:
            t = fld[k[0]] / (fld[k[0]] - fld[k[1]]); cut[k] = len(a)
            for l in (a, b, w) + ((uv,) if uv is not None else ()): l.append(l[k[0]] * (1 - t) + l[k[1]] * t)
        return cut[k]
    for t in m.f:
        s = [fld[i] < 0 for i in t]; n = sum(s)
        if n == 3: F.append(list(t))
        elif n:
            i = s.index(True) if n == 1 else s.index(False); x, y, z = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; p, q = at(x, y), at(x, z)
            F += [[x, p, q]] if n == 1 else [[p, y, z], [p, z, q]]
    return tidy(Mesh(np.array(a), np.array(b), np.array(w), np.array(F), None if uv is None else np.array(uv)))
def tidy(m): u, inv = np.unique(m.f, return_inverse=True); return Mesh(m.a[u], m.b[u], m.w[u], inv.reshape(-1, 3), None if m.uv is None else m.uv[u])
def hem(m, deep=.16):
    """Folds every open edge inwards: cloth with a thickness instead of paper."""
    q = np.vstack([m.f[:, [0, 1]], m.f[:, [1, 2]], m.f[:, [2, 0]]]); k = np.sort(q, axis=1); _, i, c = np.unique(k, axis=0, return_index=True, return_counts=True); e = q[i[c == 1]]; r = np.unique(e); new = {v: len(m.a) + n for n, v in enumerate(r)}; o = []
    for p in (m.a, m.b): o.append(np.vstack([p, p[r] - normals(p, m.f)[r] * deep]))
    F = [[new[b], b, a] for a, b in e] + [[new[a], new[b], a] for a, b in e]; return Mesh(o[0], o[1], np.vstack([m.w, m.w[r]]), np.vstack([m.f, F]), None if m.uv is None else np.vstack([m.uv, m.uv[r]]))

# ---- soft noise for folds ----
class Noise:
    def __init__(s, n=24): s.n = n; s.t = rng.random((n, n, n))
    def __call__(s, p):
        i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); r = 0
        for c in range(8):
            o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); q = (i + o) % s.n; r = r + s.t[q[:, 0], q[:, 1], q[:, 2]] * np.prod(np.where(o, f, 1 - f), axis=1)
        return r * 2 - 1
nz = Noise(); fold = lambda p, k: 1 - np.abs(nz(p * k)) * 2.4   # ridges

arm = {s: NAMES.index('arm' + s) for s in 'LR'}
def along(P, J, s):
    a, b = jn(J, 'arm' + s), jn(J, 'fore' + s); return ((P - a) @ (b - a)) / ((b - a) @ (b - a))
def armed(w): return sum(w[:, NAMES.index(n + s)] for s in 'LR' for n in ('arm', 'fore', 'hand', 'fing', 'tip', 'thumb'))
def sleeve(m, J, p): return np.where(p[:, 0] > 0, along(p, J, 'L'), along(p, J, 'R'))
tights, _ = grab(['helper-tights'], lambda v: np.ones(len(v), bool)); tights = weld(tights)
legs0 = tidy(Mesh(tights.a, tights.b, tights.w, tights.f[armed(tights.w)[tights.f].max(1) < .3]))
def rim(m):
    """Open edges as closed loops of points, in order."""
    q = np.vstack([m.f[:, [0, 1]], m.f[:, [1, 2]], m.f[:, [2, 0]]]); k = np.sort(q, axis=1); _, i, c = np.unique(k, axis=0, return_index=True, return_counts=True); nx = {int(a): int(b) for a, b in q[i[c == 1]]}; L = []
    while nx:
        s = a = next(iter(nx)); l = []
        while a in nx: l.append(a); a = nx.pop(a)
        L.append(l)
    return L
def grow(m, loop, rings):
    """Adds rings of cloth to an open edge. rings: functions that give the new place and weight of every point of the edge."""
    a, b, w, F, prev = m.a, m.b, m.w, [m.f], loop
    for r in rings:
        n = len(a); pa, pb, pw = r(m.a[loop], m.b[loop], m.w[loop]); a, b, w = np.vstack([a, pa]), np.vstack([b, pb]), np.vstack([w, pw]); new = list(range(n, n + len(loop))); k = len(loop); F.append(np.array([[prev[(i + 1) % k], prev[i], new[i]] for i in range(k)] + [[prev[(i + 1) % k], new[i], new[(i + 1) % k]] for i in range(k)])); prev = new
    return Mesh(a, b, w, np.vstack(F))
hipA = jn(JA, 'thighL')[1]; ankA = jn(JA, 'footL')[1]; neckA = jn(JA, 'neck')[1]; kneeA = jn(JA, 'shinL')[1]

def cloth(m, slack, times, wrinkle):
    """Hangs a loose garment on the body: smooth, but never inside the skin."""
    m = divide(m); out = []
    for P, J in ((m.a, JA), (m.b, JB)):
        n = normals(P, m.f); d = slack(P, J, m.w); n = smooth(n, m.f, 6, .5, edge=False); n /= np.linalg.norm(n, axis=1, keepdims=True)
        def hold(q): s = ((q - P) * n).sum(1); return q + n * np.maximum(0, d - s)[:, None]
        q = smooth(P + n * d[:, None], m.f, times, .5, hold, edge=False); q += normals(q, m.f) * wrinkle(q, J, m.w)[:, None]; out.append(smooth(q, m.f, 1, .3, edge=False))
    return Mesh(out[0], out[1], m.w, m.f)

# shirt: loose jersey with short sleeves, worn over the trousers
top = clip(tights, (hipA + .12) - tights.a[:, 1])
def shirt_slack(P, J, w): y = P[:, 1]; h = jn(J, 'thighL')[1]; a = armed(w); t = np.clip(np.where(P[:, 0] > 0, along(P, J, 'L'), along(P, J, 'R')), 0, 1); s = ss(jn(J, 'neck')[1] - 1.3, jn(J, 'neck')[1] - .5, y); return .07 + (1 - a) * (.08 + .22 * (1 - ss(h, h + 3, y))) + a * (.02 + .2 * t * t) - .06 * s * (1 - a)
def shirt_fold(P, J, w): y, h, a = P[:, 1], jn(J, 'thighL')[1], armed(w); q = np.c_[P[:, 0] + .5 * y, y * .55 - .4 * P[:, 0], P[:, 2]]; r = fold(q, 1.05) * .5 + fold(q, 2.1) * .28; return .085 * r * (.35 + .65 * ss(h + 3.4, h - .5, y)) + .05 * r * a
shirt = cloth(top, shirt_slack, 60, shirt_fold); t = sleeve(shirt, JA, shirt.a); shirt = clip(shirt, np.where(armed(shirt.w) > .35, t - .74, -1.)); nk = jn(JA, 'neck'); shirt = clip(shirt, np.where(np.abs(shirt.a[:, 0]) < 1.3, shirt.a[:, 1] - (nk[1] + .02 + .42 * (nk[2] - shirt.a[:, 2])), -1.))
COLLAR = len(shirt.a); loops = sorted(rim(shirt), key=len); low = min(loops, key=lambda l: shirt.a[l][:, 1].mean()); up = max(loops, key=lambda l: shirt.a[l][:, 1].mean()); hipW = np.eye(len(NAMES))[NAMES.index('hips')]; thL, thR = np.eye(len(NAMES))[NAMES.index('thighL')], np.eye(len(NAMES))[NAMES.index('thighR')]
def tube(P, t, drop=1.45):
    """The shirt below the hips hangs as one tube around both legs."""
    c = P.mean(0); d = P - c; th = np.arctan2(d[:, 2], d[:, 0]); r = np.hypot(d[:, 0], d[:, 2]); o = np.argsort(th); hull = np.array([max((r * np.cos(th - a) / 1.0).max(), 0) for a in th]); r2 = r * (1 - .75 * min(1, t * 2)) + np.minimum(hull, r * 1.25) * .75 * min(1, t * 2); wave = .05 * np.sin(th * 7 + 1) + .035 * np.sin(th * 13); k = 1 + .035 * t; q = np.c_[c[0] + np.cos(th) * (r2 * k + wave * t), P[:, 1] - drop * t - .05 * t * np.cos(th * 2), c[2] + np.sin(th) * (r2 * k + wave * t)]; return q
def fall(t): return lambda a, b, w: (tube(a, t), tube(b, t), (1 - .55 * t) * ((1 - t) * w + t * hipW) + .55 * t * np.where((a[:, 0] - a[:, 0].mean())[:, None] > 0, thL, thR) * np.clip(np.abs(a[:, 0]) * 1.6, 0, 1)[:, None] + .55 * t * hipW * (1 - np.clip(np.abs(a[:, 0]) * 1.6, 0, 1))[:, None])
shirt = grow(shirt, low, [fall(t) for t in (.12, .26, .42, .58, .74, .88, 1)])
NECK = len(shirt.a)
def band(up_, in_): return lambda a, b, w: tuple(P + np.array([0, up_, 0]) - np.c_[P[:, 0], np.zeros(len(P)), P[:, 2] - P[:, 2].mean()] / np.maximum(np.hypot(P[:, 0], P[:, 2] - P[:, 2].mean()), 1e-6)[:, None] * in_ for P in (a, b)) + (w,)
shirt = grow(shirt, up, [band(.0, .0), band(.03, .02), band(.1, .1), band(.17, .17), band(.19, .21), band(.06, .23)]); shirt.w = np.c_[shirt.w, np.arange(len(shirt.a)) >= NECK]; shirt = hem(shirt)

# trousers: straight sports trousers that break over the shoe
leg = clip(legs0, legs0.a[:, 1] - (hipA + 1.5)); leg = clip(leg, (ankA - .3) - leg.a[:, 1])
def leg_slack(P, J, w): k, a = jn(J, 'shinL')[1], jn(J, 'footL')[1]; return .12 + .26 * ss(k + 2, a, P[:, 1]) + .06 * ss(k + 4, k, P[:, 1])
def leg_fold(P, J, w): y, k, a, h = P[:, 1], jn(J, 'shinL')[1], jn(J, 'footL')[1], jn(J, 'thighL')[1]; q = np.c_[P[:, 0] * .7, y * 1.5 + .35 * P[:, 2], P[:, 2] * .7]; r = fold(q, .95) * .55 + fold(q, 1.9) * .3; near = np.exp(-((y - k) / .9) ** 2) + 1.25 * ss(a + 2.6, a, y) + .8 * np.exp(-((y - h + .4) / .8) ** 2); return .062 * r * (.2 + near)
pants = hem(cloth(leg, leg_slack, 40, leg_fold))

# shoes
sh = clip(legs0, legs0.a[:, 1] - (ankA + .45)); sh = divide(sh); out = []
for P, J in ((sh.a, JA), (sh.b, JB)):
    q = smooth(P, sh.f, 46, .5, edge=False); q += normals(q, sh.f) * (.15 + .05 * (P[:, 1] < jn(J, 'footL')[1]))[:, None]; base = q[:, 1].min(); y = q[:, 1] - base; side = np.sign(q[:, 0]); cx = np.array([q[q[:, 0] * s > 0][:, 0].mean() for s in (-1, 1)])[(side > 0).astype(int)]; z0, z1 = q[:, 2].min(), q[:, 2].max(); toe = ss(z0 + .72 * (z1 - z0), z1, q[:, 2]); wide = 1 + .1 * (1 - ss(.0, .5, y)); q[:, 0] = cx + (q[:, 0] - cx) * wide; q[:, 1] = base + np.where(y < .3, np.where(y < .12, 0, (y - .12) * .55 + .0), y - .2) + .1 * toe - .03; out.append(q)
shoes = Mesh(out[0], out[1], sh.w, sh.f)

# skin: head, neck, arms
def skin_faces(v):
    p, w = A[v].mean(1), WM[v].mean(1); t = np.where(p[:, 0] > 0, along(p, JA, 'L'), along(p, JA, 'R')); return ((armed(w) > .5) & (t > .5)) | ((p[:, 1] > neckA - 1.05) & (np.abs(p[:, 0]) < 1.25))
skin, sid = grab(['body'], skin_faces)
eyeL, eyeR = [A[np.unique([a for q in G[f'helper-{s}-eye'] for a, _ in q])] for s in 'lr']; eyeLB, eyeRB = [B[np.unique([a for q in G[f'helper-{s}-eye'] for a, _ in q])] for s in 'lr']

# ---- where hair, brows, beard and lips are ----
def hairline(P, J, e):
    """Above zero: hair. A line around the head, high at the forehead, down to the neck behind."""
    c = np.array([0, e[1], jn(J, 'head')[2] + .25]); d = P - c; th = np.degrees(np.arctan2(np.abs(d[:, 0]), d[:, 2])); return P[:, 1] - np.interp(th, [0, 25, 48, 62, 74, 84, 96, 108, 124, 145, 180], [e[1] + .82, e[1] + .84, e[1] + .74, e[1] + .5, e[1] - .06, e[1] - .12, e[1] + .3, e[1] + .28, e[1] - .35, e[1] - .72, e[1] - .85])
eA, eB = eyeL.mean(0), eyeLB.mean(0); eA[0] = eB[0] = 0
mag = lambda n: np.linalg.norm(target(n), axis=1); nrm = lambda x: x / x.max()
lip = nrm(mag('mouth/mouth-upperlip-volume-incr')) + nrm(mag('mouth/mouth-lowerlip-volume-incr')); brow = nrm(mag('eyebrows/eyebrows-angle-up') + mag('eyebrows/eyebrows-angle-down') + .6 * mag('eyebrows/eyebrows-trans-forward'))
hs, hv = grab(['body'], lambda v: (WM[v][:, :, NAMES.index('head')].mean(1) > .5) & (A[v].mean(1)[:, 1] > eA[1] - 1.1)); hs = divide(weld(hs)); fld = hairline(hs.a, JA, eA); ear = (np.abs(hs.a[:, 0]) > .72) & (np.abs(hs.a[:, 1] - eA[1] + .12) < .52) & (np.abs(hs.a[:, 2] - jn(JA, 'head')[2] - .18) < .42); hair = clip(hs, np.where(ear & (fld < .5), .05, -fld)); out = []
for P, J, e in ((hair.a, JA, eA), (hair.b, JB, eB)):
    n = normals(P, hair.f); f = hairline(P, J, e); q = P + n * (.015 + .2 * ss(.02, .7, f) + .05 * fold(np.c_[P[:, 0] * 2, P[:, 1] * 2, P[:, 2]], 1.6) * ss(.1, .5, f))[:, None]; out.append(smooth(q, hair.f, 2, .4))
hair = Mesh(out[0], out[1], hair.w, hair.f)
# a cap that fits this head: the skull, smoothed and lifted over the hair
def crown(P, J, e): z = P[:, 2] - jn(J, 'head')[2] - .25; return P[:, 1] - (e[1] + .46 + .1 * z)
capm = clip(hs, -crown(hs.a, JA, eA)); out = []
for P, J, e in ((capm.a, JA, eA), (capm.b, JB, eB)):
    n = normals(P, capm.f); f = crown(P, J, e); q = P + n * (.2 + .06 * ss(0, .5, f))[:, None]; q = smooth(q, capm.f, 40, .5, lambda t: t + n * np.maximum(0, .27 - ((t - P) * n).sum(1))[:, None], edge=False); q += normals(q, capm.f) * .03; z = P[:, 2] - jn(J, 'head')[2] - .25; q[:, 1] += .16 * ss(.0, .5, f) * ss(-.6, .7, z); out.append(smooth(q, capm.f, 4, .4))
capm = hem(Mesh(out[0], out[1], capm.w, capm.f), .05); peakA, peakB = [], []
for q, P, l in ((capm.a, JA, peakA), (capm.b, JB, peakB)):
    e = rim(Mesh(out[0], out[1], capm.w[:len(out[0])], clip(hs, -crown(hs.a, JA, eA)).f))[0]; r = (out[0] if l is peakA else out[1])[e]; c = r.mean(0); a = np.arctan2(r[:, 0] - c[0], r[:, 2] - c[2]); o = np.argsort(a); g = np.linspace(-np.pi, np.pi, 65); aa = np.r_[a[o] - 2 * np.pi, a[o], a[o] + 2 * np.pi]; l += [[round(float(np.interp(x, aa, np.r_[r[o, k], r[o, k], r[o, k]]) * .1), 5) for k in range(3)] for x in g]

# ---- painted maps for the skin: red lips and warmth, green hair and brows, blue beard ----
SZ = 1024; img = np.zeros((SZ, SZ, 3), np.float32); hit = np.zeros((SZ, SZ), bool); P = skin.a; L, BR = lip[sid], brow[sid]
c = np.array([0, eA[1], jn(JA, 'head')[2] + .25]); th = np.degrees(np.arctan2(np.abs(P[:, 0]), P[:, 2] - c[2])); mouth = P[np.argmax(np.where(np.abs(P[:, 0]) < .05, L, 0))]; hd = WM[sid][:, NAMES.index('head')] + WM[sid][:, NAMES.index('neck')] > .4
beard = np.where(hd, ss(eA[1] - .62, eA[1] - .86, P[:, 1] - .32 * ss(38, 78, th) - .3 * ss(66, 78, th)) * ss(mouth[1] - 1.05, mouth[1] - .62, P[:, 1]) * (1 - ss(86, 100, th)), 0); hr = np.where(hd, ss(-.1, .06, hairline(P, JA, eA)), 0)
att = np.c_[np.clip((L - .28) * 2.2, 0, 1), np.clip(np.maximum(hr, 0), 0, 1), np.clip(beard - np.clip((L - .2) * 3, 0, 1), 0, 1)]; yb = P[:, 1] - eA[1]; bw = np.exp(-((yb - (.27 + .05 * np.sin(np.clip((np.abs(P[:, 0]) - .1) / .5, 0, 1) * np.pi))) / .055) ** 2) * ss(.1, .17, np.abs(P[:, 0])) * (1 - ss(.5, .62, np.abs(P[:, 0]))) * (P[:, 2] > eA[2] - .1) * hd
for tri in skin.f:
    uv = skin.uv[tri] * [SZ, -SZ] + [0, SZ]; lo, hi = np.floor(uv.min(0)).astype(int) - 1, np.ceil(uv.max(0)).astype(int) + 1; xs, ys = np.meshgrid(np.arange(max(0, lo[0]), min(SZ, hi[0] + 1)), np.arange(max(0, lo[1]), min(SZ, hi[1] + 1))); d = (uv[1, 0] - uv[0, 0]) * (uv[2, 1] - uv[0, 1]) - (uv[2, 0] - uv[0, 0]) * (uv[1, 1] - uv[0, 1])
    if abs(d) < 1e-6: continue
    x, y = xs + .5 - uv[0, 0], ys + .5 - uv[0, 1]; u = (x * (uv[2, 1] - uv[0, 1]) - y * (uv[2, 0] - uv[0, 0])) / d; v = (y * (uv[1, 0] - uv[0, 0]) - x * (uv[1, 1] - uv[0, 1])) / d; k = (u > -.06) & (v > -.06) & (u + v < 1.06); val = (1 - u - v)[..., None] * att[tri[0]] + u[..., None] * att[tri[1]] + v[..., None] * att[tri[2]]; q = (1 - u - v)[..., None] * P[tri[0]] + u[..., None] * P[tri[1]] + v[..., None] * P[tri[2]]; b = (1 - u - v) * bw[tri[0]] + u * bw[tri[1]] + v * bw[tri[2]]
    val[..., 1] = np.maximum(val[..., 1], b * (rng.random(b.shape) * .5 + .6)); val[..., 2] *= .55 + .6 * rng.random(b.shape); val[..., 0] = np.maximum(val[..., 0], 0); sub = img[ys[0, 0]:ys[-1, 0] + 1, xs[0, 0]:xs[0, -1] + 1]; sub[k] = val[k]; hit[ys[0, 0]:ys[-1, 0] + 1, xs[0, 0]:xs[0, -1] + 1] |= k
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1)).save(OUT + 'skin.webp', quality=82)

# ---- jersey texture: front on the left half, back on the right half ----
def jersey_uv(m, x=4.1):
    n = normals(m.a, m.f); fc = m.a[m.f].mean(1); fn = n[m.f].mean(1); J = JA; h, nk, ar, fo = jn(J, 'hips'), jn(J, 'neck'), jn(J, 'armL'), jn(J, 'foreL'); mid = np.where(np.abs(fc[:, 0]) > ar[0] - .1, ar[2] + (np.abs(fc[:, 0]) - ar[0]) / (fo[0] - ar[0]) * (fo[2] - ar[2]), np.interp(fc[:, 1], [h[1], nk[1]], [h[2], nk[2]])); back = fc[:, 2] < mid; y0, y1 = m.a[:, 1].min(), m.a[:, 1].max(); key, rows, F = {}, [], []
    for t, b in zip(m.f, back):
        r = []
        for v in t:
            if (v, b) not in key: key[(v, b)] = len(rows); rows.append((v, b))
            r.append(key[(v, b)])
        F.append(r)
    v = np.array([r[0] for r in rows]); b = np.array([r[1] for r in rows]); p = m.a[v]; u = np.where(b, .75 - p[:, 0] / x * .25, .25 + p[:, 0] / x * .25); o = Mesh(m.a[v], m.b[v], m.w[v], np.array(F), np.c_[u, (p[:, 1] - y0) / (y1 - y0)]); o.na, o.nb = n[v], normals(m.b, m.f)[v]; return o
shirt = jersey_uv(shirt); near = shirt.w[:, -1] > .5; shirt.w = shirt.w[:, :-1]; shirt.uv[near] = np.c_[.985 + 0 * shirt.uv[near][:, 0], .5 + .3 * np.sin(np.arctan2(shirt.a[near][:, 0], shirt.a[near][:, 2]))]; pants = jersey_uv(pants, 3)
def plain(m, k=.35): m.uv = np.c_[m.a[:, 0] * k + m.a[:, 2] * k * .6 + .5, m.a[:, 1] * k]; m.na, m.nb = normals(m.a, m.f), normals(m.b, m.f); return m
plain(shoes); plain(hair, .9); plain(capm, .5)
def seamless(m):
    out = []
    for p in (m.a, m.b): _, i, inv = np.unique(np.round(m.a, 4), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); out.append(normals(p[i], inv[m.f])[inv])
    m.na, m.nb = out
seamless(skin)

# ---- soft shadow in every fold and under every chin, kept in each vertex ----
PARTS = {'skin': skin, 'shirt': shirt, 'pants': pants, 'shoes': shoes, 'hair': hair, 'cap': capm}
SOLID = [m for k, m in PARTS.items() if k != 'cap']; allv = np.vstack([m.a for m in SOLID]); o = 0; allf = []
for m in SOLID: allf.append(m.f + o); o += len(m.a)
ray = trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(allv, np.vstack(allf), process=False)); N = 96; i = np.arange(N) + .5; ph, z = np.pi * (1 + 5 ** .5) * i, 1 - i / N; sph = np.c_[np.cos(ph) * np.sqrt(1 - z * z), np.sin(ph) * np.sqrt(1 - z * z), z]
def shade(m):
    n = m.na; t = np.cross(n, np.where(np.abs(n[:, :1]) < .9, [[1., 0, 0]], [[0, 1., 0]])); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); b = np.cross(n, t); acc = np.zeros(len(n))
    for d in sph: hits = ray.intersects_any(m.a + n * .06, t * d[0] + b * d[1] + n * d[2]) if False else ray.intersects_location(m.a + n * .06, t * d[0] + b * d[1] + n * d[2], multiple_hits=False); loc, ri, _ = hits; far = np.linalg.norm(loc - m.a[ri], axis=1); acc[ri] += d[2] * np.clip(1 - far / 5, 0, 1)
    ao = 1 - acc / sph[:, 2].sum(); e, dg = neighbours(m.f, len(n)); s = np.zeros(len(n)); np.add.at(s, e[:, 0], ao[e[:, 1]]); np.add.at(s, e[:, 1], ao[e[:, 0]]); ao = .5 * ao + .5 * s / np.maximum(dg, 1)
    for _ in range(3): s = np.zeros(len(n)); np.add.at(s, e[:, 0], ao[e[:, 1]]); np.add.at(s, e[:, 1], ao[e[:, 0]]); s /= np.maximum(dg, 1); ao = np.maximum(ao, s - .1) * .6 + s * .4
    return np.clip(ao, 0, 1)

# ---- write ----
def q16(p, k): return np.round(p * k).astype('<i2').tobytes()
def q8n(n): return np.round(np.clip(n, -1, 1) * 127).astype('i1').tobytes()
head, blob = {'unit': .1, 'scale': 1 / 3000, 'bones': [{'n': n, 'p': NAMES.index(k[2]) if k[2] else -1, 'a': (JA[i] * .1).round(5).tolist(), 'b': (JB[i] * .1).round(5).tolist()} for i, (n, k) in enumerate(zip(NAMES, KEEP))], 'eyes': {k: [(x.mean(0) * .1).round(5).tolist() + [round(float(np.ptp(x, axis=0).mean() / 2 * .1), 5)] for x in e] for k, e in (('a', (eyeL, eyeR)), ('b', (eyeLB, eyeRB)))}, 'parts': {}}, b''
head['rim'] = {'a': peakA, 'b': peakB}; head['top'] = {'a': round(float(A[:13380, 1].max() * .1), 4), 'b': round(float(B[:13380, 1].max() * .1), 4)}; head['floor'] = {'a': round(float(shoes.a[:, 1].min() * .1), 4), 'b': round(float(shoes.b[:, 1].min() * .1), 4)}
for k, m in PARTS.items():
    ao = shade(m); o4 = np.argsort(-m.w, axis=1)[:, :4]; w4 = np.take_along_axis(m.w, o4, 1); w4 = np.round(w4 / w4.sum(1, keepdims=True) * 255); w4[:, 0] += 255 - w4.sum(1); n = len(m.a); rec = {'n': n, 'i': int(m.f.size)}
    for name, data in (('a', q16(m.a, 3000)), ('b', q16(m.b, 3000)), ('na', q8n(m.na)), ('nb', q8n(m.nb)), ('uv', np.round(np.clip(m.uv, 0, 1.999) * 32767).astype('<u2').tobytes()), ('si', o4.astype('u1').tobytes()), ('sw', w4.astype('u1').tobytes()), ('ao', np.round(ao * 255).astype('u1').tobytes()), ('f', m.f.astype('<u2').tobytes())):
        blob += b'\0' * (-len(blob) % 4); rec[name] = len(blob); blob += data
    head['parts'][k] = rec; print(k, n, 'points', len(m.f), 'triangles', 'light', ao.min().round(2), ao.mean().round(2))
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(OUT + 'people.bin', 'wb').write(struct.pack('<4sI', b'KPL3', len(j)) + j + blob); print(len(j) + len(blob) + 8, 'bytes')
