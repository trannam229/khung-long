"""Parapuzosia seppenradensis, the giant ammonite: ribbed planispiral shell 1.8 m across, big eyes, ten short arms, funnel.
Origin = middle of the shell. The coil lies in the x = 0 plane, the aperture is low in front and looks forward and up; it hovers and moves in jet pulses."""
from lib import *

META = dict(length=2.5, height=1.8, gait='swim', origin='center', wet=.6, headSize=.7)
VOXEL, VOXEL1, DETAIL = .0042, .0085, .10
FACE = ((0, -.42, .95), .50)
O, K_ = V3(0, .155, -.16), 1.065                                                       # coil axis and size
W, PHI, RC, HR, HX, RIBS = 2.15, math.radians(-60), .705, .295, .250, 38                # whorl expansion per turn, aperture angle, whorl centre, radial / side half size
rows = lambda a, b, n, f=1.: [(0, RC * g * math.sin(PHI + t), RC * g * math.cos(PHI + t), HR * g * f, HX * g * f, HX * g * f, 2.25) for t in np.linspace(a, b, n) for g in (W ** (t / 2 / math.pi),)]
def flank(t, u):
    """Point of the shell at coil angle t (0 = aperture, negative = older) and share u of the flank, 0 = venter .. 1 = umbilical edge."""
    g = W ** (t / 2 / math.pi); c = 1 - 2 * u; r = (RC + HR * c) * g; return V3(HX * g * max(0, 1 - abs(c) ** 2.25) ** (1 / 2.25), r * math.sin(PHI + t), r * math.cos(PHI + t))
bend = lambda u: .16 * (1 - u) ** 2.2 - .035 * np.sin(u * 2 * math.pi)                    # ribs swing forward towards the venter
D = unit(V3(0, .42, .91)); A0 = O + K_ * V3(0, RC * math.sin(PHI), RC * math.cos(PHI)); SIDE = V3(1, 0, 0); TOP = np.cross(D, SIDE)      # aperture: axis, centre, local up
ARM_A = [16, 52, 88, 124, 160]                                                          # degrees from the top, left half
def arm(i):
    a = math.radians(ARM_A[i]); e = SIDE * math.sin(a) + TOP * math.cos(a); L = (.92, 1.0, 1.12, 1.05, .95)[i]; b = A0 + D * .235 + e * .118; f = unit(V3(0, .05, 1)); pts = [b]
    for d, l in ((D * .85 + e * .55, .15), (D * .6 + f * .45 + e * .38, .15), (f + e * .12, .15), (f - V3(0, .16, 0) - e * .10, .14), (f - V3(0, .34, 0) - e * .22, .10)): pts.append(pts[-1] + unit(d) * l * L)
    return pts

