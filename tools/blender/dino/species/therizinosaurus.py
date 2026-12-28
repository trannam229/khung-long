"""Therizinosaurus cheloniformis, 9 m along the spine, 5 m tall: upright pot-bellied biped, wide hips, slim neck, small beaked head, four-toed feet,
and three scythe claws of 65-70 cm on each hand. Shaggy filaments everywhere but face, shins, hands and feet; a long fringe hangs from the arms."""
from lib import *
from lib import _exp, _log
from _quad import eye, horn, lids

META = dict(length=9.0, height=5.0, gait='biped', headSize=.62)
VOXEL, VOXEL1, DETAIL = .0095, .016, .28
HEAD, PITCH, SK, OPEN, JAW, JAW_SHUT = (0, 4.87, 2.00), 14, .66, 20, (0, -.16, .04), -24.5
FACE = ((0, 4.76, 2.30), .44)
HIP, KNEE, ANKLE, BALL = (.44, 2.62, -.22), (.68, 1.78, .42), (.58, .66, -.12), (.59, .18, .10)
TOES = dict(toe1=[(.45, .14, .10), (.33, .11, .27), (.26, .095, .40)], toe2=[(.51, .17, .16), (.46, .13, .46), (.43, .11, .66)], toe3=[(.62, .18, .17), (.64, .135, .52), (.65, .115, .75)], toe4=[(.71, .16, .12), (.82, .125, .38), (.88, .11, .54)])
SH, EL, WR = V3(.50, 3.18, 1.28), V3(.86, 2.54, 1.02), V3(.78, 2.32, 1.72)
HAND, PALM = unit(V3(-.06, -.74, .67)), unit(V3(-1, 0, -.09))                     # rest direction of the fingers, and where the palm faces (inwards, as in all theropods)
FAN = unit(np.cross(PALM, HAND)) * -1                                              # from finger 3 to finger 1
FING = {f'fing{i + 1}': (WR + HAND * (.30 - abs(k) * .3) + FAN * k, unit(HAND + FAN * a), l, c) for i, (k, a, l, c) in enumerate(((.105, .20, .17, .70), (.0, .02, .20, .74), (-.095, -.15, .16, .64)))}      # knuckle, direction, finger, claw
BODY = [(0, 2.36, -4.25, .014, .014, .014), (0, 2.37, -3.7, .068, .068, .075), (0, 2.41, -2.95, .13, .13, .15), (0, 2.49, -2.1, .21, .20, .26), (0, 2.58, -1.35, .33, .31, .42, 2.1), (0, 2.68, -.75, .49, .45, .60, 2.2), (0, 2.74, -.20, .62, .54, .70, 2.2), (0, 2.80, .30, .74, .60, .84, 2.2),
        (0, 2.94, .74, .77, .60, .90, 2.15), (0, 3.14, 1.10, .66, .53, .78, 2.1), (0, 3.36, 1.34, .46, .40, .53), (0, 3.62, 1.51, .29, .30, .33), (0, 3.94, 1.62, .205, .225, .23), (0, 4.28, 1.70, .165, .175, .18), (0, 4.58, 1.78, .145, .155, .16), (0, 4.80, 1.90, .135, .145, .155), (0, 4.89, 2.04, .13, .12, .15)]
UPB = (0, .7071, -.7071)                                                           # "up" hint that also works where the neck stands vertical
lin = lambda c: np.asarray(rgb(c) if isinstance(c, str) else c) ** 2.2
R0 = rot(PITCH); local = lambda P: (np.asarray(P) - np.array(HEAD)) @ R0 / SK      # skull frame

def along(BODY, n=160):
    """Curved body axis -> fn(P) = (share of the length 0 tail .. 1 head, height -1 belly .. 1 back, tangent, up)."""
    B = np.array([b[:6] for b in BODY], float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(B[:, :3], axis=0), axis=1))]; A = pchip(t, B, np.linspace(0, t[-1], n)); D = unit(np.gradient(A[:, :3], axis=0)); U = np.c_[D[:, 0], D[:, 2], -D[:, 1]]
    def fn(P):
        P = np.atleast_2d(P); y, z = F32(P[:, 1]), F32(P[:, 2]); best, i = np.full(len(P), 1e9, np.float32), np.zeros(len(P), int)
        for k in range(n): d = (y - A[k, 1]) ** 2 + (z - A[k, 2]) ** 2; m = d < best; best[m] = d[m]; i[m] = k
        h = (y - A[i, 1]) * U[i, 1] + (z - A[i, 2]) * U[i, 2]; return i / (n - 1), h / np.maximum(np.where(h > 0, A[i, 4], A[i, 5]), .06), D[i], U[i]
    return fn
