"""Tack and rider of the mount: saddle front with pad, two leather-wrapped handles, straps with rings and buckles, gloves, cuffs, sleeves.
Same skeleton as mount.glb. Field parts: saddle, hands, sleeves (chains). Straps, rings, buckles, rivets and grips are separate low-poly pieces with their own clean UVs."""
import mount as M
from mount import R0, GRIP, HA, HF, HU, hand, WRIST, ELBOW, FINGER, AN, s_
from pteranodon import trunk, ramp, lerp_path
from lib import *

LEATHER, METAL, WRAP = 6, 7, 8                        # material ids of the pieces; everything in the field is told apart by its nearest part
META = dict(gait='tack', detailNormal=.75, detailColor=0.)
VOXEL, VOXEL1, TRIS, SHADOW_LOD1 = .0021, .012, (46000, 2000), True
BODY_MIN = .72
TEXEL_PUSH, AO, DETAIL, MASK, GLOW = .005, (.018, .12), .20, [1, 1, 1, 1, 1, 1, 1, .12, 1], [0] * 9
P_ = lambda x, y, z: R0 + V3(x, y, z)

_B = None
def body():
    """The animal's trunk and neck: what the saddle lies on, and whose skin weights the straps follow."""
    global _B
    if _B is None:
        _B = Sculpt()
        with _B.at(scale=AN.k): trunk(_B, AN)
        _B.done()
    return _B
def on_body(z, deg, lift=0.):
    """Point on the back / neck at model z, deg from the top towards the left side."""
    B = body(); rows = [*AN.body, *AN.neck]; Z = [r[2] * AN.k for r in rows]; z, deg = np.atleast_1d(z), np.radians(np.atleast_1d(deg)); f = lambda j: np.interp(z, Z, [r[j if len(r) > j else 3] * AN.k for r in rows]); P = np.c_[f(3) * np.sin(deg), f(1) + np.where(np.cos(deg) > 0, f(4), f(5)) * np.cos(deg), z]
    P, N = B.project(P, .15, .004, 10); return P + N * lift, N

def along(L, P, r):
    """Distance to a polyline and arc length on it, exact within r, for many points."""
    d = np.full(len(P), 9., np.float32); a = np.zeros(len(P), np.float32); s = 0.; X = np.abs(P[:, 0]); Q = np.c_[X, P[:, 1:]]
    for p, q in zip(L, L[1:]):
        e = q - p; l = np.linalg.norm(e); lo, hi = np.minimum(p, q) - r, np.maximum(p, q) + r; m = np.flatnonzero(((Q > lo) & (Q < hi)).all(1))
        if len(m): t = np.clip(((Q[m] - p) @ e) / (l * l + 1e-12), 0, 1); dd = np.linalg.norm(Q[m] - p - t[:, None] * e, axis=1); b = dd < d[m]; d[m[b]] = dd[b]; a[m[b]] = s + t[b] * l
        s += l
    return d, a

# ---------------------------------------------------------------- paths
Z0 = R0[2]
def strap_paths():
    """name -> (points, normals, half width). The neck collar closes over the midline; the rest is drawn on the left and mirrored."""
    o = {}; t = np.linspace(0, 1, 22)
    P, N = on_body(.43 + .030 * np.cos(t * math.pi) , t * 178, .006); o['collar'] = (P, N, .021)
    P, N = on_body(-.17 + .60 * t, 52 - 14 * t + 8 * np.sin(t * math.pi), .006); o['wither'] = (P, N, .017)
    P, N = on_body(-.22 + .44 * t, 74 + 66 * t ** 1.3, .006); o['breast'] = (P, N, .019)
    return o
def strap_lines(): return [(p, w) for p, n, w in strap_paths().values()] + [(np.stack([r[:3] for r in ridge_strap()[0]]), .016)]
def ridge_strap():
    z = np.linspace(-.16, .44, 20); P, N = on_body(z, np.full(20, .5), .007); P[:, 0] = 0; N[:, 0] = 0; return P, unit(N)
HANDLE = np.array([P_(.060, -.455, .690), P_(.066, -.385, .672), P_(.080, -.315, .630), P_(.108, -.268, .574), hand(-.042, 0, 0), hand(0, 0, 0), hand(.046, 0, 0), hand(.074, .003, -.006), hand(.092, .012, -.024)])