def sculpt(S):
    with S.at(O, scale=K_):
        for i in range(8):                                                                  # half turns: a tube takes the nearest axis, so one long coil would cut the outer whorl along the inner one
            a, b = -3.6 * 2 * math.pi + i * .45 * 2 * math.pi, -3.6 * 2 * math.pi + (i + 1) * .45 * 2 * math.pi; S.tube('shell', rows(a - (.10 if i else 0), b, 12), 'shell', .004, up=(1, 0, 0), seg=19, cap=(.004, .003 if i < 7 else .02))
        S.blob('hub', (0, 0, 0), (.014, .052, .052), 'shell', .006)                          # closes the pinhole in the middle of the coil
        n = int(RIBS * 1.25)
        for i in range(n):
            t = -(i + .5) / RIBS * 2 * math.pi; g = W ** (t / 2 / math.pi); long = i % 3 != 1
            S.line('rib', [flank(t + bend(u), u) for u in ((.0, .10, .24, .42, .62, .80, .93) if long else (.0, .10, .22, .36, .50))], .0125 * g, .026 * g, False)
        S.line('lip', [flank(-.02, u) for u in (0, .1, .25, .45, .65, .85, .97)], .016, .030, False)
        S.tube('hollow', rows(-.75, .10, 9, .885), None, .012, 'sub', up=(1, 0, 0), cap=(.05, .10))
    # soft body: mantle inside the aperture, head with eyes, arm crown, funnel
    c = A0; S.tube('mantle', [(*(c - D * .34 + TOP * .02), .16, .18), (*(c - D * .12), .205, .235), (*(c + D * .06), .185, .20), (*(c + D * .19), .165, .165), (*(c + D * .235), .115, .115)], 'head', .03, up=TOP, cap=(.05, .02))
    S.blob('eye_mound', c + D * .115 + SIDE * .165 + TOP * .035, (.070, .092, .100), 'head', .05); S.blob('crown', c + D * .235, (.150, .145, .085), 'head', .05, pitch=-25)
    S.tube('collar', [(*(c - D * .05 + TOP * .19), .045), (*(c - D * .045 + TOP * .13 + SIDE * .14), .04), (*(c - D * .04 + SIDE * .195 - TOP * .02), .036), (*(c - D * .04 + SIDE * .13 - TOP * .17), .04)], 'head', .05)
    q = [c + D * .02 - TOP * .185, c + D * .13 - TOP * .225, c + D * .25 - TOP * .235, c + D * .33 - TOP * .225]; S.tube('funnel', [(*q[0], .075), (*q[1], .068), (*q[2], .052), (*q[3], .046)], 'funnel', .05); S.tube('bore', [(*q[2], .026), (*(q[3] + D * .05), .036)], None, .008, 'sub')
    for i in range(5):
        P = arm(i); r = np.array([.050, .044, .037, .028, .018, .007]) * (1.08 if i == 2 else 1); S.tube(f'arm{i}', [(*p, x) for p, x in zip(P, r)], f'arm{i}', .035)
    S.blob('buccal', c + D * .300, (.062, .062, .05), 'head', .03); S.horn([(*(c + D * .32 + TOP * .02), .030), (*(c + D * .365 + TOP * .012), .021), (*(c + D * .395 - TOP * .008), .002)], CLAW, 'head', seg=9, rings=5, once=True)
    for a in np.linspace(.12, 3.02, 9): e = SIDE * math.sin(a) + TOP * math.cos(a); S.line('fold', [c + D * .345 + e * .030, c + D * .325 + e * .052, c + D * .285 + e * .085, c + D * .265 + e * .12], -.006, .012)      # puckered skin around the beak
    E = c + D * .125 + SIDE * .172 + TOP * .040; eyelids(S, E, .060, unit(SIDE * .92 + D * .30 + TOP * .10), brow=0, slit=.80, orbit=.55)
    for i in range(3): S.line('fold', [c + D * (.02 + .035 * i) + (SIDE * math.sin(a) + TOP * math.cos(a)) * .22 for a in np.linspace(.1, 2.2, 8)], -.0035, .014)

def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, 0, 0)); b('head', 'hips', A0 - D * .10); b('funnel', 'head', A0 + D * .05 - TOP * .19)
    for i in range(5):
        P = arm(i); p = 'head'
        for j, k in enumerate((0, 1, 2, 3.4)): b(f'arm{i}{j}_l', p, mix(P[int(k)], P[min(5, int(k) + 1)], k % 1)); p = f'arm{i}{j}_l'
        K.chain(f'arm{i}', [f'arm{i}{j}_l' for j in range(4)], P[0], P[5], .02, .5)
    K.chain('shell', ['hips'], (0, 0, -1), (0, 0, 1), .006); K.chain('head', ['head'], A0 - D * .4, A0 + D * .4, .025); K.chain('funnel', ['funnel'], A0 - TOP * .19, A0 + D * .4 - TOP * .22, .03)

TRIS, KEEP_DENSE = (26000, 5600), True
DENSE = [(A0 + D * .30, (.32, .36, .36), .7), (A0 + D * .12 + SIDE * .18, (.09, .10, .10), 1)]
UV = [('shell', ['hips'], None), ('head', ['head', 'funnel'], None, 1.5)] + [(f'arm{i}', [f'arm{i}{j}_l' for j in range(4)], (0, -1, 0), 1.5, [tuple(p) for p in arm(i)]) for i in range(5)]
TEXEL_PUSH, AO, MASK = .016, (.05, .5), [.25, .2, 0, 0, .2, .35]