spine_of = along(BODY)

def sculpt(S):
    S.tube('body', BODY, 'body', up=UPB)
    S.blob('ilium', (.36, 2.98, -.12), (.22, .22, .62), 'body', .20, pitch=-8, yaw=6); S.blob('gut', (0, 2.30, .72), (.66, .46, .74), 'body', .30, pitch=-18); S.blob('pectoral', (.14, 2.84, 1.50), (.36, .30, .24), 'body', .22, pitch=-40)
    S.tube('epaxial', [(.02, 2.50, -2.9, .04), (.08, 2.66, -1.8, .08), (.14, 2.99, -.75, .13), (.17, 3.22, .05, .15), (.18, 3.40, .55, .15), (.16, 3.55, .92, .13), (.10, 3.74, 1.24, .08), (.05, 4.00, 1.50, .04)], 'body', .12)
    S.muscle('scapula', [(.50, 3.10, 1.36), (.62, 3.32, 1.02), (.52, 3.38, .50)], .13, 'body', .16, flat=.6, tendon=.5); S.muscle('ischium', [(.12, 2.30, -.30), (.09, 1.98, -.55)], .16, 'body', .2, flat=.7)
    S.muscle('cfl', [(.02, 2.42, -2.9), (.14, 2.42, -1.8), (.34, 2.38, -.9), (.44, 2.34, -.30)], .28, 'body', .18, flat=.7, belly=.74, tendon=.08)
    S.muscle('neck_side', [(.32, 3.26, 1.52), (.18, 3.72, 1.64), (.11, 4.28, 1.75), (.09, 4.74, 1.92)], .10, 'body', .12, flat=.7, tendon=.5); S.muscle('throat', [(.03, 3.30, 1.80), (.03, 3.90, 1.84), (.03, 4.40, 1.88), (.03, 4.68, 2.06)], .08, 'body', .09, tendon=.6)
    theropod_leg(S, HIP, KNEE, ANKLE, BALL, 1.10, TOES, tw=.096, claw=1.25, pad=.05); S.blob('haunch', (.50, 2.34, -.04), (.22, .42, .46), 'leg', .22, pitch=30)
    head(S); arm(S); plumage(S)