# ---------------------------------------------------------------- pieces
def ribbon(S, P, N, w, th, mat, bone, once=False, closed_end=True):
    """Flat strap: rounded rectangle swept along P with its face towards N. aux = (arc length, across -1..1); bottom side has across = 2."""
    P, N = np.array(P, float), np.array(N, float); T = unit(np.gradient(P, axis=0)); N = unit(N - T * (N * T).sum(1, keepdims=True)); B = np.cross(N, T); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = len(P)
    prof = [(-1, -.9, -.8, -.6), (-1, .35, -.95, .3), (-.90, 1, -.3, .95), (-.30, 1.12, 0, 1), (.30, 1.12, 0, 1), (.90, 1, .3, .95), (1, .35, .95, .3), (1, -.9, .8, -.6)]; m = len(prof); V, nn, uv, aux = [], [], [], []
    for i in range(n):
        k = 1. if not closed_end or .01 < s[i] / s[-1] < .985 else .6
        for x, y, nx, ny in prof: V.append(P[i] + B[i] * x * w * k + N[i] * y * th); nn.append(unit(B[i] * nx + N[i] * ny)); uv.append((s[i], x * w + (.35 * th * (abs(y + .9) < .1)) * np.sign(x))); aux.append((s[i], x))
    F = []
    for i in range(n - 1):
        for j in range(m - 1): o = i * m + j; F += [(o, o + 1, o + m + 1), (o, o + m + 1, o + m)]
    F = np.array(F); V = np.array(V); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); F = F if (fn * np.array(nn)[F[:, 0]]).sum() > 0 else F[:, ::-1]
    S._piece(V, F, uv, aux, mat, bone if isinstance(bone, str) else [x for x in bone for _ in range(m)], 1., N=np.array(nn), once=once)
def torus(S, c, ax, up, R, r, mat, bone, seg=18, ring=6, sq=1., half=False, once=False):
    """Ring (sq = 1) or rounded rectangular buckle frame (sq > 1 stretches it along up)."""
    ax, up = unit(ax), unit(up - ax * (up @ unit(ax))); sd = np.cross(up, ax); V, N, uv, aux = [], [], [], []
    for i in range(seg + 1):
        t = 2 * math.pi * i / seg; c1, s1 = math.cos(t), math.sin(t); e = 1. if sq == 1 else (abs(c1) ** 4 + abs(s1) ** 4) ** -.25; d = sd * c1 * e + up * s1 * e * sq; o = unit(sd * c1 + up * s1)
        for j in range(ring + 1): q = 2 * math.pi * j / ring; n = o * math.cos(q) + ax * math.sin(q); V.append(c + d * R + n * r); N.append(n); uv.append((t * R * sq, q * r)); aux.append((t, q))
    F = np.array([f for i in range(seg) for j in range(ring) for o in [i * (ring + 1) + j] for f in ((o, o + ring + 1, o + ring + 2), (o, o + ring + 2, o + 1))]); V = np.array(V); f = F[:, :]; fn = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]); F = F if (fn * np.array(N)[F[:, 0]]).sum() > 0 else F[:, ::-1]
    S._piece(V, F, uv, aux, mat, bone, 1.5, N=np.array(N), once=once)
def rivet(S, c, n, r, bone, once=False):
    n = unit(n); x = unit(np.cross(n, (.3, .9, .2))); y = np.cross(n, x); V, N, uv = [c + n * r * .55], [n], [(0, 0)]; sg = 9
    for q, h in ((.6, .45), (1., .0)):
        for j in range(sg): a = 2 * math.pi * j / sg; o = x * math.cos(a) + y * math.sin(a); V.append(c + o * r * q + n * r * h); N.append(unit(o * q + n * (1.15 - q))); uv.append((r * q * math.cos(a), r * q * math.sin(a)))
    F = [(0, 1 + j, 1 + (j + 1) % sg) for j in range(sg)] + [f for j in range(sg) for a, b in [(1 + j, 1 + (j + 1) % sg)] for f in ((a, a + sg, b + sg), (a, b + sg, b))]; V = np.array(V); F = np.array(F); fn = np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]]); F = F if fn @ n > 0 else F[:, ::-1]
    S._piece(V, F, uv, uv, METAL, bone if isinstance(bone, str) else [bone] * len(V), 1.5, N=np.array(N), once=once)
def body_weights(P):
    """Skin weights of the animal below the strap, as one dict per point."""
    K = Rig(); M.rig_animal(K); K.finish(); K.chains = {'body': K.chains['body']}; W = K.weights(body(), F32(P)); out = []
    for w in W: i = np.argsort(-w)[:4]; q = w[i] / w[i].sum(); out.append({K.names[a]: float(b) for a, b in zip(i, q) if b > .01})
    return out

# ---------------------------------------------------------------- sculpt
def sculpt(S, field_only=False):
    saddle(S)
    if field_only: return
    glove(S); sleeve(S); pieces(S); S.shells = True; S.hide = lambda C: (body().eval(C) < -.010) | (C[:, 2] < -1.22) | (C[:, 1] < 1.32)

