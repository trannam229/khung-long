"""python3 plants.py [kind ...] : generates every kind + LODs -> WORK/<kind>.npz, then packs public/models/flora/flora.{bin,json}"""
import sys, pickle, glob
import numpy as np
from PIL import Image
from lib import *
import sea

R = np.random.default_rng(1)
FL = L['leaf_broad']


def cell(layer, x, y, w, h, flip=False):
    """tight texture rect (u0, v_base, u1, v_tip) and aspect of one atlas cell"""
    a = np.asarray(Image.open(f'{WORK}{layer}_c.png'))[..., 3] > 60; s = 1024
    q = a[int(y * s):int((y + h) * s), int(x * s):int((x + w) * s)]; X = np.where(q.any(0))[0]; Y = np.where(q.any(1))[0]
    # symmetric in u around the stem, base stays at the cell bottom
    m = max(w * s / 2 - X[0], X[-1] - w * s / 2) / s
    return dict(lay=L[layer], rect=(x + w / 2 - m, y + h - .002, x + w / 2 + m, y + Y[0] / s), asp=2 * m / (h - Y[0] / s))


H = .5
C = {k: cell(*v) for k, v in dict(
    bA=('leaf_broad', 0, 0, H, H), bB=('leaf_broad', H, 0, H, H), pA=('leaf_broad', 0, H, H, H), pB=('leaf_broad', H, H, H, H),
    sA=('leaf_small', 0, 0, H, H), sB=('leaf_small', H, 0, H, H), aA=('leaf_small', 0, H, H, H), aB=('leaf_small', H, H, H, H),
    con=('leaf_needle', 0, 0, H, H), sage=('leaf_needle', H, 0, H, H), dry=('leaf_ground', H, H, H, H),
    palm=('leaf_frond', 0, 0, .25, 1), tfern=('leaf_frond', .25, 0, .25, 1), cycad=('leaf_frond', H, 0, .25, 1), fern=('leaf_frond', .75, 0, .25, 1),
    gA=('leaf_ground', 0, 0, H, H), gB=('leaf_ground', H, 0, H, H), gC=('leaf_ground', 0, H, H, H)).items()}


def card(c, p, d, up, ln, segs=1, across=1, nor=None, w=1., **k):
    c = C[c]; m = blade(np.asarray(p, float), d, up, ln, ln * c['asp'] * w, c['rect'], segs, across, lay=c['lay'], **k)
    if nor is not None: m.nor[:] = unit(m.nor * .16 * np.sign(m.nor @ nor)[:, None] + nor)
    return m


# ---------------------------------------------------------------- branching trees (space colonisation)
def grow(trunks, clumps, n_att, step, infl, kill, up=.15, iters=220, wander=.12):
    """trunks: polylines (first node of each attaches to the nearest existing node); clumps: (centre, radii) ellipsoids.
    -> node positions, parent indices"""
    P, par = [], []
    for t in trunks:
        t = np.asarray(t, float); base = int(np.argmin(((np.array(P) - t[0]) ** 2).sum(1))) if P else -1
        for i, p in enumerate(t):
            if i == 0 and base >= 0: continue
            par.append(base if (i == 1 and base >= 0) or (i == 0) else len(P) - 1); P.append(p)
    vol = np.array([np.prod(r) ** .8 for _, r in clumps]); A = []
    for (c, r), k in zip(clumps, (vol / vol.sum() * n_att).astype(int)):
        v = unit(R.normal(size=(k, 3))) * (R.random((k, 1)) ** .42); A.append(np.asarray(c) + v * r)
    A = np.concatenate(A); P = list(np.array(P)); D = np.array(P); alive = np.ones(len(A), bool)
    for _ in range(iters):
        if not alive.any(): break
        a = A[alive]; d2 = ((a[:, None] - D[None]) ** 2).sum(-1); near = d2.argmin(1); dm = np.sqrt(d2[np.arange(len(a)), near]); ok = dm < infl
        if not ok.any(): infl *= 1.5; continue
        S = np.zeros_like(D); np.add.at(S, near[ok], unit(a[ok] - D[near[ok]])); g = np.unique(near[ok])
        nd = unit(unit(S[g]) + [0, up, 0] + R.normal(size=(len(g), 3)) * wander); new = D[g] + nd * step
        far = ((new[:, None] - D[None]) ** 2).sum(-1).min(1) > (step * .3) ** 2; new, g = new[far], g[far]
        if not len(new): alive[np.where(alive)[0][ok]] = False; continue
        par += g.tolist(); D = np.concatenate([D, new])
        idx = np.where(alive)[0]; alive[idx[((a[:, None] - new[None]) ** 2).sum(-1).min(1) < kill ** 2]] = False
    return D, np.array(par)


def radii(P, par, r_base, r_tip, e=2.35):
    n = len(P); w = np.zeros(n); kids = np.bincount(par[par >= 0], minlength=n); w[kids == 0] = r_tip ** e
    for i in range(n - 1, 0, -1):
        if par[i] >= 0: w[par[i]] += w[i]
    r = w ** (1 / e); s = np.clip(np.log(r / r_tip) / np.log(r[0] / r_tip), 0, 1)
    return r * np.exp(s * np.log(r_base / r[0])), kids