def head(S):
    with S.at(HEAD, PITCH, scale=SK):
        S.tube('skull', [(0, .0, -.10, .115, .11, .15, 2.3), (0, .02, .06, .175, .165, .21, 2.4), (0, .02, .22, .185, .170, .238, 2.5, .1), (0, -.01, .38, .150, .150, .220, 2.5, .15), (0, -.045, .54, .112, .118, .172, 2.5, .15), (0, -.075, .70, .098, .098, .134, 2.4, .1), (0, -.100, .84, .090, .086, .122, 2.4), (0, -.130, .95, .076, .070, .108, 2.3), (0, -.168, 1.03, .046, .046, .076, 2.2)], 'head', .06, cap=(.07, .05))
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.035, -.07, .085, .05, .06, 2.3), (0, -.080, .08, .144, .068, .085, 2.4), (0, -.090, .28, .120, .060, .068, 2.5), (0, -.082, .48, .088, .046, .054, 2.5), (0, -.078, .66, .064, .032, .046, 2.4), (0, -.077, .80, .056, .029, .042, 2.3), (0, -.078, .905, .038, .022, .030, 2.2)], 'jaw', .022, cap=(.05, .025))
        S.muscle('adductor', [(.150, .02, .02), (.158, -.15, .08), (.13, -.32, .10)], .075, 'head', .06, flat=.62, tendon=.6); S.muscle('pterygoid', [(.09, -.33, .14), (.10, -.25, .0), (.09, -.12, -.12)], .075, 'jaw', .06, tendon=.6)
        S.blob('jugal', (.145, -.10, .32), (.026, .036, .14), 'head', .07, yaw=-15); S.blob('fossa', (.124, -.02, .52), (.022, .030, .075), None, .04, 'sub', yaw=-12, pitch=8)
        S.tube('ridge', [(.115, .165, .20, .034, .026), (.112, .150, .34, .032, .026), (.080, .085, .50, .022, .018), (.050, .030, .64, .014, .010)], 'head', .05)             # brow that runs out along the snout: a stern look
        S.tube('mouth', [(0, -.215, .18, .066, .03, .05, 2.6), (0, -.215, .36, .064, .045, .06, 3), (0, -.212, .54, .052, .042, .05, 3), (0, -.208, .70, .048, .040, .05, 3), (0, -.212, .84, .052, .034, .05, 2.8), (0, -.228, .95, .042, .024, .04, 2.6)], None, .010, 'sub', cap=(.05, .02))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, -.030, .10, .074, .045, .045, 2.6), (0, -.033, .28, .068, .045, .052, 3), (0, -.033, .48, .054, .045, .044, 3), (0, -.035, .66, .041, .045, .038, 2.8), (0, -.037, .79, .030, .04, .032, 2.6)], None, .010, 'sub', cap=(.04, .02)); S.tube('tongue', [(0, -.078, .12, .046, .018, .022), (0, -.072, .36, .043, .016, .02), (0, -.068, .58, .028, .012, .016), (0, -.066, .70, .012, .007, .01)], 'jaw', .012)
        eye(S, (.128, .050, .285), .064, (.90, .06, .42), brow=.9, open_=(.40, .36), tilt=-10)
        S.blob('nostril', (.066, -.062, .765), (.018, .020, .055), None, .014, 'sub', pitch=14, yaw=8); S.line('nostril_rim', [(.075, -.02, .68), (.074, -.032, .78), (.07, -.07, .85), (.078, -.10, .80), (.085, -.09, .70)], .006, .014)
        S.line('beak_edge', [(.10, .06, .56), (.105, -.04, .60), (.100, -.12, .58), (.09, -.18, .54)], .006, .014)                                                      # step where the keratin starts
        S.line('lip', [(.13, -.195, .26), (.115, -.198, .40), (.088, -.195, .54), (.078, -.196, .70), (.074, -.206, .84), (.058, -.224, .97), (0, -.236, 1.07)], .006, .014, False)

def arm(S):
    f = (0, 0, 1); S.tube('uparm', [(*SH, .17, .22, .21), (*mix(SH, EL, .5), .135, .17, .16), (*EL, .100, .115, .115)], 'arm', .14, up=f); S.muscle('deltoid', [SH + (.03, .10, .02), mix(SH, EL, .45) + (.06, .02, .05), EL], .13, 'arm', .08, flat=.75); S.muscle('triceps', [SH + (.03, -.06, -.16), mix(SH, EL, .5) + (.02, -.03, -.13), EL + (0, .02, -.08)], .12, 'arm', .07)
    S.tube('forearm', [(*EL, .098, .105, .115), (*mix(EL, WR, .35), .096, .105, .11), (*mix(EL, WR, .75), .070, .075, .078), (*WR, .066, .072, .076)], 'arm', .06, up=(0, 1, 0)); S.muscle('extensor', [mix(EL, WR, .02) + (.05, .03, 0), mix(EL, WR, .4) + (.05, .03, 0), WR], .075, 'arm', .05, flat=.8)
    S.tube('palm', [(*WR, .066, .078, .078), (*(WR + HAND * .16), .058, .115, .115), (*(WR + HAND * .28), .056, .130, .125)], 'arm', .05, up=FAN, cap=(.05, .05))
    for n, (k, d, l, c) in FING.items():
        e = k + d * l; S.tube(n, [(*(k - d * .06), .056, .060, .062), (*(k + d * l * .5), .046, .050, .052), (*e, .046, .052, .056)], n, .035, up=PALM, cap=(.04, .045))
        g = lambda t: e + d * c * t + PALM * c * .22 * max(t, 0) ** 1.9                                                                                                     # a scythe: nearly straight, then bends to the palm
        horn(S, [(*g(t - .03), w, u, v) for t, w, u, v in ((0, .042, .056, .052), (.10, .043, .078, .062), (.28, .039, .072, .056), (.50, .032, .058, .046), (.72, .023, .040, .032), (.90, .012, .020, .016), (1.03, .002, .002, .002))], CLAW, n + '_l', 10, 14, up=PALM, boost=1.2)