def saddle(S):
    # felt pad and leather skirt: the trunk's own section, thickened, cut off below the ribs
    def shell(name, z0, z1, d, k, op='add', n=12):
        rows = []
        for i, z in enumerate(np.linspace(z0, z1, n)):
            q = [np.interp(z / AN.k, [r[2] for r in [*AN.body, *AN.neck]], [r[j if len(r) > j else 3] for r in [*AN.body, *AN.neck]]) * AN.k for j in (1, 3, 4, 5)]; e = d * (1 if 0 < i < n - 1 else .55); rows.append((0, q[0] + .012, z, q[1] + e, q[2] + e + .010, q[3] + e * .4, 2.25, .08))
        S.tube(name, rows, 'saddle', k, op, cap=(.012, .012))
    shell('pad', -1.45, -.055, .030, .004); shell('skirt', -1.45, -.125, .046, .006)
    for i in range(9): z = -.10 - .055 * i; S.line('quilt', [on_body(z, a, .034)[0][0] for a in np.linspace(0, 80, 9)], -.004, .010, False, 4) if i == 0 else None
    # pommel: a padded swell across the withers, higher at the shoulders of the arch, with a rolled front edge
    S.tube('pommel', [(0, *P_(0, -.4555, .688)[1:], .060, .054, .14, 2.3), (.030, *P_(0, -.4545, .687)[1:], .060, .054, .14, 2.3), (.080, *P_(0, -.452, .684)[1:], .060, .054, .14, 2.3), (.135, *P_(0, -.470, .668)[1:], .058, .052, .13, 2.3), (.200, *P_(0, -.530, .645)[1:], .054, .048, .10, 2.2), (.255, *P_(0, -.625, .620)[1:], .048, .042, .07, 2.2), (.290, *P_(0, -.730, .600)[1:], .040, .034, .05)], 'saddle', .030, up=(0, 1, 0), cap=(.05, .03))
    S.tube('roll', [(0, *P_(0, -.4525, .749)[1:], .0135), (.030, *P_(0, -.4515, .748)[1:], .0135), (.080, *P_(0, -.449, .745)[1:], .0135), (.140, *P_(0, -.468, .729)[1:], .0135), (.208, *P_(0, -.532, .702)[1:], .0130), (.262, *P_(0, -.630, .672)[1:], .0125), (.296, *P_(0, -.735, .645)[1:], .012)], 'saddle', .004)
    S.blob('boss', P_(.062, -.420, .680), (.036, .026, .036), 'saddle', .018)
    S.tube('under', [(0, .95, -1.6, .5, .40), (0, .95, .2, .5, .40)], None, .010, 'sub', cap=(.1, .1))
    for q, a in ((.034, .0022), (.018, -.0016)): S.line('roll_groove', [P_(x, y + .012, z - q) for x, y, z in ((0, -.440, .745), (.07, -.420, .738), (.14, -.440, .722), (.205, -.505, .698), (.255, -.600, .670))], -abs(a), .004, False)