def limbs(P, par, r, rmin, sides, lay, every=1, tile=1.4, skip=None):
    """tubes along the thickest-child chains"""
    n = len(P); ch = [[] for _ in range(n)]
    for i, p in enumerate(par):
        if p >= 0: ch[p].append(i)
    out = []; stack = [(0, -1)]
    while stack:
        i, p = stack.pop(); line = [p, i] if p >= 0 else [i]
        while ch[i]:
            k = sorted(ch[i], key=lambda j: -r[j])
            stack += [(j, i) for j in k[1:]]
            i = k[0]; line.append(i)
        rr = r[line].copy()
        if p >= 0: rr[0] = min(rr[0], rr[1] * 1.25)
        keep = int((rr > rmin).sum())
        if keep < 2: continue
        line = line[:keep + 1]; rr = rr[:keep + 1]
        if skip and p < 0: line, rr = line[skip:], rr[skip:]
        pts = P[line]; s = sides if rr[0] > .22 else max(4, sides * 5 // 8) if rr[0] > .09 else 3
        if len(pts) > 3 and every > 1: q = np.unique(np.r_[0, np.arange(every, len(pts) - 1, every), len(pts) - 1]); pts, rr = pts[q], rr[q]
        out.append(tube(pts, rr, s, lay, tile))
    return Mesh.join(out)


def canopy(P, par, r, clumps, cells, size, thr, density, k_up=.35, flat=0., droop=.35, seed=3, segs=1, ao_lo=.3, face=.5):
    """leaf-cluster cards on thin twigs, with crown-shaped normals and depth darkening"""
    g = np.random.default_rng(seed); cc = np.array([c for c, _ in clumps], float); cr = np.array([q for _, q in clumps], float); out = []
    cen = np.average(cc, axis=0)
    for i in np.where(r < thr)[0]:
        kids = (par == i).sum(); n = density * (1. if kids else 1.6)
        for _ in range(int(n + g.random())):
            p = P[i] + g.normal(size=3) * size * .12; T = unit(P[i] - P[par[i]]); q = (p - cc) / cr; m = np.linalg.norm(q, axis=1); j = m.argmin()
            o = unit(unit(q[j] / cr[j]) * .7 + unit(p - cen) * .3); d = unit(T * .6 + o * .75 + g.normal(size=3) * .45 + [0, -.1, 0])
            if flat: d = unit(d * [1, 1 - flat, 1])
            up = unit(o * face + UP * (1 - face) + g.normal(size=3) * .45)
            if flat: up = unit(UP + g.normal(size=3) * .3)
            low = np.clip((p[1] - (cc[j, 1] - cr[j, 1])) / (2 * cr[j, 1]), 0, 1)
            ao = np.clip(ao_lo + (1 - ao_lo) * np.clip(m[j] * 1.05, 0, 1) ** 2.2 * (.55 + .45 * low), 0, 1)
            t = .53 + .08 * np.sin(j * 7.3) + g.normal() * .04
            c = card(cells[g.integers(len(cells))], p - d * size * .15, d, up, size * g.uniform(.75, 1.2), segs, 1, unit(o * (1 - k_up) + UP * k_up), droop=droop * g.random(), col=(ao, t, 1, 0)); c.col[:, 2] = .5 + .5 * c.col[:, 2]
            out.append(c)
    return Mesh.join(out)


def thin(m, keep, scale, seed=0):
    """LOD: keep a fraction of the 4-vertex cards and enlarge them around their centre"""
    q = m.pos.reshape(-1, 4, 3); g = np.random.default_rng(seed); s = np.sort(g.permutation(len(q))[:int(len(q) * keep)]); c = q[s].mean(1, keepdims=True)
    pick = lambda a: a.reshape(len(q), 4, -1)[s].reshape(-1, a.shape[-1])
    idx = (np.array([[0, 1, 3], [0, 3, 2]])[None] + np.arange(len(s))[:, None, None] * 4).reshape(-1, 3)
    return Mesh(((q[s] - c) * scale + c).reshape(-1, 3), pick(m.nor), pick(m.uv), idx, pick(m.col), pick(m.lay[:, None]).ravel())


def buttress(P0, r, h, n, spread, seed=0, sides=26, segs=9, lay=0, sharp=5):
    """trunk base with plank buttresses: radius lobes that sink into a round trunk at height h"""
    g = np.random.default_rng(seed); th0 = np.arange(n) / n * 2 * np.pi + g.uniform(-.3, .3, n); hh = g.uniform(.65, 1.1, n); sp = g.uniform(.7, 1.15, n)
    y = np.concatenate([[-.6], np.linspace(0, 1, segs) ** 1.5 * h]); pts = np.array([np.interp(max(v, 0), P0[:, 1], P0[:, i]) for v in y for i in (0, 2)]).reshape(-1, 2)
    P = np.stack([pts[:, 0], y, pts[:, 1]], 1)
    def wob(k, th):
        t = np.clip(y[k.ravel()] / h, 0, 1)[:, None]; w = np.ones((len(y), th.shape[1]))
        for a, hi, s in zip(th0, hh, sp):
            f = np.clip(1 - t / hi, 0, 1); w += spread * s * f ** 2.1 * np.exp(sharp * (1 + 2 * f) * (np.cos(th - a) - 1))
        return w + .1 * np.exp(-t * 3)
    # frames of tube(): theta measured from cross(T, z-ish), consistent for a vertical trunk
    m = tube(P, r, sides, lay, 1.4, wob=wob); f = np.clip(1 - np.repeat(np.clip(y / h, 0, 1), sides + 1), 0, 1); m.col[:, 0] = 1 - .25 * f
    return m


def ell(c, r): return (np.array(c, float), np.array(r if np.ndim(r) else [r] * 3, float))


def tree(trunks, clumps, r_base, cells, size, natt, step, kill, density, thr=.05, r_tip=.018, tile=1.4, lay=0, butt=None, rmin=(.03, .07), l1=(.34, 1.62), extra=None, sides=12, cut=0, **k):
    P, par = grow(trunks, clumps, natt, step, step * 6, kill, up=k.pop('up', .12)); r, _ = radii(P, par, r_base, r_tip)
    leaves = canopy(P, par, r, clumps, cells, size, thr, density, **k); base = []; b1 = []
    if butt:
        T0 = np.asarray(trunks[0]); base = [buttress(T0, r[cut] * 1.02, T0[cut][1] + .25, **butt)]; b1 = [buttress(T0, r[cut] * 1.02, T0[cut][1] + .25, **{**butt, 'sides': 14, 'segs': 5})]
    e0, e1 = extra(P, par, r) if extra else ([], [])
    L0 = Mesh.join([limbs(P, par, r, rmin[0], sides, lay, 1, tile, cut)] + base + e0 + [leaves]); L1 = Mesh.join([limbs(P, par, r, rmin[1], 7, lay, 3, tile, cut)] + b1 + e1 + [thin(leaves, *l1)])
    print('   nodes', len(P), 'cards', len(leaves.pos) // 4); return [L0, L1]


def wobble_line(a, b, n, amp, seed=0):
    g = np.random.default_rng(seed); t = np.linspace(0, 1, n)[:, None]; w = np.zeros((n, 3))
    for f in (1, 2, 3): w += np.sin(t * np.pi * f + g.uniform(0, 6.28, 3)) * g.normal(size=3) * amp / f
    w -= w[0]; return np.asarray(a) + (np.asarray(b, float) - a) * t + w * [1, .2, 1]


def strand(p, ln, c, seed, w=1., segs=5):
    """hanging leafy vine, two crossed strips. rect is horizontal in the atlas (u along the length)"""
    g = np.random.default_rng(seed); lay = L['leaf_needle']; v0, v1 = (.5, .75) if c == 0 else (.75, 1.); out = []; rep = max(1, round(ln / 2.4)); wd = ln / rep * .27 * w; a = g.uniform(0, 3.14)
    f0 = p + np.array([np.sin(a), 0, np.cos(a)]) * .12; sw = g.normal(size=2) * .06 * ln
    path = np.array([f0 + np.array([np.sin(t * ln * 1.3 + a) * .1 + sw[0] * t * (1 - t) * 4, -t * ln, np.cos(t * ln * 1.1 + a) * .1 + sw[1] * t * (1 - t) * 4]) for t in np.linspace(0, 1, segs + 1)])
    for b in (a, a + 1.57):
        s = np.array([np.cos(b), 0, np.sin(b)]); n = np.array([-s[2], .25, s[0]]); t = np.linspace(0, 1, segs + 1)
        wt = (wd / 2 * (1.15 - .75 * t ** 2 + .22 * np.sin(t * ln * 2.3 + a * 3)))[:, None]; pos = np.stack([path - s * wt, path + s * wt], 1).reshape(-1, 3); uv = np.stack([np.repeat(t, 2) * rep + .01 * (rep == 1), np.tile([v0 + .01, v1 - .01], segs + 1)], 1)
        out.append(Mesh(pos, np.tile(unit(n), (len(pos), 1)), uv, grid(1, segs), np.stack([np.repeat(.6 + .4 * t, 2), np.full(len(pos), .5 + g.normal() * .08), np.repeat(.4 + .6 * t, 2), np.zeros(len(pos))], 1), lay))
    return Mesh.join(out)


def liana(a, b, sag, r, seed, sides=5, n=12):
    P = wobble_line(a, b, n, .3, seed); P[:, 1] -= np.sin(np.linspace(0, np.pi, n)) * sag; return tube(P, r, sides, L['bark'], .7)


# ---------------------------------------------------------------- kinds
def tree_jungle_a():
    T = wobble_line([0, 0, 0], [.6, 19, -.4], 24, .22, 2); cl = [ell([.6, 24.5, -.4], [4.2, 3.4, 4.2])]
    for i in range(9): a = i * .698 + .2; q = 5.9 + 1.5 * np.sin(i * 2.6); cl.append(ell([.6 + np.cos(a) * q, 21.8 + 2.1 * np.sin(i * 1.9), -.4 + np.sin(a) * q], [3. + .5 * np.sin(i * 3.1), 1.75 + .3 * np.sin(i * 4.), 3.]))
    cl += [ell([3.4, 17.2, 1.5], [1.9, 1.1, 1.8]), ell([-2.9, 16.4, -1.9], [1.8, 1., 1.8])]
    ex = lambda P, par, r: ([liana([.5, 16.5, .4], [1.7, -.2, 1.5], -.4, .05, 4), liana([.5, 15.6, .4], [-1.5, 6, 1.2], .8, .035, 5)] + [strand(T[k] + [.35 * np.cos(k * 2.1), 0, .35 * np.sin(k * 2.1)], 3.2, k % 2, k) for k in (12, 14, 16, 18, 20)], [strand(T[k] + [.35 * np.cos(k * 2.1), 0, .35 * np.sin(k * 2.1)], 3.2, k % 2, k, 1.2, 2) for k in (12, 16, 20)])
    return tree([T], cl, .62, ['bA', 'bB', 'bA', 'pB'], 1.62, 2600, .53, .74, 1.9, thr=.05, butt=dict(n=6, spread=2.9, seed=3), cut=6, extra=ex)


def tree_jungle_b():
    T = wobble_line([0, 0, 0], [-.5, 6.5, .3], 11, .3, 5); tr = [T, wobble_line(T[-2], [3.4, 11, 1.6], 8, .2, 6), wobble_line(T[-1], [-3.6, 11.4, -.8], 8, .2, 7), wobble_line(T[-1], [.4, 12.5, -3], 8, .2, 8)]
    cl = [ell([3.9, 13, 2], [3.6, 2.9, 3.4]), ell([-4.2, 13.2, -1], [3.7, 3, 3.5]), ell([.4, 14.8, -3.4], [3.4, 2.9, 3.3]), ell([-.6, 15.6, 1.6], [3.4, 2.6, 3.3]), ell([.8, 11.3, 4.3], [2.6, 1.9, 2.4]), ell([-3.1, 10.8, 3.2], [2.4, 1.8, 2.3]), ell([5, 10.5, -1.8], [2.3, 1.7, 2.2])]
    def ex(P, par, r):
        g = np.random.default_rng(4); big = np.where((r > .05) & (r < .16) & (P[:, 1] > 8))[0]; pick = big[g.permutation(len(big))[:9]]; e = [strand(P[i], g.uniform(2.6, 5), int(g.integers(2)), int(i)) for i in pick]
        # bird's-nest epiphytes in the fork
        ep = [card('fern', T[-1] + [0, .1, 0] - (0, 0, 0), [np.cos(a), .9, np.sin(a)], UP, 1.15, 3, 1, droop=1.3, taper=[.6, 1, 1, .5], col=(.85, .55, .6, 0)) for a in np.arange(11) * .571]
        return e + ep + [liana(P[big[3]], P[big[3]] * [.8, 0, .8] + [.4, -.2, .5], 0, .045, 9)], [strand(P[i], 3.6, 0, int(i), 1.2, 2) for i in pick[:5]]
    return tree(tr, cl, .5, ['pA', 'pB', 'pA', 'bB'], 1.5, 2800, .46, .66, 1.75, thr=.05, butt=dict(n=5, spread=1.3, seed=8, sides=22, segs=6, sharp=3.5), cut=4, extra=ex)


def banyan():
    g = np.random.default_rng(12); T = wobble_line([0, 0, 0], [.2, 5.2, 0], 9, .15, 1); tr = [T]
    for i in range(7): a = i * .9 + .3; q = 6.5 + 1.8 * np.sin(i * 2.2); tr.append(wobble_line(T[-1 - i % 3], [np.cos(a) * q, 8.6 + np.sin(i * 1.7), np.sin(a) * q], 13, .35, 20 + i))
    cl = [ell([0, 13.2, 0], [5, 2.8, 5])]
    for i in range(9): a = i * .698; q = 7.6 + .9 * np.sin(i * 2.4); cl.append(ell([np.cos(a) * q, 10.6 + .9 * np.sin(i * 1.9), np.sin(a) * q], [4.3, 2.5, 4.3]))
    def ex(P, par, r):
        e, f = [], []
        for i in range(10):  # fused strangler stems around the core
            a = i * .628 + g.uniform(-.2, .2); y1 = g.uniform(3.5, 6); n = 8; t = np.linspace(0, 1, n); q = .62 + .75 * (1 - t) ** 3 + .1 * np.sin(t * 6 + i); tw = a + t * g.uniform(-.7, .7)
            S = np.stack([np.cos(tw) * q, -.4 + t * y1, np.sin(tw) * q], 1); rr = g.uniform(.16, .34) * (1.25 - .45 * t); e.append(tube(S, rr, 7, 0, 1.4)); f.append(tube(S[::3], rr[::3], 5, 0, 1.4))
        cand = np.where((r > .06) & (P[:, 1] > 5.5) & (np.hypot(P[:, 0], P[:, 2]) > 2.2))[0]; used = []
        for i in cand[g.permutation(len(cand))]:
            p = P[i]
            if len(used) >= 40: break
            if used and min(np.hypot(*(p - u)[[0, 2]]) for u in used) < .95: continue
            used.append(p); big = len(used) <= 14; k = 7; t = np.linspace(0, 1, k); rr = g.uniform(.07, .24) if big else g.uniform(.02, .04); end = -.3 if big else p[1] * g.uniform(.2, .6)
            lean = g.normal(size=2) * .45 * big; S = np.stack([p[0] + .2 * np.sin(t * 5 + i) * t + lean[0] * t ** 2, p[1] + (end - p[1]) * t, p[2] + .2 * np.cos(t * 4 + i) * t + lean[1] * t ** 2], 1); prof = rr * (1 + .5 * (1 - t) ** 4 + (1.3 * t ** 9 if big else -.6 * t)); e.append(tube(S, prof, 7 if big else 4, 0, 1.2))
            if big: f.append(tube(S[::2], prof[::2], 4, 0, 1.2))
            if big: # companion rootlets twisting around the pillar
                for b in range(2 if len(used) < 9 else 1):
                    ph = b * 2.1 + i; tw = 3.5 + b * 1.7; q2 = rr * (1.05 + .5 * (1 - t)); e.append(tube(S + np.stack([np.cos(t * tw + ph) * q2, 0 * t, np.sin(t * tw + ph) * q2], 1), rr * (.62 - .14 * b) * (1 + .5 * t ** 6), 4, 0, 1.))
        pick = cand[g.permutation(len(cand))[:7]]; e += [strand(P[i], g.uniform(2, 3.6), 1, int(i)) for i in pick]
        for i in range(9): # surface roots snaking away from the base
            a = i * .7 + .2; q = np.linspace(.7, g.uniform(3, 4.6), 8); w = a + .25 * np.sin(q * 1.6 + i); e.append(tube(np.stack([np.cos(w) * q, .24 - .3 * ((q - .7) / 3.6) + .06 * np.sin(q * 3), np.sin(w) * q], 1), .26 * (1.1 - (q - .7) / 4.4), 6, 0, 1.2))
        return e, f
    return tree(tr, cl, .85, ['sA', 'sB'], 1.7, 2500, .64, .95, 1.4, thr=.055, extra=ex, sides=8, l1=(.36, 1.68), rmin=(.055, .1))


def bez(P, n): return spline(np.asarray(P, float), n)


def banyan_arch():
    """Old giant beside the path: many fused stems, limbs that leave the trunk high enough to roof a 9 m lane, root fringe under the crown. Low bark stays inside r = 3.4."""
    g = np.random.default_rng(31); T = wobble_line([0, 0, 0], [.2, 8, 0], 12, .12, 1); tr = [T]; cl = [ell([0, 20.2, 0], [6, 2.6, 6])]
    for i in range(9):
        a = i * .698 + g.uniform(-.12, .12); q = 11 + 1.6 * np.sin(i * 2.2); y = 14 + .7 * np.sin(i * 1.7); o = np.array([np.cos(a), 0, np.sin(a)]); L_ = bez([T[-1 - i % 4], o * 2.6 + UP * 10.9, o * 6 + UP * 13.1 + g.normal(size=3) * .3, o * q + UP * y], 18); tr.append(L_ + np.sin(np.linspace(0, 9, 18) + i)[:, None] * np.cross(UP, o) * np.linspace(0, .3, 18)[:, None])
    for i in range(9): a = i * .698 + .1; q = 11.6 + 1.5 * np.sin(i * 2.4); cl.append(ell([np.cos(a) * q, 15.6 + .7 * np.sin(i * 1.9), np.sin(a) * q], [4.7, 2., 4.7]))
    for i in range(6): a = i * 1.047 + .5; q = 6.2; cl.append(ell([np.cos(a) * q, 17.7 + .6 * np.sin(i * 2.9), np.sin(a) * q], [4.4, 2.1, 4.4]))
    def ex(P, par, r):
        e, f = [], []
        for i in range(17):  # fused strangler stems, some split off low and lean out
            a = i * .37 + g.uniform(-.12, .12); y1 = g.uniform(5.5, 10); n = 10; t = np.linspace(0, 1, n); q = 1.15 + .3 * (i % 3) + 1.1 * (1 - t) ** 4 + .14 * np.sin(t * 7 + i); q *= 1 - .45 * t ** 3; tw = a + t * g.uniform(-.8, .8)
            S = np.stack([np.cos(tw) * q, -.5 + t * y1, np.sin(tw) * q], 1); rr = g.uniform(.2, .46) * (1.35 - .5 * t); e.append(tube(S, rr, 8, 0, 1.4)); f.append(tube(S[::3], rr[::3], 5, 0, 1.4))
        for i in range(11):  # pillar roots from the limbs close around the trunk
            a = i * .571 + g.uniform(-.2, .2); q = g.uniform(2.3, 3.1); y1 = 10.4 + g.uniform(-.4, .3); t = np.linspace(0, 1, 8); rr = g.uniform(.08, .2); S = np.stack([np.cos(a) * q + .16 * np.sin(t * 5 + i), y1 - t * (y1 + .3), np.sin(a) * q + .16 * np.cos(t * 4 + i)], 1); prof = rr * (1 + .8 * (1 - t) ** 4 + .7 * t ** 9)
            e.append(tube(S, prof, 6, 0, 1.2)); f.append(tube(S[::2], prof[::2], 4, 0, 1.2)); ph = i * 1.3; e.append(tube(S + np.stack([np.cos(t * 5 + ph) * rr * 1.2, 0 * t, np.sin(t * 5 + ph) * rr * 1.2], 1), rr * .5, 4, 0, 1.))
        for i in range(9):  # roots over the ground
            a = i * .7 + .2; q = np.linspace(1.1, g.uniform(2.9, 3.3), 7); w = a + .2 * np.sin(q * 2 + i); e.append(tube(np.stack([np.cos(w) * q, .75 - .85 * ((q - 1.1) / 2.2) ** .6 + .05 * np.sin(q * 3), np.sin(w) * q], 1), .4 * (1.1 - (q - 1.1) / 3.2), 7, 0, 1.2))
        cand = np.where((P[:, 1] > 12.6) & (np.hypot(P[:, 0], P[:, 2]) > 4))[0]
        for k, i in enumerate(cand[g.permutation(len(cand))[:95]]):  # fringe of young aerial roots, never below 10 m
            p = P[i]; b = max(10., p[1] - g.uniform(1.4, 5)); t = np.linspace(0, 1, 4); S = np.stack([p[0] + .12 * np.sin(t * 4 + i), p[1] + (b - p[1]) * t, p[2] + .12 * np.cos(t * 3 + i)], 1); m = tube(S, g.uniform(.02, .042) * (1.2 - .7 * t), 3, 0, 1.); m.col[:, 2] = np.repeat(t, 4) * .5; e.append(m)
            if k % 3 == 0: f.append(tube(S[[0, 3]], [.045, .025], 3, 0, 1.))
        pick = cand[g.permutation(len(cand))[:12]]; e += [strand(P[i], min(P[i][1] - 10, g.uniform(2, 3.6)), 1, int(i)) for i in pick]
        return e, f
    return tree(tr, cl, 1.35, ['sA', 'sB'], 2.05, 2500, .8, 1.15, 1.45, thr=.06, extra=ex, sides=9, l1=(.36, 1.68), rmin=(.055, .11), r_tip=.02)


def aerial():
    """Curtain of aerial roots, 13 m from the crown to the ground: a cloud of thin strands of all lengths and a few that took root."""
    g = np.random.default_rng(77); top = 13.; e, f = [], []
    tuft = [(g.uniform(-2.1, 2.1), g.uniform(-1.1, 1.1), g.uniform(5, 12)) for _ in range(9)]
    for i in range(58):  # hang in tufts of unequal length
        tx, tz, tl = tuft[i % 9]; x, z = tx + g.normal() * .22, tz + g.normal() * .22; big = i < 4; b = -.3 if big else top - max(3, tl * g.uniform(.55, 1.05)); n = 8 if big else 6; t = np.linspace(0, 1, n); am = .2 if big else g.uniform(.08, .24)
        S = np.stack([x + am * np.sin(t * 5 + i) * (t + .2), top + (b - top) * t, z + am * np.cos(t * 4 + i * 2) * (t + .2)], 1); rr = g.uniform(.06, .13) if big else g.uniform(.012, .034); prof = rr * (1 + .4 * (1 - t) ** 3 + (1.5 * t ** 8 if big else -.5 * t))
        m = tube(S, prof, 6 if big else 3, 0, 1.); m.col[:, 2] = 0 if big else np.repeat(t, 4) * .6; e.append(m)
        if big: e.append(tube(S + np.stack([np.cos(t * 6 + i) * rr * 1.2, 0 * t, np.sin(t * 6 + i) * rr * 1.2], 1), rr * .45, 4, 0, 1.))
        elif i % 2: # fibrous end
            for k in range(2): p = S[-1]; q2 = g.normal(size=2) * .16; m = tube([S[-2], p + [q2[0], -g.uniform(.2, .8), q2[1]]], [rr * .5, rr * .25], 3, 0, 1.); m.col[:, 2] = .4; e.append(m)
        if big or i % 3 == 0: f.append(tube(S[[0, n // 2, n - 1]], (prof if big else prof * 1.5)[[0, n // 2, n - 1]], 4 if big else 3, 0, 1.))
    return [Mesh.join(e), Mesh.join(f)]


def snake_root():
    """Low roots that creep out of the soil along +x, at most 0.27 m high: flat enough to run over."""
    g = np.random.default_rng(9); e, f = [], []
    def one(p, a, ln, r0, dep):
        n = 9; t = np.linspace(0, 1, n); w = a + .3 * np.sin(t * 5 + g.uniform(0, 6)) * (.3 + t); d = np.stack([np.cos(w), 0 * t, np.sin(w)], 1) * ln / (n - 1); P = np.asarray(p, float) + np.cumsum(d, 0) - d[0]; rr = r0 * (1.05 - .8 * t); P[:, 1] = .24 - rr - .24 * t ** 2.5 + .03 * np.sin(t * 9 + r0 * 50) - .02
        e.append(tube(P, rr, 6 if r0 > .1 else 4, 0, .9)); (f.append(tube(P[::2], rr[::2], 4, 0, .9)) if r0 > .07 else 0)
        if dep:
            for k in ((3, 5) if dep > 1 else (4,)): one(P[k], w[k] + g.choice([-1, 1]) * g.uniform(.3, .6), ln * .5, rr[k] * .7, dep - 1)
    for i in range(5): one([-3, 0, (i - 2) * .55], (i - 2) * .13, g.uniform(3.8, 5.2), g.uniform(.16, .25), 2)
    return [Mesh.join(e), Mesh.join(f)]


def acacia():
    T = wobble_line([0, -.3, 0], [.3, 2.6, .2], 6, .12, 3); tr = [T]
    for i in range(5): a = i * 1.257 + .4; tr.append(wobble_line(T[-1 - i % 2], [np.cos(a) * 2.7, 6 + .5 * np.sin(i * 2), np.sin(a) * 2.7], 8, .22, 30 + i))
    # stacked, slightly domed pads of different width and height with gaps between them
    g = np.random.default_rng(8); cl = [ell([.2, 8.6, -.1], [2.3, .7, 2.3]), ell([-1.9, 8.1, 1.4], [1.7, .55, 1.6]), ell([1.8, 8.2, 1.2], [1.6, .55, 1.6]), ell([-4.9, 6.2, 1.8], [1.4, .42, 1.3]), ell([4.1, 5.9, -2.6], [1.3, .42, 1.3]), ell([.8, 6.3, 4.4], [1.2, .4, 1.2])]
    cl += [ell([np.cos(i * .79) * (3.5 + g.uniform(-.5, 1.3)), 7.3 + g.uniform(-.5, .6), np.sin(i * .79) * (3.5 + g.uniform(-.5, 1.3))], [g.uniform(1.4, 2.2), g.uniform(.45, .7), g.uniform(1.4, 2.2)]) for i in range(8)]
    return tree(tr, cl, .29, ['aA', 'aB'], .68, 3400, .3, .4, 2.3, thr=.034, r_tip=.011, flat=.45, k_up=.7, droop=.25, rmin=(.016, .04), sides=9, tile=1.1, ao_lo=.38, l1=(.4, 1.5))


def conifer():
    g = np.random.default_rng(6); Ht = 29.; T = wobble_line([0, -.5, 0], [.3, Ht, .2], 20, .1, 9); rr = np.interp(np.linspace(0, 1, 20), [0, .06, .8, 1], [.62, .46, .2, .03]); W = [tube(T, rr, 12, 0, 1.4)]; W1 = [tube(T[::3], rr[::3], 6, 0, 1.4)]; F = []
    y = 8.; ring = 0
    while y < Ht - .4:
        t = (y - 8) / (Ht - 8); n = 6; ln = np.interp(t, [0, .12, .5, .8, .93, 1], [3.4, 4.9, 4.1, 2.6, 1.3, .35]); c = np.array([np.interp(y, T[:, 1], T[:, i]) for i in range(3)])
        for i in range(n):
            a = i / n * 6.283 + ring * 2.4 + g.normal() * .12; o = np.array([np.cos(a), 0, np.sin(a)]); l_ = ln * g.uniform(.8, 1.1); rise = np.interp(t, [0, .5, 1], [-.22, .05, .75])
            q = np.linspace(0, 1, 6)[:, None]; P = c + o * q * l_ + UP * (l_ * (rise * q + .28 * q ** 3 - .1 * np.sin(q * 3.14))); W.append(tube(P, np.linspace(.075, .02, 6) * (1.1 - .5 * t), 3, 0, 1.)); 
            if ring % 2 == 0: W1.append(tube(P[[0, 5]], [.07, .03], 3, 0, 1.))
            side = np.cross(UP, o); ao = lambda u: .35 + .65 * u
            for j, u in enumerate([.4, .56, .72, .86, 1.]):
                p = c + o * u * l_ + UP * (l_ * (rise * u + .28 * u ** 3 - .1 * np.sin(u * 3.14)))
                for s in ((1, -1) if u < 1 else (0,)):
                    d = unit(o * .75 + side * s * .8 + UP * (.25 + .5 * u + g.normal() * .15)); F.append(card('con', p - d * .1, d, unit(UP + g.normal(size=3) * .35 + o * -.2), 1.5 * g.uniform(.8, 1.15) * np.interp(t, [0, .75, 1], [1, .85, .42]), 1, 1, unit(o * .55 + UP * .6), w=1.15, col=(ao(u), .5 + g.normal() * .06, .6, 0)))
        y += np.interp(t, [0, 1], [1.12, .55]); ring += 1
    F = Mesh.join(F); return [Mesh.join(W + [F]), Mesh.join(W1 + [thin(F, .42, 1.55)])]


def crown_fronds(top, n, c, ln, a0, a1, droop, seed, segs=6, fold=.35, across=1, tint=.5, w=1., aolo=.45, golden=2.39996):
    """n fronds spiralling from horizontal/hanging (a0, outer, old) to erect (a1, inner, young) elevation in radians"""
    g = np.random.default_rng(seed); out = []
    for i in range(n):
        t = i / max(1, n - 1); el = a0 + (a1 - a0) * t ** .8 + g.normal() * .07; a = i * golden + g.normal() * .1; o = np.array([np.cos(a), 0, np.sin(a)]); d = o * np.cos(el) + UP * np.sin(el)
        m = card(c, top + o * .06, d, UP * np.cos(el) - o * np.sin(el) if el < 1.4 else -o, ln * g.uniform(.88, 1.08) * (1 - .25 * t ** 3), segs, across, droop=droop * g.uniform(.75, 1.2), fold=fold, w=w, roll=g.normal() * .18, col=(1, tint + .07 * g.normal() + .12 * t, .8, 0))
        u = np.repeat(np.linspace(0, 1, segs + 1), len(m.pos) // (segs + 1)); m.col[:, 0] = aolo + (1 - aolo) * np.clip(u * 2, 0, 1) * (.7 + .3 * t); m.nor = unit(m.nor + UP * .5); out.append(m)
    return Mesh.join(out)


def palm():
    P = wobble_line([0, -.4, 0], [1.5, 10.6, .5], 18, .1, 4); P[:, 0] += .55 * np.sin(np.linspace(0, 3.14, 18)); t = np.linspace(0, 1, 18); r = .17 + .15 * np.exp(-t * 14) - .05 * t; top = P[-1]
    def mk(sd, sg, nf, fo):
        q = [tube(P[:: (1 if sg > 3 else 3)], r[:: (1 if sg > 3 else 3)], sd, L['bark_palm'], .9), tube([top - [0, .1, 0], top + [.02, .5, 0], top + [.03, 1., 0]], [.15, .13, .05], sd, L['bark_palm'], .9, col=(.9, .7, 0, 0))]
        q.append(crown_fronds(top + [0, .75, 0], nf, 'palm', 5., -.5, 1.3, 1.55, 5, sg, fo, w=1.35)); q.append(crown_fronds(top + [0, .45, 0], 5, 'palm', 3.3, -1.0, -1.25, .5, 8, max(2, sg // 2), fo, tint=.06, w=1.1)); return q
    nuts = [ico(top + [np.cos(a) * .27, .33 + .08 * np.sin(a * 3), np.sin(a) * .27], .13, 7, 5, L['bark_palm'], (.8, .85, 0, 0)) for a in np.arange(7) * .9]
    return [Mesh.join(mk(11, 7, 32, .4) + nuts), Mesh.join(mk(6, 3, 23, .4))]


def ico(c, r, nu, nv, lay, col, sy=1.):
    v = np.linspace(-1.5, 1.5, nv + 1); P = np.stack([np.full(nv + 1, c[0]), c[1] + np.sin(v) * r * sy, np.full(nv + 1, c[2])], 1); return tube(P, np.cos(v) * r, nu, lay, .5, col=col)


def tree_fern():
    P = wobble_line([0, -.3, 0], [.25, 4.3, -.15], 12, .08, 2); t = np.linspace(0, 1, 12); r = .15 + .17 * np.exp(-t * 5) + .03 * t ** 4; top = P[-1]; g = np.random.default_rng(3)
    crz = []
    for i in range(4): # young curled croziers
        a = i * 1.6; o = np.array([np.cos(a), 0, np.sin(a)]); th = np.linspace(0, 6.5, 13); q = .15 * np.exp(-th * .17); base = top + [0, .1, 0]; up = [base, base + o * .08 + UP * .4]; cn = base + o * .12 + UP * .62
        crz.append(tube(np.array(up + [cn + (o * np.sin(h + 3.14) + UP * -np.cos(h + 3.14) * -1) * v for h, v in zip(th[2:], q[2:])]), np.linspace(.03, .012, 13), 4, L['bark_fiber'], .5, col=(.9, .75, 0, 0)))
    def mk(sd, sg, nf, k): return [tube(P[::k], r[::k], sd, L['bark_fiber'], .8), crown_fronds(top + [0, .06, 0], nf, 'tfern', 3.1, .02, 1.15, 1.15, 5, sg, .22, w=1.25), crown_fronds(top + [0, -.05, 0], 7 if sg > 3 else 4, 'tfern', 2.1, -1.0, -1.3, .35, 8, 2, .2, tint=.0, w=.8)]
    return [Mesh.join(mk(12, 7, 22, 1) + crz), Mesh.join(mk(6, 3, 18, 3))]


def cycad():
    P = wobble_line([0, -.25, 0], [.08, 1.05, 0], 6, .03, 2); top = P[-1]
    def mk(sd, sg, nf): return [tube(P, [.3, .29, .27, .27, .25, .17], sd, L['bark_fiber'], .55), crown_fronds(top + [0, .02, 0], nf, 'cycad', 1.9, -.25, 1.2, .75, 5, sg, .5, w=1.35)]
    cone = tube([top + [0, .0, 0], top + [0, .15, 0], top + [.01, .4, 0], top + [.01, .6, 0], top + [.01, .68, 0]], [.09, .13, .12, .07, .01], 9, L['bark_fiber'], .35, col=(1, .8, 0, 0))
    return [Mesh.join(mk(13, 5, 38) + [cone]), Mesh.join(mk(6, 2, 26))]


def fern():
    def mk(n, sg, a): return crown_fronds(np.array([0, .02, 0]), n, 'fern', 1.15, .32, 1.35, 1.25, 5, sg, .22, a, w=1.3, aolo=.35)
    return [mk(19, 6, 1), mk(13, 2, 1)]


BIG = {  # leaf rects inside the leaf_big layer (2x2 of 512): (u_base, v_base, u_tip, v_tip, half width, aspect)
    'anth': [(31, 590, 475, 560, 82), (318, 100, 653, 85, 70)], 'cala': [(158, 275, 158, 20, 132), (445, 285, 440, 22, 142)], 'palm': [(458, 300, 458, 25, 134), (466, 592, 466, 300, 134)]}


def big(kind, i, p, d, up, ln, segs=4, **k):
    ox, oy = dict(anth=(0, 0), cala=(H, 0), palm=(0, H))[kind]; a = BIG[kind][i % 2]; b, t = np.array(a[:2]) / 660, np.array(a[2:4]) / 660; w = a[4] / 660; ax = t - b; l_ = np.linalg.norm(ax); n = np.array([-ax[1], ax[0]]) / l_
    m = blade(np.asarray(p, float), d, up, ln, ln * 2 * w / l_, (0, 0, 1, 1), segs, 1, lay=L['leaf_big'], **k); m.uv = (b + ax * m.uv[:, 1:] + n * w * (m.uv[:, :1] * 2 - 1)) * H + [ox, oy]; return m


def broadleaf():
    def mk(lod):
        g = np.random.default_rng(21); out = []; sg = 4 if lod == 0 else 2; st = 1 if lod == 0 else 2
        def stalk(a, b, r):
            if lod == 0: out.append(tube(spline([a, (np.asarray(a) + b) / 2 + [0, .06, 0], b], 4), r, 3, L['bark_palm'], .5, col=(.6, .95, .3, 0)))
        for i in range(0, 17, st):  # anthurium: big glossy leaves
            a = i * 2.4; o = np.array([np.cos(a), 0, np.sin(a)]); el = .35 + .9 * i / 17; ln = g.uniform(.55, .8); s = o * .12 + UP * .05; e = s + (o * np.cos(el) + UP * np.sin(el)) * g.uniform(.25, .5); stalk(s * [1, 0, 1], e, .009)
            out.append(big('anth', i, e, o * np.cos(el * .8) + UP * np.sin(el * .8), UP, ln, sg, droop=g.uniform(.7, 1.3), fold=.22, col=(.5 + .5 * i / 17, .5 + g.normal() * .08, .5, 0)))
        for c, n, h in (([.75, 0, .35], 11, .42), ([-.55, 0, .7], 8, .34)):  # calathea clumps
            for i in range(0, n, st):
                a = i * 2.4 + 1; o = np.array([np.cos(a), 0, np.sin(a)]); q = np.sqrt((i + .5) / n); e = np.array(c) + o * .28 * q + UP * h * (1.25 - .6 * q); stalk(np.array(c) + o * .04, e, .005)
                out.append(big('cala', i, e - o * .05, unit(o + UP * (.55 - .5 * q)), UP, g.uniform(.27, .38), max(2, sg - 1), droop=.7, fold=.12, col=(.95 - .3 * (1 - q), .52 + g.normal() * .06, .4, 0)))
        S = wobble_line([-.35, 0, -.5], [-.45, 1.25, -.62], 5, .05, 6)
        if lod == 0: out.append(tube(S, [.028, .024, .02, .016, .01], 5, 0, .8))
        for i in range(0, 13, st):  # pachira sapling
            p = S[2 + i % 3]; a = i * 2.4; o = np.array([np.cos(a), 0, np.sin(a)]); e = p + o * g.uniform(.2, .45) + UP * g.uniform(.05, .3); stalk(p, e, .005); d = unit(o + UP * g.uniform(-.2, .15)); ln = g.uniform(.38, .55)
            out.append(big('palm', i, e - d * ln * .4, d, UP, ln, 3, droop=.6, fold=.1, col=(.8 + .2 * (i > 6), .5 + g.normal() * .08, .6, 0)))
        return Mesh.join(out)
    return [mk(0), mk(1)]


def bush(cells, n, h, spread, size, seed, tint=.5, stems=6, ao=.4):
    def mk(k, sg, big_, st):
        g = np.random.default_rng(seed); out = []
        for i in range(stems if st else 0):
            a = i * 2.4; out.append(tube(spline([(0, -.05, 0), (np.cos(a) * spread * .35, h * .4, np.sin(a) * spread * .35), (np.cos(a) * spread * .6, h * .5, np.sin(a) * spread * .6)], 5), np.linspace(.022, .008, 5), 4, 0, .6))
        for i in range(n):
            a = i * 2.39996; t = (i + .5) / n; el = np.arccos(1 - t * 1.05 if t < .95 else 0); o = np.array([np.cos(a) * np.sin(el), np.cos(el), np.sin(a) * np.sin(el)]); q = g.uniform(.45, .8) * (1 + .22 * np.sin(a * 2 + seed) + .15 * np.sin(a * 3.1)); p = o * [spread, h * .8, spread] * q * .75 + [0, .08, 0]; d = unit(o + UP * .35 + g.normal(size=3) * .25)
            c = card(cells[g.integers(len(cells))], p - d * size * .25, d, unit(UP * .6 + o * .5 + g.normal(size=3) * .5), size * g.uniform(.8, 1.15) * big_, sg, 1, unit(o + UP * .5), droop=.7 * g.random(), col=(ao + (1 - ao) * np.clip(p[1] / h + .25, 0, 1), tint + g.normal() * .07, .8, 0))
            if i % k == 0: out.append(c)
        return Mesh.join(out)
    return [mk(1, 2, 1, True), mk(3, 1, 1.45, False)]


def shrub(): return bush(['bA', 'bB', 'pA', 'sB'], 84, 1.7, 1.15, .85, 3)
def shrub_dry(): return bush(['sage', 'dry', 'sage'], 52, 1.15, .85, .72, 4, tint=.36, stems=9, ao=.55)


def tuft(cells, seed, h, tint):
    def mk(n, sg, big_):
        g = np.random.default_rng(seed); out = []
        for i in range(n):
            a = i * 2.39996 + g.uniform(-.2, .2); q = .3 * np.sqrt(i / 12); p = np.array([np.cos(a * 1.7) * q, -.07, np.sin(a * 1.7) * q]); o = np.array([np.cos(a), 0, np.sin(a)])
            c = card(cells[i % len(cells)], p, unit(UP + o * g.uniform(.0, .3)), o, h * g.uniform(.75, 1.1) * big_, sg, 1, droop=g.uniform(.1, .5), taper=np.linspace(0, 1, sg + 1) ** .6 * .62 + .42, col=(1, tint + g.normal() * .05, 1, 0)); u = np.repeat(np.linspace(0, 1, sg + 1), 2); c.col[:, 0] = .38 + .62 * u; c.nor[:] = unit(UP + o * .25 * 1); out.append(c)
        return Mesh.join(out)
    return [mk(12, 2, 1), mk(4, 1, 1.35)]


def grass(): return tuft(['gA', 'gB', 'gC'], 2, .62, .55)
def grass_dry(): return tuft(['gA', 'gA', 'gB'], 5, .72, .1)


def vine():
    g = np.random.default_rng(3); top = 8.; a = [strand(np.array([g.normal() * .8, top - g.random() * .4, g.normal() * .4]), 7.9 * g.uniform(.3, 1) ** .7, (i % 3 > 0) * 1, i, g.uniform(.6, 1.35), 7) for i in range(24)]
    b = [liana([g.normal() * .4, top, g.normal() * .25], [g.normal() * .4, g.uniform(.3, 2.5), g.normal() * .25], 0, .028, i + 40) for i in range(4)]
    c = [strand(np.array([g.normal() * .5, top, g.normal() * .3]), 7, i % 2, i, .9, 2) for i in range(4)]; return [Mesh.join(a + b), Mesh.join(c)]


def scan(name, node, layer, k, tris, sink=.04, yaw=0., recentre=True, tint=.5, roll=0.):
    m = load_gltf(name)[node]; m = m.tf(axis([0, 0, 1], roll) @ roty(yaw), k=np.asarray(k)); m.lay[:] = L[layer]; m.col[:, 1] = tint; lo, hi = m.pos.min(0), m.pos.max(0); m.pos -= [(lo[0] + hi[0]) / 2, lo[1] + sink * (hi[1] - lo[1]), (lo[2] + hi[2]) / 2]
    h = np.clip(m.pos[:, 1] / (hi[1] - lo[1]) * 4, 0, 1); m.col[:, 0] = .55 + .45 * h  # contact darkening
    return [m.simplify(t) for t in tris]


ROCK = (1500, 380, 90)
KINDS = dict(tree_jungle_a=tree_jungle_a, tree_jungle_b=tree_jungle_b, banyan=banyan, palm=palm, tree_fern=tree_fern, cycad=cycad, conifer=conifer, acacia=acacia,
    fern=fern, broadleaf=broadleaf, shrub=shrub, shrub_dry=shrub_dry, grass=grass, grass_dry=grass_dry, vine=vine,
    rock_a=lambda: scan('rock_moss_set_01', 'rock_moss_set_01_rock01', 'moss1', .85, ROCK, .13), rock_b=lambda: scan('rock_moss_set_01', 'rock_moss_set_01_rock04', 'moss1', 1.05, ROCK, .13),
    rock_c=lambda: scan('rock_moss_set_02', 'rock_moss_set_02_rock13', 'moss2', 1.1, ROCK, .2), rock_d=lambda: scan('rock_moss_set_02', 'rock_moss_set_02_rock11', 'moss2', 1.15, ROCK, .14),
    boulder=lambda: scan('boulder_01', 'boulder_01', 'boulder', 1.6, (2600, 600, 120), .24), boulder_dry=lambda: scan('namaqualand_cliff_01', 'drone_rock_01', 'dry', .42, (2600, 600, 140), .06),
    log_a=lambda: scan('dead_tree_trunk_02', 'dead_tree_trunk_02', 'log_a', (1.2, 1.7, 1.7), (2600, 600, 90), .3, roll=-.13), log_b=lambda: scan('dead_tree_trunk', 'dead_tree_trunk', 'log_b', (1.8, 2.6, 2.6), (1800, 420, 70), .1),
    stump=lambda: scan('tree_stump_01', 'tree_stump_01', 'stump', 1.35, (2600, 600, 110), .02), root=lambda: scan('root_cluster_01', 'root_cluster_01', 'root', 1.25, (4500, 1100, 260)), banyan_arch=banyan_arch, aerial=aerial, snake_root=snake_root, **sea.KINDS)
CLASS = {**{k: 'tree' for k in 'tree_jungle_a tree_jungle_b banyan palm tree_fern cycad conifer acacia vine banyan_arch aerial'.split()}, **{k: 'under' for k in 'fern broadleaf shrub shrub_dry'.split()}, 'grass': 'grass', 'grass_dry': 'grass', 'log_a': 'wood', 'log_b': 'wood', 'stump': 'wood', 'root': 'wood', 'snake_root': 'wood', **{k: 'under' for k in sea.KINDS}}


def pack():
    b = bytearray(); J = dict(layers=LAYERS, leaf0=LEAF0, kinds={})
    def put(a):
        while len(b) % 4: b.append(0)
        o = len(b); b.extend(a.tobytes()); return o
    for k in KINDS:
        f = f'{WORK}{k}.pkl'
        if not os.path.exists(f): print('missing', k); continue
        ms = pickle.load(open(f, 'rb')); lods = []
        for m in ms:
            c = np.clip(m.col, 0, 1) * 255; c[:, 3] = m.lay; assert len(m.pos) < 65536, k
            lods.append(dict(n=len(m.pos), i=m.idx.size, pos=put(m.pos.astype('<f4')), uv=put(m.uv.astype('<f4')), nor=put(np.pad(np.round(unit(m.nor) * 127), ((0, 0), (0, 1))).astype('i1')), col=put(np.round(c).astype('u1')), idx=put(m.idx.astype('<u2'))))
        p = ms[0].pos; q = np.hypot(p[:, 0], p[:, 2]); cl = CLASS.get(k, 'rock'); low = q[(p[:, 1] < 2.2) & (ms[0].lay < LEAF0)] if cl == 'tree' and k not in ('vine', 'aerial') else q
        J['kinds'][k] = {'class': cl, 'radius': round(float(q.max()), 2), 'trunk': round(float(low.max()), 2), 'height': round(float(p[:, 1].max()), 2), 'min': np.round(p.min(0), 3).tolist(), 'max': np.round(p.max(0), 3).tolist(), 'lods': lods}
        print(f'{k:14s} r {J["kinds"][k]["radius"]:6} h {J["kinds"][k]["height"]:6} tris', [m.tris for m in ms])
    for k, src in (('snag', 'conifer'), ('snag_b', 'tree_jungle_b')): # dead trees: the bark triangles come first in every tree, so they reuse its buffers
        K = J['kinds'][src]; lods = []
        for m, l in zip(pickle.load(open(f'{WORK}{src}.pkl', 'rb')), K['lods']):
            f = m.idx.reshape(-1, 3); bark = m.lay[f[:, 0]] < LEAF0; n = len(f) if bark.all() else int(bark.argmin()); lods.append({**l, 'i': n * 3})
            if not lods[1:]: p = m.pos[np.unique(f[:n])]; q = np.hypot(p[:, 0], p[:, 2])
        J['kinds'][k] = {**K, 'radius': round(float(q.max()), 2), 'height': round(float(p[:, 1].max()), 2), 'min': np.round(p.min(0), 3).tolist(), 'max': np.round(p.max(0), 3).tolist(), 'lods': lods}
    o = ROOT + '/public/models/flora/'; open(o + 'flora.bin', 'wb').write(b); json.dump(J, open(o + 'flora.json', 'w'), separators=(',', ':')); print('flora.bin', len(b) // 1024, 'KB')


if __name__ == '__main__':
    for k in sys.argv[1:] or KINDS:
        R = np.random.default_rng(1); ms = KINDS[k](); pickle.dump(ms, open(f'{WORK}{k}.pkl', 'wb'))
    pack()