# ---------------------------------------------------------------- plumage
def coat(P, N, J):
    """Coat colour (sRGB) at points of the body: used for the skin below and as the tint of the tufts on it, so both always agree."""
    P, N = F32(P), F32(N); C = lambda h: np.tile(rgb(h), (len(P), 1)); s, h, D, U = spine_of(P); s, h = F32(s), F32(h); n, n2 = fbm(P * .8, 3), fbm(P * 2.6 + 9, 3); v = np.clip(.55 * h + .55 * F32((N * U).sum(1)), -1.2, 1.2) + .28 * n
    c = mix(mix(C('#bba283'), C('#936f4a'), step(-.75, .05, v)), C('#594433'), step(-.05, .70, v)); c = mix(c, C('#4f3c2e'), step(-.1, 1., np.sin(2 * math.pi * (s * 17 + .35 * n)) + .7 * n2) * step(.0, .7, v) * step(.62, .50, s) * .42)      # soft bars on back and tail
    c = mix(c, C('#5a4433'), step(.10, .02, s) * .7); nk = step(.62, .84, s + .03 * n); c = mix(c, mix(mix(C('#cbb692'), C('#9c7955'), step(-.60, .05, v)), C('#543d2e'), step(.05, .65, v)), nk)      # neck: dark nape, pale throat
    leg = step(.06, -.06, J.eval(P, 'leg') - J.eval(P, 'body')); c = mix(c, mix(C('#8d6d50'), C('#6d5542'), step(2.1, 1.4, P[:, 1])), leg * .8); a = step(.05, -.05, J.eval(P, 'arm') - J.eval(P, 'body')); c = mix(c, mix(C('#7d5f46'), C('#5b4435'), step(.0, .8, N[:, 1] + .3 * n)), a * .85)
    q = F32(local(P)); c = mix(c, C('#6b4f3b'), step(-.12, .04, q[:, 2]) * step(4.55, 4.7, P[:, 1]) * step(.0, .10, q[:, 1]) * .8); return c * (1 + .12 * n2)[:, None]