def glove(S):
    pts = []
    for i, (a, r, l) in enumerate(FINGER):
        o = (0, .003, 0, -.006)[i]; f0 = (.004, .003, -.001, -.008)[i]; tw = (-.05, -.015, .02, .06)[i]
        m, p, d, t = [hand(a + tw * q, f, u) for q, f, u in ((0, f0 - .010, .044 + o), (.5, .010 + .026 * l, .026 + o * .5), (.8, .012 + .021 * l, -.008), (1., .006 + .000 * l, -.0305))]; pts.append((m, p, d, t)); k = hand(a, f0 - .030, .042 + o)
        S.tube(f'fg{i}', [(*k, r * .95), (*m, r * 1.06), (*mix(m, p, .5), r * 1.0), (*p, r * 1.03), (*mix(p, d, .5), r * .98), (*d, r * 1.0), (*mix(d, t, .6), r * .96), (*t, r * .84)], f'fg{i}', .0032, up=HU)
    # back of the hand: broad, slightly domed, narrowing to the wrist; heel and ball of the thumb rest on the grip
    S.tube('hand', [(*hand(.004, -.106, .024), .027, .020, .021, 2.2), (*hand(.003, -.080, .030), .034, .018, .022, 2.4), (*hand(.001, -.052, .035), .0415, .016, .021, 2.6), (*hand(0, -.026, .038), .0455, .0145, .018, 2.6), (*hand(0, -.010, .038), .0450, .012, .014, 2.4)], 'hand', .007, up=HU, cap=(.010, .008))
    S.blob('thenar', hand(-.026, -.044, .016), (.019, .034, .017), 'hand', .014, yaw=8); S.blob('hypothenar', hand(.032, -.050, .016), (.015, .034, .015), 'hand', .012)
    S.tube('thumb', [(*hand(-.022, -.078, .024), .0150), (*hand(-.040, -.052, .020), .0158), (*hand(-.0535, -.024, .010), .0142), (*hand(-.0560, .002, -.008), .0140), (*hand(-.0500, .020, -.025), .0118), (*hand(-.044, .026, -.031), .0095)], 'thumb', .010, up=HU)
    for i, (m, p, d, t) in enumerate(pts):
        a, r, l = FINGER[i]; S.blob('knuckle', m + HU * .0045 - HF * .002, (r * .92, r * .62, r * 1.0), f'fg{i}', .008); S.blob('pip', p + unit(HU + HF) * .002, (r * 1.0, r * .9, r * .9), f'fg{i}', .006)
        for c, e, q in ((m, HU + HF * .15, .010), (p, HU + HF, .0085), (d, HF - HU * .5, .008)):          # creases gather across every joint
            e = unit(e); tg = unit(np.cross(HA, e))
            for sft, am in ((-.0062, -.0011), (-.0018, -.0016), (.0030, -.0014), (.0072, -.0009)): S.line('crease', [c + e * r * 1.05 * math.cos(g) + HA * r * 1.05 * math.sin(g) + tg * (sft * r / .0125 + .0008 * math.sin(3 * g + sft * 900)) for g in np.linspace(-1.25, 1.25, 7)], am, .0021, True, 4)
    for a0, a1 in ((-.030, -.024), (-.010, -.006), (.012, .012), (.032, .026)): S.line('tendon', [hand(a0 + (a1 * .7 - a0) * t, -.016 - .062 * t, .054) for t in np.linspace(0, 1, 6)], .0014, .0055, True, 5)
    r = np.random.default_rng(5)
    for i in range(15): f, a = r.uniform(-.098, -.058), r.uniform(-.022, .024); g = r.uniform(-.35, .35); S.line('wrist_fold', [hand(a + t * math.cos(g), f + t * math.sin(g) * .8 + .002 * math.sin(t * 160 + i), .054) for t in np.linspace(-.018, .018, 7)], r.choice([-.0015, .0013]), r.uniform(.0022, .0042), True, 7)
    for i in range(7): t = .15 + .1 * i; S.line('thumb_fold', [mix(hand(-.024, -.070, .040), hand(-.058, -.012, .024), t) + V3(0, 0, 0) + HF * q * .7 + HA * q * .6 for q in np.linspace(-.012, .012, 5)], -.0011, .0022, True, 6)
    # welt of the glove at the wrist and the closing strap
    ax = unit(ELBOW - WRIST); S.tube('wrist_strap', [(*(WRIST + ax * .004), .0315, .0245), (*(WRIST + ax * .022), .0330, .0258)], 'hand', .0016, up=HU, cap=(.0035, .0035))

def sleeve(S):
    ax = unit(ELBOW - WRIST); L = np.linalg.norm(ELBOW - WRIST); u = unit(HU - ax * (HU @ ax)); w = np.cross(ax, u); C = lambda t, a=0, r=0.: WRIST + ax * t + (u * math.cos(a) + w * math.sin(a)) * r
    S.tube('cloth', [(*C(.070), .036, .032), (*C(.13), .047, .043), (*C(.20), .056, .053), (*C(.29), .063, .060), (*C(L + .02), .066, .064), (*C(L + .10, 0), .064, .064)], 'sleeve', .002, up=u)
    S.tube('cuff', [(*C(.012), .0325, .0270), (*C(.040), .0375, .0320), (*C(.075), .0455, .0405), (*C(.112), .0555, .0505)], 'sleeve', .0030, up=u, cap=(.003, .0045))
    S.tube('cuff_rim', [(*C(.1125, a, 1.) * 0 + C(.1125) + u * .0480 * math.cos(a) + w * .0530 * math.sin(a), .0036) for a in np.linspace(0, 2 * math.pi, 25)], 'sleeve', .0016, up=ax); S.tube('cuff_band', [(*C(.046), .0400, .0345), (*C(.062), .0430, .0378)], 'sleeve', .0014, up=u, cap=(.003, .003))
    r = np.random.default_rng(8)
    for i in range(34):                                                                    # cloth folds: slanting rolls that wind part of the way round
        t0, a0, da, dt = r.uniform(.125, L + .02), r.uniform(-2.6, 2.6), r.uniform(1.2, 2.6), r.uniform(-.035, .035); R = np.interp(t0, [.07, .13, .20, .29, L], [.034, .045, .055, .062, .065]); S.line('fold', [C(t0 + dt * q, a0 + da * q, R) for q in np.linspace(-.5, .5, 9)], r.choice([.0052, -.0046]), r.uniform(.0055, .0105), True, 5)

