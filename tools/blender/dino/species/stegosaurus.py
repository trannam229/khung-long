"""Stegosaurus stenops, adult, 8 m: high hips, low small head, 17 plates in two alternating rows, four tail spikes."""
from _quad import *

META = dict(length=8, height=3.5, gait='quad', headSize=.62)
VOXEL, VOXEL1 = .009, .017
DETAIL = .24; MASK = [1, .25, 0, 0, .2, .10, .12]; GLOW = [0, 0, 0, 0, 0, .38, 0]
HEAD, PITCH, OPEN, SCALE, JAW = (0, 1.16, 2.72), 16, 15, 1.22, (0, -.062, .02)
FACE = ((0, 1.10, 2.98), .46)
F = [(.40, 1.22, 1.02), (.54, .74, .76), (.46, .26, .98), (.46, .09, 1.05)]
H = [(.38, 2.00, -.78), (.50, 1.04, -.42), (.46, .36, -.76), (.46, .11, -.60)]
TIPS = (.46, .03, 1.22), (.46, .03, -.37)
BODY = [(0, 1.92, -5.00, .012, .012, .012), (0, 1.90, -4.55, .055, .065, .075), (0, 1.86, -3.9, .095, .125, .15, 2, .1), (0, 1.84, -3.1, .15, .20, .25, 2, .12), (0, 1.88, -2.35, .22, .30, .38, 2, .14), (0, 1.94, -1.65, .36, .44, .60, 2.1, .16), (0, 1.94, -1.0, .52, .62, .78, 2.1, .20), (0, 1.85, -.35, .64, .72, .82, 2.1, .22),
        (0, 1.70, .30, .66, .68, .80, 2.1, .22), (0, 1.52, .90, .54, .56, .66, 2.1, .18), (0, 1.34, 1.40, .37, .38, .46, 2.1, .10), (0, 1.24, 1.85, .23, .235, .28, 2.1), (0, 1.20, 2.25, .165, .17, .195, 2.1), (0, 1.18, 2.58, .135, .14, .15, 2.1)]
SP, NK, TL = [(1.96, -.25), (1.80, .30), (1.60, .85)], [(1.40, 1.32), (1.26, 1.78), (1.21, 2.28)], [(1.95, -1.35), (1.88, -2.0), (1.85, -2.65), (1.86, -3.3), (1.89, -3.95), (1.91, -4.5)]
BONES = sorted([(z, f'tail{i + 1}') for i, (_, z) in enumerate(TL)] + [(z, f'neck{i + 1}') for i, (_, z) in enumerate(NK)] + [(z, f'spine{i + 1}') for i, (_, z) in enumerate(SP)])
def bone_at(z):
    """Bone that carries the skin at z: the joint nearest behind it (trunk, neck) or in front of it (tail)."""
    if z < TL[0][1]: return [n for q, n in BONES if n[0] == 't' and q >= z][0]
    return ([n for q, n in BONES if n[0] != 't' and q <= z] or ['hips'])[-1]
top = lambda z: float(np.interp(z, [b[2] for b in BODY], [b[1] + b[4] for b in BODY]))
#        z      h    w (half)  : 17 plates, small and round on the neck, tallest over the hips
PLATES = [(2.46, .17, .085), (2.24, .22, .11), (2.00, .28, .14), (1.73, .35, .17), (1.44, .43, .20), (1.12, .52, .235), (.78, .60, .27), (.42, .68, .30), (.04, .80, .34), (-.36, .90, .375), (-.78, .95, .39), (-1.20, .92, .38), (-1.62, .80, .34), (-2.02, .65, .285), (-2.42, .50, .23), (-2.80, .38, .185), (-3.16, .27, .14)]