def plumage(S):
    r = np.random.default_rng(5); J = Sculpt(); J.__dict__.update({**S.__dict__}); J.done(); out = []
    # fringe of long filaments under the arm: a curtain when the arms open
    fa = unit(WR - EL); ua = unit(EL - SH); down = unit(np.cross(fa, PALM)); down = down * (-1 if down[1] > 0 else 1); trail = unit(np.cross(ua, PALM))      # both hang straight down once the arm is thrown open
    for row, (L, W, x, tone, tip) in enumerate(((.86, .21, .0, '#6a4f3a', '#3f2f25'), (.62, .20, .045, '#80614a', '#523d2f'), (.40, .18, .085, '#8c6b4c', '#6d533e'))):
        for i, t in enumerate(np.linspace(.02, .98, 13 - row)): q = r.uniform(-1, 1, 3) * .06; out.append(dict(p=mix(EL, WR, t) + down * (.05 - x * .4) - PALM * x, d=unit(down - fa * mix(.12, .30, t) + q), n=-PALM + q, l=L * mix(.95, .62, abs(t - .35) * 1.4) * r.uniform(.9, 1.1), w=W, var=7, c=lin(tone) * r.uniform(1., 1.25), c2=lin(tip) * 1.1, curve=-.10, bone='forearm_l'))
        for i, t in enumerate(np.linspace(.35, 1., 7 - row)): q = r.uniform(-1, 1, 3) * .06; out.append(dict(p=mix(SH, EL, t) + trail * (.05 - x * .4) - PALM * x, d=unit(trail + ua * .45 + q), n=-PALM + q, l=L * mix(.62, .95, t) * r.uniform(.9, 1.1), w=W, var=7, c=lin(tone) * r.uniform(1., 1.25), c2=lin(tip) * 1.1, curve=-.10, bone='uparm_l'))
    feathers(S, out, lod=0, segs=3); feathers(S, [dict(c, w=c['w'] * 1.6) for c in out[::2]], lod=1, segs=1)
    part = lambda p: ('body', 'leg', 'arm')[int(np.argmin([J.eval(p[None], c)[0] for c in ('body', 'leg', 'arm')]))]
    def size(P):
        P = np.atleast_2d(P); q = local(P); s = spine_of(P)[0]; w = np.interp(s, [0, .10, .30, .62, .74, .95], [.050, .056, .070, .070, .058, .050]); w = np.where((P[:, 1] > 4.6) & (q[:, 2] > -.25), np.interp(q[:, 2], [-.25, .10], [.046, .032]), w); return np.where((P[:, 0] > .60) & (P[:, 2] > .95) & (P[:, 1] < 2.9), .056, w)
    def keep(P, N):
        q = local(P); y = P[:, 1]; edge = .06 * np.sin(P[:, 0] * 23 + y * 17); hd = (y > 4.45) & (q[:, 2] > -.10); ok = np.where(hd, (q[:, 2] < .10 + .55 * np.clip(q[:, 1] - .06, 0, .2) + edge) & ((q[:, 1] > -.24 + edge) | (q[:, 2] < .16)), True)
        bone = np.argmin([J.eval(P, c) for c in ('body', 'leg', 'arm')], 0); return ok & ~((y < 1.52 + edge) & (bone == 1)) & ~((bone == 2) & (((P - WR) @ fa) > -.04)) & (P[:, 2] > -4.16) & (J.eval(P, 'jaw') > .025) & (J.eval(P, 'fing2') > .1)
    def card(p, n, r):
        k = float(size(p)[0]) / .070; s, h, D, U = (a[0] for a in spine_of(p)); q = local(p); b = part(p); hd = p[1] > 4.55 and q[2] > -.2; tail = float(step(.22, .04, s)); neck = float(step(.70, .80, s)) * (not hd); back = float(step(.3, 1., h))
        d = V3(0, -.3, -1) if hd else V3(.05, -1, -.40) if b == 'leg' else (unit(ua + (0, -.3, -.3)) if (p - EL) @ fa < .0 else unit(-fa * .7 + down)) if b == 'arm' else -D + V3(0, -.30 * (1 - neck) * (1 - back), 0)
        d = unit(d) + r.normal(0, .10, 3); d = unit(d - n * (d @ n)); l = k * r.uniform(.40, .58) * (1 + .45 * tail + .12 * neck + .10 * back) * (.62 if hd else 1); lift = r.uniform(.03, .10) + .02 * neck + .05 * back
        c = lin(coat(p[None], n[None], J)[0]) * r.uniform(.92, 1.08) * 1.04; return dict(p=p - n * .006 * k, d=unit(d + n * lift), n=unit(n - d * lift), l=l, w=k * r.uniform(.17, .24), var=7, c=c * .92, c2=c * 1.05, curve=-.12, N=n)
    feathers(S, tufts(S, size, card, keep, h=.06, tries=7), lod=0, segs=1, sides=1); far = tufts(S, lambda P: size(P) * 2.5, card, keep, h=.06, tries=9)
    feathers(S, [dict(c, w=c['w'] * 2.0, l=c['l'] * 1.2, c=c['c'] * 1.3, c2=c['c2'] * .92) for c in far], lod=1, segs=1, sides=1)      # tint evens out the strand shading, or the big cards read as scales

TZ = [-.95, -1.40, -1.85, -2.30, -2.75, -3.2, -3.6, -3.95]
def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, 2.70, -.28)); p = 'hips'
    for i, (y, z) in enumerate([(2.79, .16), (2.90, .62), (3.12, 1.05)], 1): b(f'spine{i}', p, (0, y, z)); p = f'spine{i}'
    chest = p; b('ribs', 'spine2', (0, 2.55, .85))
    for i, (y, z) in enumerate([(3.46, 1.42), (3.86, 1.60), (4.24, 1.69), (4.58, 1.78)], 1): b(f'neck{i}', p, (0, y, z)); p = f'neck{i}'
    b('head', p, HEAD); R = rot(PITCH); b('jaw', 'head', np.array(HEAD) + R @ np.array(JAW) * SK); b('throat', 'neck3', (0, 4.2, 1.86)); p = 'hips'
    for i, z in enumerate(TZ, 1): b(f'tail{i}', p, (0, float(np.interp(z, [r[2] for r in BODY[:7]], [r[1] for r in BODY[:7]])), z)); p = f'tail{i}'
    b('thigh_l', 'hips', HIP); b('shin_l', 'thigh_l', KNEE); b('foot_l', 'shin_l', ANKLE)
    for n, q in TOES.items(): b(n + '_l', 'foot_l', q[0]); b(n + 'b_l', n + '_l', mix(np.array(q[0]), np.array(q[1]), .75)); K.chain(n, [n + '_l', n + 'b_l'], q[0], q[2], .02)
    b('uparm_l', chest, SH); b('forearm_l', 'uparm_l', EL); b('hand_l', 'forearm_l', WR)
    for n, (k, d, l, c) in FING.items(): b(n + '_l', 'hand_l', k); K.chain(n, [n + '_l'], k, k + d * l, .022)
    K.chain('body', [f'tail{i}' for i in range(8, 0, -1)] + ['hips', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'neck3', 'neck4'], BODY[0][:3], HEAD, .09, .5)
    K.chain('head', ['head'], HEAD, (0, 4.7, 2.8), .035); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, 4.4, 2.6), .016); K.chain('leg', ['thigh_l', 'shin_l', 'foot_l'], HIP, BALL, .09, .28); K.chain('arm', ['uparm_l', 'forearm_l', 'hand_l'], SH, WR + HAND * .3, .09, .3)
    K.soft('ribs', (.30, 2.50, .90), (.75, .80, .80), .7, ['spine1', 'spine2', 'spine3']); K.soft('throat', (0, 4.15, 1.84), (.22, .42, .24), .7, ['neck2', 'neck3', 'neck4', 'neck1'])