def pieces(S):
    b = 'saddle'; sp = strap_paths()
    up = [HU] * len(HANDLE); H = pchip(np.linspace(0, 1, len(HANDLE)), HANDLE, np.linspace(0, 1, 30)); r = np.interp(np.linspace(0, 1, 30), [0, .06, .2, .85, .93, 1], [.0215, .0185, .0162, .0160, .0175, .0175]); S.horn([(*p, q) for p, q in zip(H, r)], WRAP, b, seg=12, rings=32, up=(.1, 0, 1), boost=1.6)
    e = H[-1] - H[-2]; e = unit(e); S.ball(H[-1] + e * .001, .0205, e, b, mat=METAL, rings=6, seg=14, bulge=0, cover=125, boost=1.4); torus(S, H[-1] - e * .004, e, HU, .0185, .0038, METAL, b, seg=18, ring=6)
    torus(S, HANDLE[0] + (HANDLE[1] - HANDLE[0]) * .30, HANDLE[1] - HANDLE[0], V3(1, 0, 0), .0215, .0045, METAL, b, seg=18, ring=6)
    for a in np.linspace(.6, 2 * math.pi + .6, 6)[:-1]: q = P_(.062 + .034 * math.cos(a), -.400, .680 + .034 * math.sin(a)); T = Sculpt(); T.__dict__.update({**S.__dict__}); T.done(); q, n = T.project(q[None], .06, .002, 8); rivet(S, q[0].astype(float), n[0].astype(float), .0050, b)
    # straps over the withers and round the base of the neck
    for n, (P, N, w) in sp.items(): W = body_weights(P); W = [{**{a: x * (1 - k) for a, x in q.items()}, 'saddle': k} if (k := float(step(-.05, -.15, p[2]))) > 0 and n != 'collar' else q for p, q in zip(P, W)]; ribbon(S, P, N, w, .0036, LEATHER, W)
    P, N = ridge_strap(); W = body_weights(P); W = [{**{a: x * (1 - k) for a, x in q.items()}, 'saddle': k} if (k := float(step(-.05, -.14, p[2]))) > 0 else q for p, q in zip(P, W)]; ribbon(S, P, N, .016, .0036, LEATHER, W, once=True)
    at = lambda name, t: (lambda P, N, w: (P[int(t * (len(P) - 1))], N[int(t * (len(P) - 1))], unit(P[min(len(P) - 1, int(t * (len(P) - 1)) + 1)] - P[int(t * (len(P) - 1))])))(*sp[name]); one = lambda p: body_weights(p[None])[0]
    def fitting(p, n, t, w, bone, ring=False, once=False):
        """Buckle with prong and keeper loop, or a loose ring, lying on a strap at p."""
        sd = np.cross(n, t); nv = lambda k: [bone] * k
        if ring: torus(S, p + n * .010, n, t, .029, .0050, METAL, nv(19 * 7), once=once); return
        torus(S, p + n * .0068, n, t, w * 1.22, .0036, METAL, nv(25 * 7), seg=24, ring=6, sq=.88, once=once); q = np.array([p + n * .0085 - t * w * 1.05, p + n * .0125, p + n * .0100 + t * w * 1.15]); ribbon(S, q, [n] * 3, .0026, .0022, METAL, nv(3), once=once)
        kp = [p - t * w * 2.6 + sd * w * 1.12 * math.cos(a) + n * (.0030 + .0062 * abs(math.sin(a)) ** .5) for a in np.linspace(0, math.pi, 9)]; kn = [unit(sd * math.cos(a) * .9 + n * (.25 + math.sin(a))) for a in np.linspace(0, math.pi, 9)]; ribbon(S, kp, kn, .0075, .0022, LEATHER, nv(9), once=once, closed_end=False)
    p, n, t = at('wither', .42); fitting(p, n, t, .017, one(p)); p, n, t = at('wither', .985); fitting(p, n, t, .017, one(p), True); p, n, t = at('breast', .40); fitting(p, n, t, .019, one(p)); p, n, t = at('collar', .52); fitting(p, n, t, .021, one(p))
    p, n, t = P[10], N[10], unit(P[11] - P[10]); fitting(p, n, t, .016, one(p), once=True); p, n, t = P[-1], N[-1], unit(P[-1] - P[-2]); fitting(p, n, t, .016, one(p), True, once=True)
    for name, ts in (('wither', (.09, .15, .90)), ('breast', (.06, .12))):
        for q in ts: p, n, t = at(name, q); rivet(S, p + n * .0036, n, .0046, one(p))
    # straps of glove and cuff
    ax = unit(ELBOW - WRIST); c = WRIST + ax * .013; sd = unit(HU * .55 + HA * .83); sd = unit(sd - ax * (sd @ ax)); T = Sculpt(); T.__dict__.update({**S.__dict__}); T.done(); q, n = T.project((WRIST + ax * .054 + HU * .045 + HA * .006)[None], .05, .002, 10); torus(S, q[0] - n[0] * .0055, n[0].astype(float), ax, .0125, .0022, METAL, 'forearm_l', seg=20, ring=6, sq=.8); rivet(S, WRIST + ax * .013 + HU * .0262 + HA * .010, HU, .0042, 'hand_l')

