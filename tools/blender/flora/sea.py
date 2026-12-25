"""Sea floor life: the two texture layers (coral, leaf_sea) and the kinds that use them. Plain numpy, called by textures.py and plants.py.
Grey textures: the colour comes from a palette in the shader, picked by col[1] (tint) and the instance. Tint 0 keeps the texture's own colour."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from lib import *

S = 1024


# ---------------------------------------------------------------- textures
def _blur(h, s):
    w = np.exp(-2 * (np.pi * s) ** 2 * (np.fft.fftfreq(h.shape[0])[:, None] ** 2 + np.fft.fftfreq(h.shape[1])[None] ** 2)); return np.fft.ifft2(np.fft.fft2(h) * w).real


def _nrm(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    return unit(np.stack([-gx, gy, np.ones_like(h)], -1)) * .5 + .5


def coral():
    """left half: corallites (small cups with a rim), right half: winding ridges of a brain coral; both tile"""
    g = np.random.default_rng(4); W = S // 2; nx, ny = 17, 34; y, x = np.mgrid[0:S, 0:W]; u, v = x / W * nx, y / S * ny
    jit = g.random((ny, nx, 3)); d1 = np.full((S, W), 9.); rad = np.ones((S, W))
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            i, j = np.floor(u).astype(int) + dx, np.floor(v).astype(int) + dy; q = jit[j % ny, i % nx]; d = np.hypot(i + .5 + (q[..., 0] - .5) * .7 - u, j + .5 + (q[..., 1] - .5) * .7 - v); m = d < d1; d1 = np.where(m, d, d1); rad = np.where(m, .27 + .13 * q[..., 2], rad)
    r = d1 / rad; cup = np.exp(-((r - 1) / .28) ** 2) - .75 * np.exp(-(r / .55) ** 4); fine = _blur(g.normal(size=(S, W)), 2.2); fine /= np.abs(fine).max(); a = _blur(cup + .35 * fine, 1.2)
    b = g.normal(size=(S, W)); f = np.hypot(np.fft.fftfreq(S)[:, None], np.fft.fftfreq(W)[None]); band = np.exp(-((f - .021) / .0045) ** 2)
    for _ in range(60): b = np.fft.ifft2(np.fft.fft2(b) * band).real; b = np.tanh(b / b.std() * 1.6)
    ridge = _blur(b, 2.5); teeth = _blur(g.normal(size=(S, W)), 1.6); b = ridge * .9 + .25 * teeth / np.abs(teeth).max()
    h = np.concatenate([a, b], 1); lo = np.concatenate([.5 + .5 * np.clip(a, -1, 1), .5 + .5 * np.clip(ridge, -1, 1)], 1)
    c = np.clip(.42 + .5 * lo + .12 * np.concatenate([fine, fine], 1), 0, 1)
    return np.repeat(c[..., None], 3, 2), np.concatenate([_nrm(a, 3.2), _nrm(b, 5)], 1), np.full((S, S), .8)


CELL = dict(kelp=(0, 0, .25, 1), arm=(.25, 0, .25, 1), fan=(.5, 0, .5, .5), grass=(.5, .5, .25, .5), alga=(.75, .5, .25, .5))
ASP = dict(kelp=.17, arm=.24, fan=1., grass=.5, alga=.5)  # drawn width / height


def rect(c): x, y, w, h = CELL[c]; m = .004; return (x + m, y + h - .002, x + w - m, y + .006)


def leaf_sea():
    """alpha atlas, drawn 3 x larger"""
    K = 3; N = S * K; g = np.random.default_rng(8); im = Image.new('RGB', (N, N)); al = Image.new('L', (N, N)); D, A = ImageDraw.Draw(im), ImageDraw.Draw(al); P = lambda a: [tuple(q) for q in (np.asarray(a) * N)]
    def line(p, w, c):
        D.line(P(p), fill=c, width=max(1, int(w * N)), joint='curve'); A.line(P(p), fill=255, width=max(1, int(w * N)), joint='curve')
        for q in P(p)[::max(1, len(p) - 1)]: r = w * N / 2; [e.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=f) for e, f in ((D, c), (A, 255))]
    # kelp blade: lance shape with a frilled edge and long wrinkles
    t = np.linspace(0, 1, 260); w = .105 * np.sin(np.pi * np.clip(t * .97 + .012, 0, 1)) ** .55 * (1 - .35 * t); fr = lambda s: w * (1 + .10 * np.sin(t * 90 + s) + .05 * np.sin(t * 213 + 2 * s)); y = .995 - t * .985
    poly = np.concatenate([np.stack([.125 - fr(0), y], 1), np.stack([.125 + fr(2), y], 1)[::-1]]); D.polygon(P(poly), fill=(116, 104, 38)); A.polygon(P(poly), fill=255)
    for k in range(34):
        o = g.uniform(-.9, .9); a = g.uniform(0, .7); m = (t > a) & (t < a + g.uniform(.1, .35)); q = np.stack([.125 + o * w[m] * (1 + .05 * np.sin(t[m] * 40 + k)), y[m]], 1); D.line(P(q), fill=[(148, 134, 56), (86, 78, 26), (132, 112, 40)][k % 3], width=int(.003 * N))
    D.line(P(np.stack([.125 + 0 * t, y], 1)), fill=(150, 128, 58), width=int(.006 * N))
    # crinoid arm: stem with side branchlets
    line([(.375, .995), (.375, .01)], .014, (225, 225, 225))
    for k in range(74):
        v = .985 - k * .0131; ln = .112 * np.sin(np.pi * np.clip((k + 6) / 86, 0, 1)) ** .6; s = 1 if k % 2 else -1; q = np.linspace(0, 1, 6); line(np.stack([.375 + s * ln * q, v - .055 * q ** 1.5], 1), .0062, (int(150 + 60 * g.random()),) * 3)
    # sea fan: branches that fork in one plane, joined by a fine net
    tips = []
    def grow(p, a, ln, wd, k):
        e = p + ln * np.array([np.sin(a), -np.cos(a)]); m = (p + e) / 2 + g.normal(size=2) * ln * .06; line([p, m, e], wd, (int(200 - 12 * k),) * 3); tips.append(e)
        if k < 8 and .515 < e[0] < .985 and e[1] > .02:
            n = 2 if g.random() < .86 else 3
            for i in range(n): grow(e, a * .96 + (i - (n - 1) / 2) * g.uniform(.38, .62), ln * g.uniform(.76, .92), max(wd * .76, .0021), k + 1)
    for a in (-.75, -.3, .12, .5, .9): grow(np.array([.75, .49]), a, .085, .012, 0)
    T = np.array(tips)
    for i, p in enumerate(T):
        d = np.hypot(*(T - p).T); [line([p, T[j]], .0019, (150,) * 3) for j in np.argsort(d)[1:5] if d[j] < .035]
    line([(.75, .5), (.75, .47)], .02, (190,) * 3)
    # sea grass: straps
    for k in range(9):
        x = .625 + (k - 4) * .012; b = (k - 4) * .015 + g.normal() * .006; q = np.linspace(0, 1, 12); h = g.uniform(.33, .48); line(np.stack([x + b * q ** 1.6, .997 - h * q], 1), .011, (int(58 + 22 * g.random()), int(100 + 26 * g.random()), 44))
    # red alga: forked flat lobes
    def lobe(p, a, ln, wd, k):
        e = p + ln * np.array([np.sin(a), -np.cos(a)]); c = int(120 + 16 * k); line([p, e], wd, (c,) * 3)
        if k < 5:
            for s in (-1, 1): lobe(e, a * .9 + s * g.uniform(.2, .42), ln * g.uniform(.72, .92), wd * .88, k + 1)
    for a in (-.35, .3): lobe(np.array([.875, .992]), a, .082, .017, 0)
    f = lambda i: np.asarray(i.resize((S, S), Image.BOX), float) / 255; a = f(al); h = np.asarray(al.filter(ImageFilter.GaussianBlur(5)).resize((S, S), Image.BOX), float) / 255 + .5 * f(im).mean(-1)
    c = f(im); c = np.where(a[..., None] > .01, c / np.maximum(a[..., None], .01), c); n = _nrm(h, 2.2)
    for nm, q in (('c', c), ('n', n)): Image.fromarray((np.clip(np.dstack([q, a]), 0, 1) * 255 + .5).astype('u1')).save(f'{WORK}leaf_sea_{nm}.png')


# ---------------------------------------------------------------- shapes
def leaf(c, p, d, up, ln, segs=2, w=1., **k): return blade(np.asarray(p, float), d, up, ln, ln * ASP[c] * w, rect(c), segs, 1, lay=L['leaf_sea'], **k)
def polyp_uv(m, k=1.): m.uv = np.stack([.25 - .25 * np.cos(m.uv[:, 0] * np.pi * 2) * .97, m.uv[:, 1] * k], 1); return m  # left half, mirrored around the branch


def lathe(prof, sides, P=(0, 0, 0), lean=(0, 0), tint=.5, rib=0, nr=0, k=2.):
    """profile (y, r, ao) turned around a leaning axis; faces outward along the profile"""
    y, r, ao = np.asarray(prof, float).T; n = len(y); th = np.linspace(0, 2 * np.pi, sides + 1); R = r[:, None] * (1 + rib * np.cos(th * nr)[None]); bend = np.maximum(y / y.max(), 0) ** 1.5
    pos = np.stack([P[0] + R * np.cos(th) + (bend * lean[0])[:, None], P[1] + np.repeat(y[:, None], sides + 1, 1), P[2] + R * np.sin(th) + (bend * lean[1])[:, None]], -1)
    a = np.gradient(pos, axis=0); b = np.concatenate([pos[:, 1:2] - pos[:, -2:-1], pos[:, 2:] - pos[:, :-2], pos[:, 1:2] - pos[:, -2:-1]], 1); nor = unit(np.cross(a, b))
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(y), np.diff(r)))]); uv = np.stack(np.broadcast_arrays(.25 - .24 * np.cos(th * 2)[None], s[:, None] * k), -1)
    col = np.zeros((n, sides + 1, 4)); col[..., 0] = ao[:, None]; col[..., 1] = tint; return Mesh(pos.reshape(-1, 3), nor.reshape(-1, 3), uv.reshape(-1, 2), grid(sides, n - 1, True), col.reshape(-1, 4), L['coral'])


def coral_stag():
    def mk(sides, seg, depth, fat):
        g = np.random.default_rng(5); out = []
        def br(p, d, ln, r, k):
            e = p + d * ln; m = p + d * ln * .5 + g.normal(size=3) * ln * .07; t0, t1 = k / 5, (k + 1) / 5; nx = [(unit(d * .75 + UP * .28 + unit(np.cross(d, g.normal(size=3))) * g.uniform(.5, .8)), g.uniform(.72, .95)) for _ in range(3 if g.random() < .35 else 2)]
            c = np.linspace(.35 + .65 * t0, .35 + .65 * t1, seg + 1); q = spline([p, m, e], seg + 1) if seg > 1 else np.array([p, e]); rr = np.linspace(r, r * .78, seg + 1) * fat; last = k + 1 >= depth
            if last: rr[-1] *= .55
            out.append(polyp_uv(tube(q, rr, sides, L['coral'], .16, col=np.stack([c, .33 + 0 * c, 0 * c, 0 * c], 1)), 1))
            if not last: [br(e, v, ln * f, r * .8, k + 1) for v, f in nx]
        for i in range(8): a = i * 2.4; o = .35 + .65 * (i % 3) / 2; br(np.array([np.cos(a) * .08 * o, -.08, np.sin(a) * .08 * o]), unit([np.cos(a) * o, .9, np.sin(a) * o]), .36, .05, 0)
        return Mesh.join(out)
    return [mk(6, 2, 4, 1), mk(4, 1, 4, 1.05), mk(3, 1, 3, 1.35)]


def coral_brain():
    def mk(nu, nv):
        th = np.linspace(0, 2 * np.pi, nu + 1); ph = np.linspace(0, np.pi * .56, nv + 1)[:, None]; b = 1 + .10 * np.sin(th * 3 + 1) * np.sin(ph) + .07 * np.sin(th * 5) * np.sin(ph * 2) + .06 * np.cos(ph * 5)
        pos = np.stack([b * np.sin(ph) * np.cos(th), .78 * b * np.cos(ph) * np.ones_like(th), b * np.sin(ph) * np.sin(th) * .88], -1); a = np.gradient(pos, axis=0); t = np.concatenate([pos[:, 1:2] - pos[:, -2:-1], pos[:, 2:] - pos[:, :-2], pos[:, 1:2] - pos[:, -2:-1]], 1)
        nor = unit(np.cross(t, a)); nor[0] = UP; nor *= np.sign((nor * pos).sum(-1, keepdims=True) + 1e-6); q = np.stack([pos[..., 0], pos[..., 2]], -1); tri = np.abs((q[..., 0] * .55 + 10.25) % 1 - .5) * 2; uv = np.stack([.51 + .48 * tri, q[..., 1] * .55 + pos[..., 1] * .45], -1)
        col = np.zeros(pos.shape[:2] + (4,)); col[..., 0] = np.clip(.35 + .65 * np.cos(ph * .8), 0, 1); col[..., 1] = .16; m = Mesh(pos.reshape(-1, 3), nor.reshape(-1, 3), uv.reshape(-1, 2), grid(nu, nv), col.reshape(-1, 4), L['coral']); m.pos[:, 1] += .1; return m
    return [mk(40, 16), mk(20, 8), mk(10, 4)]


def coral_table():
    def mk(nu, nr, tiers):
        g = np.random.default_rng(2); out = [lathe([(-.1, .3, .4), (.25, .16, .5), (.6, .2, .4)], max(5, nu // 4), tint=.72)]
        for j, (x, y, z, r) in enumerate([(0, .62, 0, 1.45), (.75, .98, .35, .85), (-.7, .3, -.6, .8)][:tiers]):
            th = np.linspace(0, 2 * np.pi, nu + 1); f = 1 + .09 * np.sin(th * 3 + j) + .06 * np.sin(th * 7 + 2 * j) + .05 * np.sin(th * 13); f[-1] = f[0]; rr = np.concatenate([np.linspace(.02, 1, nr + 1), [.97], np.linspace(.8, .1, 3)])[:, None]; n = len(rr); top = np.arange(n) <= nr
            h = np.where(top[:, None], .16 * rr ** 2 + .035 * np.sin(th * 5 + rr * 9) * rr, .16 * rr ** 2 - .045 - .3 * (1 - rr) ** 2); pos = np.stack([x + r * rr * f * np.cos(th), y + h * r, z + r * rr * f * np.sin(th)], -1)
            nor = np.zeros_like(pos); nor[..., 1] = np.where(top, 1, -1)[:, None]; nor[..., 0] = -np.cos(th) * .25 * np.where(top, 1, -1)[:, None]; nor[..., 2] = -np.sin(th) * .25 * np.where(top, 1, -1)[:, None]; tr = lambda a: np.abs((a * .8 + 10) % 1 - .5) * .96 + .01
            uv = np.stack([tr(pos[..., 0]), pos[..., 2] * 1.6], -1); col = np.zeros(pos.shape[:2] + (4,)); col[..., 0] = np.where(top[:, None], .7 + .3 * rr, .4); col[..., 1] = .72; out.append(Mesh(pos.reshape(-1, 3), unit(nor).reshape(-1, 3), uv.reshape(-1, 2), grid(nu, n - 1, True), col.reshape(-1, 4), L['coral']))
        return Mesh.join(out)
    return [mk(36, 5, 3), mk(18, 2, 3), mk(9, 1, 2)]


def sponge():
    def mk(sides, n, full):
        g = np.random.default_rng(3); out = []
        for i in range(8):
            a = i * 2.4; q = .16 + .11 * np.sqrt(i); h = g.uniform(.7, 1.75) * (1 - .05 * i); r = g.uniform(.13, .2); pr = [(-.08, r * .7, .35), (h * .3, r * .9, .6), (h * .7, r * 1.12, .85), (h, r * 1.05, 1), (h + .02, r * .86, .9), (h * .82, r * .7, .22), (h * .55, r * .5, .06)]
            if not full: pr = [pr[k] for k in (0, 2, 3, 5)]
            m = lathe(pr, sides, (np.cos(a) * q, 0, np.sin(a) * q), (np.cos(a) * h * .22, np.sin(a) * h * .22), .52 + .02 * (i % 3), .05, 5)
            if i < n: out.append(m)
        return Mesh.join(out)
    return [mk(14, 8, True), mk(7, 7, True), mk(4, 5, False)]


def rudist():
    """Cretaceous reef builders: conical ribbed shells packed upright, a flat lid on top"""
    def mk(sides, n):
        g = np.random.default_rng(6); out = []
        for i in range(13):
            a = i * 2.4; q = .2 * np.sqrt(i + .3); h = g.uniform(.45, .95) * (1.1 - q * .4); r = g.uniform(.1, .17); m = lathe([(-.1, r * .35, .3), (h * .35, r * .62, .5), (h * .97, r, .95), (h, r * 1.03, 1), (h + .015, r * .9, .5), (h + .05, r * .6, .95), (h + .065, .005, 1)], sides, (np.cos(a) * q, 0, np.sin(a) * q), (np.cos(a) * q * .5, np.sin(a) * q * .5), .05, .06, 11 if sides > 12 else 0, 3.)
            if i < n: out.append(m)
        return Mesh.join(out)
    return [mk(22, 13), mk(8, 13), mk(4, 8)]


def sea_fan():
    def mk(seg, n):
        out = [tube([(0, -.12, 0), (0, .04, 0)], [.05, .035], 5, L['coral'], col=(.6, .62, 0, 0))]
        for i, (x, yaw, s, le) in enumerate([(0, 0, 1.7, .1), (.35, .7, 1.15, .35), (-.42, -.5, 1.3, -.3), (.1, 1.5, .8, .1)][:n]):
            d = unit([le, 1, .12]); m = leaf('fan', (x * .5, -.04, .12 * i), d, [np.sin(yaw), 0, np.cos(yaw)], s, seg, droop=.25, fold=.16, col=(1, .62, .3, 0)); v = np.repeat(np.linspace(0, 1, seg + 1), len(m.pos) // (seg + 1)); m.col[:, 0] = .55 + .45 * v; out.append(m)
        return Mesh.join(out)
    return [mk(4, 4), mk(1, 3)]


def crinoid():
    def mk(sides, arms, seg, n, big):
        g = np.random.default_rng(9); out = []
        for i, (x, z, h) in enumerate([(0, 0, 1.75), (.55, .3, 1.2), (-.4, .5, 1.45), (-.25, -.55, .95)][:n]):
            le = g.normal(size=2) * .16; pts = spline([(x, -.1, z), (x + le[0] * .3, h * .5, z + le[1] * .3), (x + le[0], h, z + le[1])], 9 if sides > 4 else 4); e = pts[-1]
            out.append(polyp_uv(tube(pts, np.linspace(.03, .02, len(pts)), sides, L['coral'], .1, col=np.stack([np.linspace(.5, 1, len(pts)), .06 + 0 * pts[:, 0], 0 * pts[:, 0], 0 * pts[:, 0]], 1)))); out.append(lathe([(0, .02, .7), (.06, .055, .8), (.11, .05, .5)], max(4, sides), tuple(e), tint=.4))
            for k in range(arms):
                a = k * 2 * np.pi / arms + i; o = np.array([np.cos(a), 0, np.sin(a)]); up = 1.5 if k % 2 else .75; ln = g.uniform(.62, .82); m = leaf('arm', e + UP * .08 + o * .03, unit(o + UP * up), UP - o * .3, ln, seg, big, droop=g.uniform(.9, 1.5), fold=.3, col=(.95, .42, .5, 0)); out.append(m)
        return Mesh.join(out)
    return [mk(6, 14, 5, 4, 1), mk(4, 9, 3, 4, 1.4), mk(3, 5, 2, 3, 2)]


def kelp():
    def mk(sides, seg, step, big, bs):
        g = np.random.default_rng(11); out = []
        for i in range(5):
            a = i * 2.4; o = np.array([np.cos(a), 0, np.sin(a)]); h = [14, 11.5, 12.8, 8.5, 10][i]; P = spline([o * .12 - UP * .1, o * .35 + UP * h * .35 + g.normal(size=3) * .25, o * .5 + UP * h * .7 + g.normal(size=3) * .35, o * .7 + UP * h], seg); out.append(tube(P, np.linspace(.045, .018, seg), sides, L['coral'], .5, col=np.stack([np.linspace(.4, 1, seg), .115 + 0 * P[:, 0], 0 * P[:, 0], 0 * P[:, 0]], 1))); polyp_uv(out[-1])
            n = int(h / .26); f = np.linspace(0, seg - 1.001, n); q = P[f.astype(int)] + (P[f.astype(int) + 1] - P[f.astype(int)]) * (f % 1)[:, None]
            for k in range(4, n):
                b = k * 2.2 + i; d = np.array([np.cos(b), 0, np.sin(b)]); ln = g.uniform(.8, 1.35) * (.75 + .5 * k / n); up = g.uniform(.1, .9); dr = g.uniform(.5, 1.6); tn = g.uniform(.0, .02)
                if k % step: continue
                out.append(leaf('kelp', q[k] - d * .02, unit(d + UP * up), UP, ln * (1 + .15 * (big - 1)), bs, big, droop=dr, fold=.12, col=(.35 + .65 * k / n, tn, .35, 0)))
        return Mesh.join(out)
    return [mk(5, 12, 1, 1.15, 3), mk(3, 7, 2, 1.9, 1), mk(3, 4, 6, 4.2, 1)]


def sea_grass():
    def mk(n, seg, big):
        g = np.random.default_rng(12); out = []
        for i in range(n):
            a = i * 2.4; q = .34 * np.sqrt(i / n); o = np.array([np.cos(a), 0, np.sin(a)]); m = leaf('grass', o * q - UP * .05, unit(UP + o * g.uniform(.05, .35)), [np.sin(a * 1.7), 0, np.cos(a * 1.7)], g.uniform(.6, .95), seg, big, droop=g.uniform(.1, .6), col=(1, .01, .7, 0)); m.nor[:] = unit(UP + o * .3); m.col[:, 0] = .4 + .6 * np.repeat(np.linspace(0, 1, seg + 1), 2); out.append(m)
        return Mesh.join(out)
    return [mk(13, 3, 1), mk(5, 1, 1.7)]


def alga():
    def mk(n, seg, big):
        g = np.random.default_rng(13); out = []
        for i in range(n):
            a = i * 2.4; t = (i + .5) / n; el = np.arccos(1 - t * .95); o = np.array([np.cos(a) * np.sin(el), np.cos(el), np.sin(a) * np.sin(el)]); m = leaf('alga', o * .1, unit(o + UP * .3), np.cross(o, [.3, 1, .2]), g.uniform(.45, .8), seg, big, droop=g.uniform(0, .8), col=(.9, .57 + .05 * g.random(), .6, 0)); m.nor[:] = unit(m.nor * .25 + o + UP * .4); m.col[:, 0] = .3 + .7 * np.repeat(np.linspace(0, 1, seg + 1), 2); out.append(m)
        return Mesh.join(out)
    return [mk(30, 2, 1), mk(10, 1, 1.6)]


KINDS = dict(coral_stag=coral_stag, coral_brain=coral_brain, coral_table=coral_table, sponge=sponge, rudist=rudist, sea_fan=sea_fan, crinoid=crinoid, kelp=kelp, sea_grass=sea_grass, alga=alga)