TRIS, BODY_MIN = (29800, 6400), .40
KEEP_DENSE = True
DENSE = [((0, 4.74, 2.32), (.26, .34, .46), .9), ((.10, 4.86, 2.19), (.09, .09, .10), 1), ((.6, .1, .45), (.45, .3, .6), .5), ((.75, 2.1, 1.95), (.22, .3, .3), .55)]
UV = [('tail', [f'tail{i}' for i in range(1, 9)], None, .7), ('trunk', ['hips', 'spine1', 'spine2', 'spine3', 'ribs'], None, .7), ('neck', ['neck1', 'neck2', 'neck3', 'neck4', 'throat'], None, .8), ('head', ['head'], None, 2.2), ('jaw', ['jaw'], None, 1.8),
      ('leg', ['thigh_l', 'shin_l', 'foot_l'], (-1, 0, 0), .9, [HIP, KNEE, ANKLE, BALL]), ('arm', ['uparm_l', 'forearm_l', 'hand_l'], (-1, 0, 0), .9, [SH, EL, WR])] + [(n, [n + '_l', n + 'b_l'], (0, -1, 0), 1.2, q) for n, q in TOES.items()] + [(n, [n + '_l'], (-1, 0, 0), 1.2, [k, k + d * l]) for n, (k, d, l, c) in FING.items()]

def paint(T):
    P = T.P; q = F32(local(P)); q[:, 0] = np.abs(q[:, 0]); y = P[:, 1]; head = T.region('head', 'jaw'); hand = T.region('hand', 'fing1', 'fing2', 'fing3'); g = T.noise(7, 4, seed=8); N1 = np.ones((len(P), 1), np.float32)
    d = skin(T, '#6b5a4b', '#8d7661', '#b8a38a', scale=.022, wrinkle=.55, feature=.25, mud='#7d6547', mud_height=.22, grain=.24, crack=.15, claw=('#4a3d32', '#a89478'), mouth_color='#8c4640', mouth_edge=.006, iris=('#c98a2c', '#5a2c0a'), pupil=.27, rough=.62); c = d['color']
    k = .4 * T.noise(6, 4, stretch=(1.6, .5, 1.6), seed=3) + .8 * T.noise(20, 3, stretch=(1.4, .3, 1.4)); bare = np.clip(step(.08, .20, q[:, 2] - .55 * np.clip(q[:, 1] - .06, 0, .2) + .04 * k) * head + step(-.16, -.28, q[:, 1]) * step(.10, .20, q[:, 2]) * head + T.region('jaw') + step(1.44, 1.26, y + .06 * k) * T.region('shin', 'foot', 'toe*') + step(-.10, .02, (P - F32(WR) * F32([1, 1, 1])) @ F32(unit(WR - EL))) * T.region('forearm', 'hand') + hand, 0, 1); f = (1 - bare) * T.skin * (1 - T.mouth)
    c[:] = mix(c, coat(P, T.N, T.S) * (.78 + .20 * k)[:, None], f); d['height'] = mix(d['height'], .016 * k, f); d['rough'] = mix(d['rough'], .84, f)
    limb = np.clip(hand + T.region('shin', 'foot', 'toe*', 'forearm'), 0, 1) * bare * T.skin; c[:] = mix(c, c * F32([.80, .74, .68]), limb)
    # face: warm grey skin, muted brick flush round the eye, horn beak that lightens to the tip
    w = T.skin * (1 - T.mouth); fc = head * w * bare; c[:] = mix(c, mix(rgb('#8f7b60') * N1, rgb('#5f4d3f'), step(-.02, .14, q[:, 1])) * (1 + .25 * g)[:, None], fc * .75); ring = step(.20, .08, np.linalg.norm((q - F32([.137, .04, .30])) * F32([1, 1.2, .8]), axis=1)) * fc; c[:] = mix(c, rgb('#9c5a3c') * (1 + .3 * g)[:, None], ring * .35)
    bk = step(.55, .60, q[:, 2] + .12 * np.clip(q[:, 1], -.3, .1) + .012 * g) * head * w; c[:] = mix(c, mix(rgb('#4d4036') * N1, rgb('#9a8261'), step(.62, 1.02, q[:, 2] + .05 * g)) * (1 + .22 * T.noise(26, 3, stretch=(1, 1, .2)))[:, None], bk * .92); d['height'] *= 1 - .85 * bk; d['rough'] = mix(d['rough'], .44, bk)
    c[:] = mix(c, c * .15, step(.006, -.002, T.dist('nostril', False)) * T.skin); d['height'] *= step(-.006, .02, T.dist('almond', False)); lids(T, d, .064 * SK, .85)
    m = (T.mat == CLAW) & (y > .7); a = T.aux[m, 0]; gr = fbm(F32(np.c_[np.cos(T.aux[m, 1] * 6.283) * 5, np.sin(T.aux[m, 1] * 6.283) * 5, a * 1.5]), 3); c[m] = mix(mix(np.tile(rgb('#4c3e34'), (m.sum(), 1)), rgb('#8f7c64'), step(.02, .30, a + .10 * gr)), rgb('#b7a483'), step(.45, 1., a + .15 * gr)) * (1 + .32 * gr)[:, None]; d['rough'][m] = .40 + .2 * gr      # scythes: long grained horn, pale so they read against the coat
    return feather_paint(T, d)