# ---------------------------------------------------------------- rig
def rig(K):
    M.rig(K); K.chains.clear(); K.softs.clear(); K.chain('saddle', ['saddle'], (0, 1.7, -1.4), (0, 1.7, 0), .004); K.chain('hand', ['hand_l'], WRIST, hand(0, 0, .04), .006); K.chain('sleeve', ['forearm_l'], WRIST, ELBOW, .005); K.chain('thumb', ['thumb_l'], hand(-.02, -.07, .02), hand(-.05, .02, -.02), .006)
    for i in range(4): K.chain(f'fg{i}', [f'fg{i}_l'], hand(0, -.01, .04), hand(0, 0, -.03), .004)
UV = [('saddle', ['saddle'], None, .62), ('hand', ['hand_l'], -HU, 2.0, [WRIST + unit(ELBOW - WRIST) * .03, hand(0, -.05, .02), hand(0, 0, .03)]), ('sleeve', ['forearm_l'], -HU, 1.25, [WRIST, ELBOW, ELBOW * 2 - WRIST])] + [(f'fg{i}', [f'fg{i}_l'], HA, 2.1, [hand(a, -.03, .04), hand(a, -.01, .044), hand(a, .037, .026), hand(a, .034, -.008), hand(a, .006, -.03)]) for i, (a, r, l) in enumerate(FINGER)] + [('thumb', ['thumb_l'], -HA, 2.1, [hand(-.022, -.078, .024), hand(-.054, -.024, .010), hand(-.044, .026, -.031)])]
DENSE = [(hand(0, -.02, .01), (.08, .08, .10), 1), (WRIST + unit(ELBOW - WRIST) * .13, (.11, .11, .20), 1), (P_(.10, -.46, .69), (.24, .12, .11), .85)]
FACE = (hand(.02, -.08, 0), .20)
def clips(A): return {}

# ---------------------------------------------------------------- paint
def load_tex(n):
    import OpenImageIO as oi
    f = oi.ImageInput.open(f'{ROOT}/public/tex/brown_leather/{n}.jpg'); s = f.spec(); a = f.read_image('float').reshape(s.height, s.width, s.nchannels)[..., :3]; f.close(); return F32(a)
def tri(img, P, N, size):
    """Tiling texture projected from three sides."""
    W = np.abs(N) ** 4; W /= W.sum(1, keepdims=True); r = img.shape[0]; out = 0
    for i, (a, b) in enumerate(((2, 1), (0, 2), (0, 1))):
        x, y = np.floor(P[:, a] / size % 1 * r).astype(int) % r, np.floor(P[:, b] / size % 1 * r).astype(int) % r; out = out + img[y, x] * W[:, i:i + 1]
    return out
def stitches(d, a, period=.0088, length=.0062, half=.00125):
    """Thread mask and height of a sewn row from distance and arc length: dashes that dive into a pressed groove."""
    x = np.abs((a / period) % 1 - .5) * period; e = np.maximum(x - length / 2 + half, 0); r = np.hypot(e, d); th = step(half * 1.15, half * .75, r); return th, .0010 * np.sqrt(np.clip(1 - (r / half) ** 2, 0, 1)) - .0011 * step(.0042, .0010, d) * (1 - th)
def hide(T, tint, dark, light, wear, lum, seed=0, crack=.5):
    """Worn leather: grain from the scan, dark creases, rubbed edges, scratches, stains."""
    P = T.P; st = T.noise(9, 4, seed=seed); st2 = T.noise(45, 4, seed=seed + 1); cr = np.clip(T.noise(60, 4, ridged=True, seed=seed + 2), 0, 1) ** 3; cs = np.clip(fbm(P * F32([900, 160, 420]) + 7 * T.noise(8, 2)[:, None], 2, .5, True) - .72, 0, 1) * 4 * step(.05, .4, T.noise(16, 3, seed=seed + 4))
    c = rgb(tint) * lum ** 1.15 * (1 + .38 * st + .16 * st2)[:, None]; c = mix(c, rgb(dark), np.clip(.55 * cr * crack + .8 * np.clip(-T.cv, 0, 1) + .55 * (1 - T.ao) + .3 * step(.15, .5, -st), 0, .92)); c = mix(c, rgb(light) * lum, np.clip(wear * np.clip(1.5 * T.cv + .25 * st2, 0, 1) + .35 * cs * wear, 0, .85)); h = -.00055 * cr * crack - .0002 * cs + .0004 * st2; return c, h, np.clip(.60 + .12 * st - .16 * np.clip(T.cv, 0, 1) * wear + .15 * cr, .3, .95)