def paint(T):
    P = T.P; up = T.up; N = len(P); n, n2 = T.noise(2.2, 4), T.noise(9, 4, seed=2); fine = T.noise(42, 3, seed=6); sh = T.region('hips'); arms = T.region('arm*')
    d = skin(T, '#7c3f2c', '#b5734f', '#e0c3a0', scale=.010, amp=.35, wrinkle=.35, feature=0, crack=.05, mud_height=0, mouth_color='#8e4a48', claw=('#17110d', '#3a2a1c'), iris=('#c8a04a', '#6a4316'), pupil=.42, slit=.55, rough=.42); c = d['color']
    # soft skin: warm red-brown above, pale below, chromatophore dots, pale sucker rows on the inner side of the arms
    f, _, i = T.cells(.014, 1., .8); dots = step(.45, .8, f) * (i > .35); f2, _, i2 = T.cells(.055, 1., 1.2); blot = step(.4, .9, f2 + .3 * n2) * (i2 > .5); s = up + .5 * n; soft = mix(mix(np.tile(rgb('#e0ccb0'), (N, 1)), rgb('#b98766'), step(-.7, .3, s)), rgb('#8a5743'), step(.0, 1., s)) * (1 + .12 * n2)[:, None]
    soft = mix(soft, rgb('#6b3a2b'), dots * .40 * step(-.7, .1, s)); soft = mix(soft, rgb('#e9d6b4'), blot * .28); soft = soft * (1 - .45 * np.clip(-T.c1, 0, 1) - .3 * np.clip(-T.c2, 0, 1))[:, None]
    ax = F32(A0 + D * .45); inn = -(T.N * unit(P - ax * (1, 1, 1) - np.outer((P - ax) @ F32(D), F32(D)) + 1e-6)).sum(1); inner = arms * step(.35, .8, inn); g1, _, _ = T.cells(.026, .35, .1); suck = inner * step(.45, .62, g1); soft = mix(soft, rgb('#ecd9bd'), inner * .7); soft = mix(soft, rgb('#8d4a38'), suck * step(.86, .96, g1) * .8)
    w = (T.mat == SKIN) * 1.; c[:] = mix(c, soft, w * .85); d['height'] += suck * .0030 - suck * step(.86, .98, g1) * .0024
    # shell in coil coordinates: t = coil angle, u = venter .. umbilicus
    q = (P - F32(O)) / K_; r = np.hypot(q[:, 1], q[:, 2]) + 1e-6; ph = np.arctan2(q[:, 1], q[:, 2]) - PHI; ph = np.where(ph > .12, ph - 2 * math.pi, ph); ro = RC + HR; k = np.maximum(np.floor(ph / 2 / math.pi - np.log(np.maximum(r * .985, 1e-4) / ro) / math.log(W)), 0); t = ph - 2 * math.pi * k; g = W ** (t / 2 / math.pi); u = np.clip((ro * g - r) / (2 * HR * g), 0, 1)
    v = t - bend(u); rib = .5 + .5 * np.cos(v * RIBS + math.pi); fresh = step(-6.8, -7.6, t); ribh = fresh * (rib ** 1.6) * .011 * g * K_ * step(1.0, .85, u)                       # older whorls: ribs in the height map only
    grow = fbm(np.c_[v * 60, u * 1.2, t * 0], 4); grow2 = fbm(np.c_[v * 220, u * 2, t * 0 + 7], 3); zig = fbm(np.c_[v * 2.4, u * 5, k * 3.1], 4)
    flame = step(-.35, .60, np.sin(v * 13 + 3.2 * np.abs(((u * 3.1) % 1) - .5) + 2.2 * zig) + .35 * zig - .55 * u + .15); col = mix(np.array(rgb('#d0be9c')) * (1 + .10 * n + .10 * grow)[:, None], np.array(rgb('#8f6140')) * (1 + .15 * n2 + .12 * grow)[:, None], flame * .72); top = step(-.35, .55, up * .5 + q[:, 1] * .9 + .25 * n); col = col * mix(1.12, .74, top)[:, None]
    ribm = np.maximum(step(.032, .008, T.dist('rib') / np.maximum(g, .2)) * (1 - fresh), fresh * rib ** 2); col = mix(col, np.array(rgb('#e2d2ad')) * (1 + .1 * n2)[:, None], ribm * .34); col = col * (1 - .30 * step(.0, -.5, T.curv(.02)) - .50 * step(.80, .97, u) - .25 * np.clip(-grow2, 0, 1))[:, None]
    worn = step(.28, .55, T.noise(2.6, 5, seed=17) + .15 * ribm - .1); na = fbm(P * 5 + 3, 3); nac = np.stack([.80 + .10 * na, .74 + .06 * np.sin(na * 9 + u * 8), .70 + .12 * np.cos(na * 7 + v * 5)], 1); col = mix(col, nac, worn * .55)                                       # mother of pearl where the outer layer is rubbed off
    alg = step(.0, .5, T.noise(3.1, 5, seed=30) + .5 * top - .55 * ribm - .15); col = mix(col, np.array(rgb('#4d5230')) * (1 + .4 * fine)[:, None], alg * .42)
    bm = step(.24, .42, T.noise(3.0, 2, seed=44)); fb, eb, ib = voronoi(P / .030, .75); cone = step(.50, .22, fb) * (ib > .45) * bm; pit = step(.16, .08, fb) * cone; col = mix(col, rgb('#d2ccba') * (1 + .15 * fine)[:, None], cone * .9); col = mix(col, rgb('#2b2a22'), pit * .85)
    shell = sh * step(.0, .010, T.dist('mantle', False)) * w; c[:] = mix(c, np.clip(col, 0, 1), shell); d['height'] = mix(d['height'], ribh + .0012 * grow + .0007 * grow2 - .0010 * worn + .006 * cone - .005 * pit, shell); d['rough'] = mix(d['rough'], np.clip(.46 + .12 * n2 - .20 * worn + .25 * alg + .2 * cone, .2, .9), shell)
    hol = shell * step(.012, .003, T.dist('hollow', False)); c[:] = mix(c, np.array(rgb('#cdb9a4')) * (.75 + .2 * n2)[:, None], hol); d['height'] = mix(d['height'], 0 * n, hol)               # pearly inside of the lip
    d['height'] *= step(-.003, .010, T.dist('almond', False)); d['thin'] = np.clip(step(.5, .9, T.region('arm*')) * .25, 0, 1) * T.skin; return d