# ---------------------------------------------------------------- clips
def arm_pose(up, fore, hand, palm):
    """Joint turns (rotation vectors of uparm, forearm, hand) that bring the left arm from rest to these directions, all seen from the chest."""
    fr = lambda d, n: (lambda x: np.stack([x, unit(n - x * (n @ x)), np.cross(x, unit(n - x * (n @ x)))], 1))(unit(V3(*d))); n1 = V3(*palm); G = [np.eye(3)] + [fr(a, n1) @ fr(b, PALM).T for a, b in ((up, EL - SH), (fore, WR - EL), (hand, HAND))]; return [_log(a.T @ b) for a, b in zip(G, G[1:])]
def pose_arm(p, turns, w=1., side='lr'):
    for b, v in zip(('uparm', 'forearm', 'hand'), turns):
        for s in side: p.R[f'{b}_{s}'] = p.R[f'{b}_{s}'] @ _exp(v * w * (1 if s == 'l' else V3(1, -1, -1)))
WIDE = arm_pose((.93, .02, .34), (.80, .50, .32), (.80, .46, .38), (-.16, -.20, 1))        # threat: arms thrown open, palms and scythes to the front
LIFT = arm_pose((.62, -.70, .20), (.10, .18, .98), (.0, -.30, .95), (-.95, -.25, .1))      # a hand raised in front of the breast
TUCK = arm_pose((.42, -.62, -.66), (-.05, .06, 1), (-.10, -.42, .88), (-1, 0, -.1))          # running: elbows back, claws under the breast

def base(p): p.rot('jaw', JAW_SHUT)