def paint(T):
    n = len(T.P); diff = load_tex('diff'); lum = tri(diff / diff.mean((0, 1)), T.P, T.N, .20); T.cv = np.clip(T.curv(.004) * .7 + T.curv(.012) * .8, -1, 1); D = lambda *names: np.min([T.dist(x, False) for x in names], 0); sk = T.skin
    parts = dict(glove=['hand', 'thumb', 'thenar', 'hypothenar', *[f'fg{i}' for i in range(4)]], wstrap=['wrist_strap'], cuff=['cuff', 'cuff_rim'], band=['cuff_band'], cloth=['cloth'], pad=['pad'], skirt=['skirt'], pommel=['pommel', 'boss'], roll=['roll']); ds = np.stack([D(*v) for v in parts.values()]); ds[list(parts).index('cloth')] += .0012; near = ds.argmin(0); ids = {k: (near == i) & sk for i, k in enumerate(parts)}
    col, h, rg, metal = np.zeros((n, 3), np.float32), np.zeros(n, np.float32), np.full(n, .7, np.float32), np.zeros(n, np.float32)
    def put(m, r):
        for a, b in zip((col, h, rg), r): a[m] = b[m]
    leather = {k: hide(T, *v, lum, seed=i, crack=c) for i, (k, v, c) in enumerate((('glove', ('#35261c', '#0f0b08', '#7a5a40', .75), .9), ('saddle', ('#6e4224', '#1d110a', '#b07c4e', .9), .6), ('roll', ('#4d2c18', '#160d08', '#9a6a42', 1.), .5), ('cuff', ('#57351f', '#170e08', '#9c6c45', .85), .8), ('strap', ('#5e3a20', '#180f09', '#a87648', .8), .7)))}
    put(ids['glove'], leather['glove']); put(ids['pommel'] | ids['skirt'], leather['saddle']); put(ids['roll'] | ids['wstrap'] | ids['band'], leather['roll']); put(ids['cuff'], leather['cuff']); put(T.mat == LEATHER, leather['strap'])
    # knuckles and fingertips rubbed pale and smooth
    kn = np.minimum(T.dist('knuckle', False), T.dist('pip', False)); w = step(.004, -.002, kn + .003 * T.noise(120, 3)) * ids['glove']; col[:] = mix(col, rgb('#6b4d37') * lum, w * .55); rg -= .12 * w
    # sleeve: coarse twill, faded on the folds
    m = ids['cloth']; ax = unit(ELBOW - WRIST); q = T.P - F32(WRIST); s = q @ F32(ax); u = unit(HU - ax * (HU @ ax)); v = np.cross(ax, u); an = np.arctan2(q @ F32(v), q @ F32(u)) * .055; f = 2 * math.pi / .0021; tw = np.sin((s + an) * f); wf = np.sin((s - an) * f * 1.02); wv = np.maximum(tw, .75 * wf); sl = T.noise(500, 2)
    cc = rgb('#6d5f45') * (1 + .16 * wv + .16 * sl + .30 * T.noise(12, 4) + .10 * T.noise(60, 3))[:, None]; cc = mix(cc, rgb('#241d13'), np.clip(.75 * np.clip(-T.cv, 0, 1) + .7 * (1 - T.ao) + .5 * step(.1, .5, T.noise(7, 4, seed=5)), 0, .85)); cc = mix(cc, rgb('#a3946f'), np.clip(T.cv, 0, 1) * .42); put(m, (cc, .00022 * wv + .00008 * sl, np.full(n, .93)))
    # pad: thick brown felt with a leather binding
    m = ids['pad']; ft = T.noise(260, 4); cc = rgb('#33241a') * (1 + .5 * ft + .35 * T.noise(14, 4))[:, None]; put(m, (cc, .0010 * ft + .0009 * T.noise(700, 2), np.full(n, .95)))
    # sewn seams ----------------------------------------------------
    th, sh = np.zeros(n, np.float32), np.zeros(n, np.float32)
    def sew(L, mask, r=.012, snap=.03, **kw):
        nonlocal th, sh
        L = lerp_path(np.array(L), 60); L = T.S.project(L, snap, .002, 8)[0]; d, a = along(L, T.P, r); t, z = stitches(d, a, **kw); m = mask & (d < r); th = np.where(m, np.maximum(th, t), th); sh = np.where(m & (np.abs(z) > np.abs(sh)), z, sh)
    arch = [(0, -.425, .69), (.07, -.402, .684), (.135, -.420, .668), (.20, -.480, .645), (.255, -.580, .62), (.29, -.69, .60)]; pm = ids['pommel']
    for dz in (.036, .047, -.030): sew([P_(x, y + .012, z + dz) for x, y, z in arch], pm)
    sew([on_body(z, a, .05)[0][0] for z, a in zip(np.full(14, -.142), np.linspace(0, 92, 14))], ids['skirt']); sew([on_body(z, a, .05)[0][0] for z, a in zip(np.full(14, -.152), np.linspace(0, 92, 14))], ids['skirt']); sew([on_body(z, a, .034)[0][0] for z, a in zip(np.full(14, -.074), np.linspace(0, 92, 14))], ids['pad'], period=.012, length=.008, half=.0015)
    g = ids['glove'] | ids['wstrap']; fine = dict(period=.0044, length=.0030, half=.00072)
    for i, (a, r, l) in enumerate(FINGER):
        o = (0, .003, 0, -.006)[i]
        for sd in (-1, 1): sew([hand(a + sd * r * .80, f, uu) for f, uu in ((-.016, .055 + o), (.0, .055 + o), (.018, .049 + o), (.012 + .032 * l, .036), (.018 + .036 * l, .016), (.018 + .034 * l, -.006))], g, .006, .012, **fine)
    for a0, a1 in ((-.024, -.014), (.0, .002), (.024, .017)):
        for e in (-.0014, .0014): sew([hand(a0 + e + (a1 - a0) * t, -.022 - .050 * t, .054) for t in np.linspace(0, 1, 8)], g, .006, .014, **fine)
    sew([hand(-.030 - .020 * t, -.074 + .055 * t, .040 - .014 * t) for t in np.linspace(0, 1, 8)], g, .006, .014, **fine)
    C = lambda t, a, r: WRIST + ax * t + (u * math.cos(a) + v * math.sin(a)) * r
    for t, r in ((.105, .055), (.030, .036)): sew([C(t, a, r) for a in np.linspace(-math.pi, math.pi, 30)], ids['cuff'], .010, .02, period=.0066, length=.0046, half=.00095)
    sew([C(t, .9, .03 + .25 * t) for t in np.linspace(.03, .108, 8)], ids['cuff'], .010, .02, period=.0066, length=.0046, half=.00095)
    # straps carry two sewn rows, punched holes and a dark cut edge
    m = T.mat == LEATHER; s, x = T.aux[:, 0], np.abs(T.aux[:, 1]); eid = T.M['eid'][T.tri]; hw = np.ones(n)
    if m.any():
        t, z = stitches(np.where(m, np.abs(x - .74) * .018, 1.), s); wide = np.bincount(T.M['eid'] + 1)[eid + 1] > 200; th = np.where(m & wide, t, th); sh = np.where(m & wide, z, sh); ed = step(.93, 1., x) * m; col[:] = mix(col, rgb('#1c110a'), ed * .8); ho = step(.0036, .0026, np.hypot((s % .034) - .017, x * .018)) * m * wide * step(.10, .12, s % .30); col[:] = mix(col, rgb('#080504'), ho); h -= .0016 * ho; h -= .0008 * step(.88, 1, x) * m
    col[:] = mix(col, rgb('#c2a678') * (1 + .35 * T.noise(700, 2) + .35 * T.noise(30, 3))[:, None], th * .92); h += sh; rg[:] = mix(rg, .85, th)
    # grips: cord-like leather wrap; metal
    m = T.mat == WRAP; a, b = T.aux[m, 0], T.aux[m, 1]; L = .47; ph = (a * L / .0105 + b) % 1; rd = np.abs(ph - .5) * 2; r = leather['roll']; rubbed = T.noise(30, 3)[m]; cw = r[0][m] * (1.15 - .75 * step(.6, 1., rd))[:, None] * (1 + .3 * rubbed)[:, None]; col[m] = cw; h[m] = .0016 * np.sqrt(np.clip(1 - rd ** 2, 0, 1)) + r[1][m]; rg[m] = np.clip(.50 + .2 * rd, 0, 1)
    m = T.mat == METAL; g1, g2 = T.noise(40, 4)[m], T.noise(300, 3)[m]; tar = np.clip(step(-.05, .45, g1 + .3 * g2), 0, 1); col[m] = ramp('#b9a477', '#4a3b26', tar) * (1 + .15 * g2)[:, None]; rg[m] = np.clip(.30 + .32 * tar + .1 * g2, .15, .9); metal[m] = 1 - .45 * tar; h[m] = .0004 * g2 - .0002 * tar
    return dict(color=np.clip(col, 0, 1), rough=np.clip(rg, .08, 1), height=h, thin=metal)
