"""Shared by mount_tropeo and mount_quetzal: other pterosaurs on the skeleton, trunk, saddle seat and clips of mount.py.
Everything up to neck2 stays where mount.py has it, so both wear mount_gear.glb; wing bones, chord, neck beyond neck2, head and paint are their own. Built with res=1792 to stay below 4 MB."""
import mount as mt, pteranodon as pt
from pteranodon import *

REF, _trail, _paint, _trunk = mt.AN, pt.trail, mt.paint, pt.trunk
class Flyer(Anatomy):
    """bones = humerus, radius, metacarpal, four phalanges; reach = stretch of the neck beyond neck2; rise = lift of the head; slim = neck radii."""
    def __init__(a, bones, reach, rise, slim, pitch):
        super().__init__(k=1.5, back=1.3, neck=1.1, fat=1.18, leg=1.7, y=1.02, sweep=5); y = a.y; n0 = a.nz; t0 = .38
        J = [REF.S, REF.E, REF.W, REF.M, REF.P1, REF.P2, REF.P3, REF.P4]; X = [a.S]
        for p, q, l in zip(J, J[1:], bones): X.append(X[-1] + l * unit(q - p))
        a.E, a.W, a.M, a.P1, a.P2, a.P3, a.P4 = X[1:]
        n = lambda t: n0(t) if t <= t0 else n0(t0) + (t - t0) * reach
        a.nz = n; up = lambda t: rise * max(0., (t - t0) / (.95 - t0)) ** .8
        a.neck = [*a.neck[:2], *[(0, y + h + up(t), n(t), r * slim, r * slim, r * 1.14 * slim) for t, h, r in ((.46, .042, .066), (.58, .045, .061), (.70, .045, .056), (.82, .044, .052), (.94, .036, .050))]]
        Z = np.linspace(t0, .95, 30); a.lift = lambda z: float(np.interp(z, [n(t) for t in Z], [up(t) for t in Z]))
        a.HEAD = V3(0, y + .036 + rise, n(.95)); a.PITCH = pitch

def trunk_(S, a):
    """The trunk of pteranodon.py; its neck muscles follow the raised neck."""
    if not hasattr(a, 'lift'): return _trunk(S, a)
    Tb = S.tube; up = lambda p: (p[0], p[1] + a.lift(p[2]), *p[2:])
    S.tube = lambda n, pts, *x, **k: Tb(n, pts if n == 'body' else [up(p) for p in pts], *x, **k)
    try: _trunk(S, a)
    finally: del S.tube                               # S.muscle draws with S.tube, so this covers both
def smooth(poly, n=48):
    """Closed Catmull-Rom curve through the points of a plate."""
    P = np.array(poly, float); m = len(P); o = []
    for i in range(n):
        x = i * m / n; j = int(x); t = x - j; a, b, c, d = (P[(j + k) % m] for k in (-1, 0, 1, 2)); o.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return o
def trail(a, u, chord):
    """Free edge of the wing: the chord of the Pteranodon at the same share of the arm, times chord(u); taken at a few stations, so the corners of the arm do not show in it."""
    at = lambda q, t: np.array([np.interp(t * q.arc()[-1], q.arc(), [p[i] for p in q.lead()]) for i in (0, 2)]); U = [0, .08, .20, .34, .50, .64, .77, .87, .94, .975, 1]
    return pchip(np.array(U), np.array([at(a, t) + (_trail(REF, t) - at(REF, t)) * chord(t) for t in U]), np.array([u]))[0]

def eye(S, E, e, L):
    yaw = math.degrees(math.atan2(L[0], L[2])); S.blob('orbit', E + L * e * .85, (e * 1.5, e * 1.4, e * .9), None, .014, 'sub', yaw=yaw); S.blob('lids', E, e * 1.16, 'head', .010)
    S.blob('almond', E + L * e * 1.15, (e * .86, e * .62, e * .75), None, .002, 'sub', yaw=yaw, roll=-6); S.blob('almond', E, e * 1.015, None, .001, 'sub'); S.ball(E, e, L, 'head', bulge=.07)

def sculpt(S, a, coat=1300):
    """mount.py's sculpt with fewer hairs and a coarser wing sheet: the file stays below 4 MB."""
    with S.at(scale=a.k): trunk_(S, a); leg(S, a); arm(S, a); mt.head(S, a); details(S, a); membranes(S, a, 48, 13)
    hair(S, a, coat, length=(.024, .050), width=.0015, zone=lambda P, N: step(a.nz(.50), a.nz(.20), P[:, 2]) * step(.80, .35, N[:, 1]) * step(a.z(-.60), a.z(-.40), P[:, 2]))
def setup(a, pal, head, chord):
    mt.AN, mt.s_, mt.PAL, mt.head, pt.trail = a, a.s, dict(mt.PAL, **pal), head, lambda q, u: trail(q, u, chord)
    mt.trunk = pt.trunk = trunk_; s = a.s; H = a.HEAD
    return dict(UV=pt.uv_regions(a, 1.3), DENSE=[(s(H), (.2, .3, .3), 1), (s(H + (0, 0, .5)), (.12, .3, .75), .7), (V3(0, 1.7, .55), (.3, .35, .9), 1), (s(a.W), (.6, .2, .4), .8)])
def base_paint(T, a):
    """mount.py's paint, plus what the species need: head space q, jaw space qj, masks, and tint(colour, mask), which recolours but keeps the painted relief."""
    d = _paint(T); c = d['color']; P = T.P / a.k; q = (P - F32(a.HEAD)) @ F32(rot(a.PITCH)); qj = (q - F32(a.JAW)) @ F32(rot(a.OPEN)); lum = c.mean(1)
    def tint(col, m, keep=.55):
        m = m * T.skin * (T.mat != MEMBRANE) * (1 - T.mouth); ref = max(1e-3, float((lum * m).sum() / (m.sum() + 1e-6))); f = np.clip(lum / ref, .35, 1.7) ** keep; c[:] = mix(c, (rgb(col) if isinstance(col, str) else col) * f[:, None], m)
    return d, P, q, qj, T.region('head'), T.region('jaw'), tint
def clips(A):
    """mount.py's clips. The wing beat there squeezes the skin's camber through zero; src/dino/index.js repairs that for 'mount' by name, here it is baked right."""
    o = mt.clips(A); T, n, f = o['fly'][:3]
    def fly(p, t):
        f(p, t)
        for b, v in p.sc.items():
            if b.startswith('web') and v[1] < 1: p.sc[b] = V3(v[0], (1 + v[1]) / 2, v[2])
    return dict(o, fly=(T, n, fly, *o['fly'][3:]))