def clips(A):
    def arms(p, t, gather=0., wavy=1., k=1, open_=0.):
        """gather > 0 streams the arms together, open_ > 0 spreads the crown."""
        for i in range(5):
            a = math.radians(ARM_A[i]); ox, oy = math.sin(a), math.cos(a)
            for sd, m in (('_l', 1), ('_r', -1)):
                for j in range(4):
                    ph = .13 * j + .17 * i + (.09 if m < 0 else 0); s = wave(t, ph, k) * wavy * (1.6 + 1.5 * j); s2 = wave(t, ph + .3, k) * wavy * (1.2 + 1.3 * j); g = open_ * (7, 9, 8, 4)[j] - gather * (11, 6, -2, -5)[j]; p.rot(f'arm{i}{j}{sd}', -oy * g + s, m * (ox * g + s2 * .8), 0)
    jet = lambda t: pulse(t, .0, .10, .16, .42)
    def swim(p, t):
        """One jet per cycle: the head is pulled in, water leaves the funnel, the shell surges and rocks like a pendulum, the arms trail together, then the mantle fills again."""
        j = jet(t); f = pulse(t, .45, .75, .85, 1.); p.move('hips', 0, .035 * wave(t, .15), .11 * wave(t, .10)); p.rot('hips', 5.0 * wave(t, .02), 0, 1.0 * wave(t, .3)); p.move('head', *(D * (-.055 * j + .02 * f))); p.scale('funnel', 1 - .18 * j + .10 * f); p.rot('funnel', 6 * j - 3 * f); arms(p, t, .8 * j - .25 * f, .6); p.rot('head', -4 * wave(t, .1))
    def glide(p, t): p.move('hips', 0, .03 * wave(t, .1), 0); p.rot('hips', 2.2 * wave(t, .2), 0, 1.8 * wave(t, .05)); p.move('head', *(D * .012 * wave(t, .3))); arms(p, t, .35, .8); p.scale('funnel', 1 + .05 * wave(t, .1, 2))
    def idle(p, t): j = pulse(t * 2 % 1, .0, .14, .2, .5); p.move('hips', 0, .05 * wave(t, .1), .02 * wave(t, .1, 2)); p.rot('hips', 2.0 * wave(t, .05, 2), 3 * wave(t, .3), 1.5 * wave(t, .1)); p.move('head', *(D * (-.03 * j))); p.rot('head', 3 * wave(t, .2), 4 * wave(t, .4)); p.scale('funnel', 1 - .12 * j); arms(p, t, -.35 + .3 * j, 1.8)
    def call(p, t):
        """Startle: the crown flares open, then everything snaps into the shell and slowly comes out again."""
        o = pulse(t, .02, .20, .30, .38); i = pulse(t, .32, .42, .62, .97); p.move('head', *(D * (.05 * o - .17 * i))); arms(p, t, 1.5 * i, .8, 2, 2.4 * o); p.rot('hips', -5 * o + 7 * pulse(t, .34, .44, .5, .8)); p.move('hips', 0, 0, -.14 * pulse(t, .34, .5, .6, .98)); p.scale('funnel', 1 + .15 * o - .25 * i)
    A.meta['swimSpeed'] = .9
    return dict(swim=(2.2, 40, swim), glide=(5.0, 40, glide), idle=(6.0, 60, idle), call=(3.0, 54, call))