def clips(A):
    A.leg('leg', ['thigh', 'shin', 'foot'], list(TOES), BALL, (.62, .05, .72)); tail = [f'tail{i}' for i in range(1, 9)]; neck = ['neck1', 'neck2', 'neck3', 'neck4']; spine = ['spine1', 'spine2', 'spine3']; body = dict(spine=spine, neck=neck, tail=tail, base=base)
    def idle(p, t):
        base(p); s = wave(t, .1); b = wave(t, 0, 2); look = 34 * (pulse(t, .06, .16, .32, .42) - .9 * pulse(t, .44, .56, .74, .86)); dip = pulse(t, .44, .54, .72, .84); lift = pulse(t, .50, .60, .72, .84)
        p.move('hips', .05 * s, -.03 + .012 * b, .02 * wave(t, .3)); p.rot('hips', .5 * b, 1.2 * wave(t, .2), 1.4 * s); p.scale('ribs', 1 + .030 * b, 1 + .018 * b, 1 + .015 * b); p.steady([*spine, *neck, 'head'], .8); p.spread(neck, 8 * dip, look * .6); p.rot('head', 2 * dip, look * .4, .22 * look); p.rot('jaw', 1 + 1 * wave(t, .1, 2) + 9 * pulse(t, .60, .64, .68, .74))
        pose_arm(p, LIFT, .10 + .05 * b, 'r'); pose_arm(p, LIFT, .10 + .05 * b + .55 * lift, 'l'); [p.both(f'fing{i}', 0, 0, 0) or p.rot(f'fing{i}_l', (2 - i) * 6 * lift) for i in (1, 2, 3)]
        for i, n in enumerate(tail): p.rot(n, .4 * wave(t, .08 * i, 2), 1.9 * wave(t, .1 + .07 * i), .3 * s)
        A.stand(p)
    def call(p, t):
        """Threat: draws back, rears to full height, throws the arms wide, scythes fanned to the front, hisses with the beak open; the arms pump twice."""
        base(p); back = pulse(t, .0, .13, .17, .30); out = pulse(t, .15, .33, .80, .99); v = math.sin(2 * math.pi * 10 * t) * pulse(t, .34, .42, .70, .80); pump = (.5 - .5 * math.cos(2 * math.pi * 2 * float(np.clip((t - .38) / .40, 0, 1)))) * out
        p.move('hips', 0, -.10 * back + .05 * out, -.10 * back - .04 * out); p.rot('hips', 5 * back - 15 * out + 2.5 * pump, 0, .5 * v); p.scale('ribs', 1 + .07 * out + .015 * v, 1 + .05 * out, 1 + .04 * out); p.scale('throat', 1 + .22 * out + .05 * v, 1, 1 + .22 * out)
        p.spread(spine, 3 * back - 7 * out); p.spread(neck, 14 * back + 4 * out + 7 * pump, 1.5 * v); p.rot('head', -6 * back + 17 * out + 3 * pump, 0, 2.5 * v); p.rot('jaw', 34 * out + 2 * v)
        pose_arm(p, WIDE, out * (1 - .11 * pump)); p.both('forearm', 0, 0, 1.2 * v)
        for i, a in ((1, 1), (2, .1), (3, -1)):
            for s, g in (('_l', 1), ('_r', -1)): p.R[f'fing{i}{s}'] = p.R[f'fing{i}{s}'] @ _exp((PALM * V3(1, 1, 1) * math.radians(-17 * a * out) - FAN * math.radians(10 * out)) * (1 if g > 0 else V3(1, -1, -1)))
        p.rot('tail1', 7 * out, 1.5 * v); p.rot('tail2', 4 * out); [p.rot(n, .8 * out, 1.2 * out * math.sin(i * .8 + 6 * t)) for i, n in enumerate(tail[2:])]; A.stand(p)
    def armed(g, turns, w, swing, reach=0):
        def fn(p, t): g(p, t); p.spread(neck, reach); p.rot('head', -.8 * reach); q = math.cos(2 * math.pi * (t - .05)); pose_arm(p, turns, w); [p.rot('uparm' + s, swing * q * k) for s, k in (('_l', 1), ('_r', -1))]; [p.rot('hand' + s, -.6 * swing * q * k) for s, k in (('_l', 1), ('_r', -1))]
        return fn
    walk, A.meta['walkSpeed'] = gait(A, 1.55, .64, 1.40, .26, dict(leg_l=0, leg_r=.5), bob=.035, sway=.10, roll=3., yaw=5, pitch=.8, tail_yaw=15, tail_lag=.055, neck_nod=3.5, drop=.05, narrow=.17, **body)
    run, A.meta['runSpeed'] = gait(A, .60, .36, 2.05, .50, dict(leg_l=0, leg_r=.5), bob=-.10, sway=.07, roll=3., yaw=7, pitch=2.2, tail_yaw=14, tail_lag=.06, neck_nod=5, drop=.17, narrow=.20, lean=11, jaw=5, heel=(-6, 42), **body)
    return dict(idle=(7.0, 70, idle), walk=(1.55, 28, armed(walk, LIFT, .10, 5)), run=(.60, 24, armed(run, TUCK, .8, 9, 20)), call=(3.4, 56, call))