def plate(S, z, h, w, side, lod, r):
    """Blade with a lens section: two skins that share one UV island. aux = (across 0..1, up 0..1)."""
    nu, nv = ((9, 13), (5, 6))[lod]; V = np.linspace(0, 1, nv) ** .9; U = np.linspace(-1, 1, nu); y0 = top(z); sl = (top(z + .15) - top(z - .15)) / .3; q = np.random.default_rng(int(z * 100 + 900)); lean = q.uniform(8, 13); tw = q.uniform(-7, 7); back = .16 + q.uniform(-.04, .05)
    prof = pchip(np.array([0, .16, .40, .66, .86, .96, 1.]), np.array([[.60], [.84], [1.], [.84], [.50], [.20], [.0]]), V)[:, 0]; G = np.zeros((nu, nv, 3)); th = np.zeros((nu, nv)); n = np.array([math.sin(9.1 * v + z * 7) * .025 + math.sin(23 * v + z * 5) * .014 for v in V])
    for i, u in enumerate(U):
        for j, v in enumerate(V):
            a = w * prof[j] * u * (1 + n[j] * (1 if u > 0 else -.7)) - back * h * v ** 1.3; b = h * 1.10 * v - h * .10 - .05; G[i, j] = (0, b + sl * a * (1 - v), a); th[i, j] = (.024 * (h / .86) + .003) * (1 - abs(u) ** 2.4) ** .6 * (1 - .75 * v) * (1 - v ** 9) * (1 + .5 * step(.2, 0, v)); G[i, j, 0] = .05 * h * math.sin(2.2 * u * (1 - v ** 3) + z * 3) * v
    R = rot(-math.degrees(math.atan(sl)) * .6, tw, -lean * side); o = V3(side * (.035 + .10 * w / .37), y0, z); aux = np.stack(np.meshgrid((U + 1) / 2, V, indexing='ij'), -1).reshape(-1, 2); s_ = np.r_[0, np.cumsum(np.diff(V))] * h * 1.1; uv = np.array([[w * prof[j] * u, s_[j]] for u in U for j in range(nv)])
    Q = np.array([f for i in range(nu - 1) for j in range(nv - 1) for a in [i * nv + j] for f in ((a, a + nv, a + nv + 1), (a, a + nv + 1, a + 1))])
    for sg in (1, -1):
        P = G.copy(); P[..., 0] += sg * th; N = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)); N = unit(N) * np.sign(N[..., :1] * sg + 1e-12); N[:, -1] = N[nu // 2, -2]; N[0], N[-1] = unit(N[1] + N[0] * .4), unit(N[-2] + N[-1] * .4); f = Q if np.cross(P[1, 0] - P[0, 0], P[0, 1] - P[0, 0])[0] * sg > 0 else Q[:, ::-1]
        S._piece(o + P.reshape(-1, 3) @ R.T, f, uv, aux, MEMBRANE, bone_at(z), .95, N=(N.reshape(-1, 3) @ R.T), once=True); S.extra[-1]['lod'] = lod

def sculpt(S):
    S.tube('body', BODY, 'body')
    S.blob('ilium', (.26, 2.30, -.75), (.20, .20, .66), 'body', .2, yaw=2); S.tube('epaxial', [(.02, 1.98, -4.2, .03), (.06, 2.03, -3.1, .06), (.11, 2.26, -1.8, .10), (.14, 2.50, -.9, .13), (.14, 2.46, -.2, .13), (.13, 2.24, .5, .12), (.11, 1.92, 1.05, .10), (.08, 1.55, 1.6, .07)], 'body', .11)
    S.muscle('scapula', [(.42, 1.10, 1.16), (.60, 1.46, .92), (.46, 1.98, .42)], .15, 'body', .14, flat=.55, tendon=.55); S.blob('pectoral', (.16, 1.05, 1.12), (.30, .23, .33), 'body', .2, pitch=20); S.blob('gut', (0, 1.26, -.05), (.52, .34, .80), 'body', .25)
    S.muscle('neck_side', [(.34, 1.25, 1.22), (.22, 1.20, 1.75), (.13, 1.17, 2.35)], .13, 'body', .1, flat=.8, tendon=.5); S.muscle('cfl', [(.03, 1.78, -3.5), (.15, 1.78, -2.4), (.33, 1.72, -1.5), (.44, 1.62, -.95)], .22, 'body', .09, flat=.62, belly=.7, tendon=.15)
    head(S); limbs(S); r = np.random.default_rng(6)
    for z, w in ((-.30, .05), (-.08, .06), (.14, .05), (.35, .06), (.55, .045)): S.line('rib', [(.42, 2.2, z - .05), (.64, 1.80, z), (.65, 1.42, z + .04), (.42, 1.02, z + .10)], .10 * w, w)
    for i in range(9): z = 1.35 + .12 * i; q = np.interp(z, [1.3, 2.4], [.42, .17]); y = np.interp(z, [b[2] for b in BODY], [b[1] for b in BODY]); S.line('fold', [(q * math.sin(a), y - q * 1.1 * math.cos(a), z + .3 * q * math.cos(a)) for a in np.linspace(0, 2.0, 7)], -.007 * r.uniform(.6, 1.5), .018)
    for i in range(7): S.line('fold', [(.56, 1.75 - .02 * i, .38 - .05 * i), (.66, 1.45, .40 - .05 * i), (.56, 1.10, .50 - .04 * i)], -.006 * r.uniform(.4, 1.5), .030)
    for i in range(6): S.line('fold', [(.50, 1.85, -.30 + .045 * i), (.62, 1.45, -.34 + .045 * i), (.50, 1.12, -.36 + .045 * i)], -.006 * r.uniform(.4, 1.5), .030)
    for lod in (0, 1):
        for i, (z, h, w) in enumerate(PLATES): plate(S, z, h, w, 1 if i % 2 else -1, lod, r)
    for i, (z, h, w) in enumerate(PLATES): S.blob('collar', (.035 + .10 * w / .37, top(z) - .02, z), (.035 + .02 * h, .05 * h + .02, w * .62), 'body', .05)
    for z, l, a in ((-4.12, .78, 30), (-4.58, .70, 42)):                                  # thagomizer: outwards, back, slightly up
        t = math.radians(a); y = float(np.interp(z, [b[2] for b in BODY], [b[1] for b in BODY])) + .02; o = V3(.05, y, z); d = unit(V3(math.cos(t), .30, -math.sin(t))); S.tube('spike_root', [(*(o), .060, .070), (*(o + d * .07), .060, .066), (*(o + d * .12), .050, .055)], 'body', .05)
        horn(S, [(*(o + d * .06), .056, .062), (*(o + d * l * .35), .044, .048), (*(o + d * l * .70 + (0, .018, -.015)), .026, .028), (*(o + d * l * .92 + (0, .045, -.03)), .010, .011), (*(o + d * l + (0, .06, -.04)), .002, .002)], HORN, bone_at(z), 10, 12, boost=1.2)

def head(S):
    with S.at(HEAD, PITCH, scale=SCALE):
        S.tube('skull', [(0, .0, -.07, .072, .068, .072, 2.1), (0, .0, .03, .088, .078, .085, 2.3, .05), (0, .0, .12, .086, .075, .085, 2.4, .12), (0, -.010, .21, .066, .060, .070, 2.5, .12), (0, -.022, .29, .050, .048, .055, 2.4, .08), (0, -.034, .355, .040, .036, .045, 2.3), (0, -.046, .395, .028, .022, .033, 2.1)], 'head', .03, cap=(.03, .018))
        S.muscle('temporal', [(.05, .045, -.05), (.075, .02, .02), (.08, -.035, .06)], .032, 'head', .03, flat=.8); S.blob('cheek', (.066, -.055, .17), (.022, .032, .085), 'head', .03, yaw=-12); S.blob('fossa', (.085, .005, .225), (.018, .024, .04), None, .025, 'sub', yaw=-16)
        with S.at(JAW, OPEN): S.tube('jaw', [(0, -.022, -.03, .055, .028, .034, 2.2), (0, -.030, .06, .070, .030, .042, 2.4), (0, -.030, .16, .058, .028, .040, 2.4), (0, -.026, .25, .043, .025, .034, 2.4), (0, -.022, .315, .034, .021, .028, 2.3), (0, -.018, .350, .022, .015, .020, 2.1)], 'jaw', .010, cap=(.02, .016))
        S.muscle('adductor', [(.068, -.01, .03), (.072, -.07, .05), (.058, -.125, .045)], .034, 'head', .025, flat=.7, tendon=.6)
        S.muscle('cheek2', [(.064, -.02, .085), (.066, -.085, .090), (.050, -.130, .080)], .026, 'head', .02, flat=.7, tendon=.7)
        S.tube('mouth', [(0, -.092, .11, .046, .018, .024, 2.4), (0, -.094, .19, .042, .030, .028, 2.6), (0, -.096, .27, .032, .032, .028, 2.6), (0, -.098, .335, .024, .028, .028, 2.4), (0, -.100, .375, .013, .018, .024, 2.2)], None, .005, 'sub', cap=(.02, .025))
        with S.at(JAW, OPEN): S.tube('mouth', [(0, .004, .09, .046, .020, .022, 2.4), (0, .004, .17, .040, .022, .024, 2.6), (0, .004, .25, .029, .022, .022, 2.6), (0, .006, .305, .020, .020, .018, 2.4), (0, .007, .335, .010, .015, .014, 2.2)], None, .005, 'sub', cap=(.02, .025)); S.tube('tongue', [(0, -.018, .08, .026, .012, .014), (0, -.015, .18, .022, .010, .012), (0, -.012, .27, .010, .006, .01)], 'jaw', .008)
        eye(S, (.070, .024, .115), .020, (.93, .08, .34), brow=.9); S.blob('nostril', (.052, .004, .305), (.010, .013, .018), None, .010, 'sub', pitch=20, yaw=-18); S.line('nostril_rim', [(.055, -.012, .285), (.052, .020, .285), (.047, .026, .31), (.044, .012, .33)], .004, .008)
        S.line('beak_edge', [(.045, .02, .262), (.055, -.02, .262), (.053, -.06, .262)], -.004, .008)

def limbs(S):
    a, b, c, d = F
    S.tube('uparm', [(.36, 1.34, 1.02, .15, .18, .21), (*a, .155, .18, .20), (.50, .96, .86, .130, .145, .155), (*b, .105, .115, .125)], 'arm', .13, up=UP, cap=(.15, .08)); S.muscle('deltoid', [(.46, 1.44, 1.08), (.58, 1.06, 1.00), (.54, .80, .84)], .12, 'arm', .08, flat=.65, tendon=.4); S.muscle('triceps', [(.46, 1.32, .72), (.57, 1.02, .62), (.55, .74, .62)], .125, 'arm', .08, flat=.65, tendon=.45)
    S.blob('olecranon', (.55, .77, .64), (.05, .075, .05), 'arm', .05); S.tube('forearm', [(*b, .102, .108, .115), (.50, .52, .85, .092, .096, .102), (*c, .088, .088, .092)], 'arm', .06, up=UP); S.muscle('extensor', [(.57, .74, .84), (.53, .52, .95), (.47, .32, 1.04)], .06, 'arm', .05, flat=.8, tendon=.4)
    foot(S, 'arm', c, d, .125, .155, .12, [(-44, .9), (-12, 1.1), (18, 1.05), (48, .8)], .050, claw=.34)
    a, b, c, d = H
    S.tube('thigh', [(.34, 2.12, -.78, .17, .36, .38, 2.1), (.42, 1.74, -.70, .19, .35, .38, 2.1), (.48, 1.36, -.55, .165, .24, .27, 2.1), (*b, .125, .14, .16)], 'leg', .15, up=UP, cap=(.15, .08)); S.muscle('quad', [(.40, 2.06, -.42), (.52, 1.55, -.32), (.53, 1.04, -.31)], .165, 'leg', .09, flat=.7, tendon=.45); S.muscle('hamstring', [(.38, 1.95, -1.18), (.48, 1.48, -.94), (.49, .98, -.60)], .165, 'leg', .1, flat=.68, tendon=.4)
    S.blob('patella', (.52, 1.06, -.29), (.065, .08, .045), 'leg', .06); S.tube('shin', [(*b, .118, .125, .145), (.49, .68, -.58, .105, .108, .13), (*c, .096, .096, .104)], 'leg', .06, up=UP); S.muscle('gastroc', [(.50, 1.0, -.54), (.49, .70, -.70), (.46, .42, -.84)], .115, 'leg', .06, flat=.85, tendon=.3, belly=.35)
    foot(S, 'leg', c, d, .142, .19, .14, [(-30, 1.05), (2, 1.15), (34, 1.0)], .062, claw=.36)
    r = np.random.default_rng(8)
    for (x, y, z), w, n, J in ((F[1], .112, 6, F), (F[2], .092, 5, F), (H[1], .135, 6, H), (H[2], .10, 6, H)):
        for i in range(n): yy = y + (i - n / 2) * .042; zz = np.interp(yy, [J[2][1], J[1][1], J[0][1]], [J[2][2], J[1][2], J[0][2]]); S.line('fold', [(x + w * math.sin(q), yy + .015 * math.cos(q * 2 + i), zz + w * math.cos(q)) for q in np.linspace(-.1, 2.7, 7)], -.006 * r.uniform(.5, 1.5), .014)

def rig(K):
    J = V3(*HEAD) + rot(PITCH) @ V3(*JAW) * SCALE
    rig_quad(K, (1.98, -.80), SP, NK, HEAD, (J, J + rot(PITCH + OPEN) @ V3(0, 0, .5)), TL, BODY[0][:3], F, H, TIPS, ((.35, 1.5, -.05), (.52, .70, .80)), soft=.07, head_soft=.014)
TRIS = (30000, 5600); KEEP_DENSE = True
DENSE = [((0, 1.10, 2.95), (.20, .28, .40), .95), ((.08, 1.14, 2.87), (.07, .07, .07), 1), ((.46, .1, 1.08), (.22, .22, .28), .4), ((.46, .1, -.52), (.22, .22, .3), .4)]
UV = quad_uv(6, 3, 3, F, H, head=1.9)

def paint(T):
    z, y = T.P[:, 2], T.P[:, 1]; up = T.up; body = 1 - T.region('head', 'jaw'); n = T.noise(1.1, 4)
    # moss-brown back with dark net and rows of cream spots, buff belly
    net = step(.35, .75, T.noise(1.9, 4, ridged=True, seed=2)) * step(-.5, .2, up + .3 * n) * body * step(.6, 1.2, y); sd, _, si = T.cells(.24, 1., .8); spot = step(.68, 1.0, sd + .30 * T.noise(8, 4)) * (si > .35) * step(-.35, .1, up) * step(.98, .7, up) * body * step(1.1, 1.5, y)
    d = skin(T, '#403c2d', '#6e6246', '#b8a37e', net * .60, '#26231b', scale=.022, wrinkle=1.2, feature=.7, mud='#4d3d2b', mud_height=.36, crack=.25, claw=('#1f1a16', '#574a3a'), iris=('#a07028', '#38200a'), pupil=.32, rough=.66, mouth_edge=.005); c = d['color']
    c[:] = mix(c, rgb('#ab9465') * (1 + .4 * T.noise(12, 3))[:, None], spot * .55 * T.skin); gd, ge, gi = T.cells(.045, .8); gul = step(.45, .85, gd) * step(.3, .6, gi) * step(.05, -.45, up) * step(1.15, 1.5, z) * body; c[:] = mix(c, rgb('#a89673') * (1 + .3 * T.noise(30, 2))[:, None], gul * .6); d['height'] += .007 * gul * T.skin
    m = T.mat == MEMBRANE; u, v = T.aux[m, 0] * 2 - 1, T.aux[m, 1]; P = T.P[m]; w = fbm(P * 5, 3); e = np.maximum(np.abs(u) ** 3, step(.55, 1.02, v)); hgt = v * 1.0
    # vessels climb from the base and fork towards the rim
    fan = np.arctan2(u * .9, v + .35); wx, wy = fbm(P * 4 + 3, 3), fbm(P * 4 + 19, 3); g = lambda f, s, st: step(.62, .97, fbm(np.c_[fan * f + wx * 1.5, hgt * st + wy * 1.1, P[:, 2] * .3 + s], 2, .4, True)); ves = np.maximum.reduce([g(3.2, 1, 1.9) * step(1.0, .6, v), g(6.5, 5, 4.2) * step(.05, .3, v) * .75, g(13, 9, 9) * .4]); q = fbm(P * 7, 4); q2 = fbm(P * 45, 3)
    pc = mix(np.tile(rgb('#74503c'), (m.sum(), 1)), rgb('#a8845c'), step(-.3, .45, w + .5 * v - .2)); pc = mix(pc, rgb('#3f3429'), step(.45, .0, v + .12 * w) * .75); bar = step(.1, .5, np.sin(v * 13 + w * 5 + 1.5) + .5 * q) * step(.98, .6, v); pc = mix(pc, rgb('#54382a'), bar * .5); pc = mix(pc, rgb('#42190f'), ves * .62); pc = mix(pc, rgb('#b9a582'), step(.55, .95, e + .25 * q) * .62); pc = mix(pc, rgb('#3a2c20'), step(.90, 1.0, e + .10 * q) * .5)
    c[m] = np.clip(pc * (1 + .40 * q + .25 * q2)[:, None], 0, 1); d['rough'][m] = .50 + .15 * q + .12 * step(.5, 1, e); d['height'][m] = .0060 * ves + .0030 * q + .0022 * q2 + .002 * np.sin(e * 30) * step(.5, .8, e)
    L = local(T, HEAD, PITCH, SCALE); h = np.clip((T.region('head') + T.region('jaw')) * T.skin, 0, 1) * (1 - T.mouth); beak = step(.255, .272, L[:, 2] + .006 * T.noise(30, 2) - .02 * step(-.10, -.16, L[:, 1])) * h; f = T.noise(14, 4, stretch=(4, 1, 4)); c[:] = mix(c, rgb('#2e2721') * (1 + .8 * f)[:, None], beak * .92); d['rough'] = mix(d['rough'], .40 + .2 * np.abs(f), beak); d['height'] = mix(d['height'], .0012 * f, beak)
    chk = step(.0, -.045, L[:, 1]) * h * (1 - beak); c[:] = mix(c, rgb('#b79f74') * (1 + .4 * T.noise(16, 3))[:, None], chk * .5); r = np.linalg.norm((L - F32([.070, .024, .115])) / F32([.05, .032, .065]), axis=1) + .4 * T.noise(20, 3); c[:] = mix(c, c * .4, step(1.25, .5, r) * h * .85)
    c[:] = mix(c, c * .10, step(.005, -.004, T.dist('nostril', False)) * T.skin); d['height'] *= (1 - .45 * h) * (step(-.006, .018, T.dist('almond', False)) * .999 + .001)
    c[:] = np.clip(c, 0, 1) ** .84                                                  # lift the dark tones: the player mostly sees the animal against the sun
    lipline(T, d, .010); lids(T, d, .024); keratin(T, d, T.mat == HORN, '#5b4d3b', '#c3ad85', blend=(.05, .7), rings=16); return d
def DETAIL_AT(V): L = (V - F32(HEAD)) @ F32(rot(PITCH)) / SCALE; return 1 - .92 * step(.235, .275, L[:, 2])

def base(p): p.rot('jaw', -OPEN - 1.5)
def clips(A):
    def call(p, t, spine, neck, tail):
        base(p); up = pulse(t, .02, .18, .24, .36); out = pulse(t, .22, .36, .74, .97); sh = math.sin(2 * math.pi * 8 * t) * pulse(t, .34, .42, .64, .78); lash = pulse(t, .30, .44, .70, .92)
        p.move('hips', .05 * math.sin(2 * math.pi * 2 * t) * lash, -.04 - .05 * out, -.05 * up); p.rot('hips', 1 * out, 6 * math.sin(2 * math.pi * 2 * t) * lash); p.spread(spine, 2 * up - 1 * out, -7 * math.sin(2 * math.pi * 2 * t) * lash); p.spread(neck, 14 * up - 20 * out, 12 * out + 2 * sh); p.rot('head', 4 * up - 16 * out, 4 * out, 2 * sh); p.rot('jaw', 24 * out + 2 * sh); p.scale('ribs', 1 + .05 * up - .02 * out, 1 + .03 * up, 1)
        for i, b in enumerate(tail): p.rot(b, -2.2 * out, 13 * math.sin(2 * math.pi * 2 * t - .55 * i - .6) * lash)       # tail lash with the spikes
        A.stand(p)
    return quad_clips(A, F, H, TIPS, 3, 3, 6, base,
        walk=dict(T=1.75, duty=.68, L=.98, lift=.13, phases=dict(leg_l=0, arm_l=.25, leg_r=.5, arm_r=.75), bob=.014, sway=.05, roll=2.2, yaw=3.2, nod=3, drop=.05, narrow=.09, tail_yaw=30, scap=.08, jaw=.3),
        run=dict(T=.86, duty=.50, L=1.22, lift=.20, phases=dict(leg_l=0, arm_l=.46, leg_r=.5, arm_r=.96), bob=-.022, sway=.035, roll=2.0, yaw=3.5, nod=3, drop=.10, narrow=.12, tail_yaw=24, tail_up=6, scap=.10, jaw=2),
        idle=dict(sway=.04, look=24, graze=22, tail=46), call=call)
