"""Archelon ischyros, 4.5 m, the largest sea turtle: leathery shell with a knobbed keel and rib ridges, huge front flippers that fly under water, hooked beak.
Origin = middle of the shell."""
from lib import *

META = dict(length=4.5, height=1.2, gait='swim', origin='center', wet=.5, headSize=.85)
VOXEL, VOXEL1, DETAIL = .0060, .011, .10
FACE = ((0, .02, 1.78), .52)
HEAD, PITCH, OPEN, JAW, JAW_SHUT = (0, .08, 1.40), 7, 20, (0, -.095, .05), -20
SHELL = [(0, .0, -2.00, .05, .04, .04), (0, .01, -1.78, .26, .13, .10), (0, .03, -1.35, .62, .27, .21, 2.1), (0, .05, -.75, .95, .40, .31, 2.1), (0, .06, -.05, 1.14, .47, .37, 2.1), (0, .06, .45, 1.12, .455, .37, 2.1), (0, .05, .85, .92, .39, .33, 2.1), (0, .04, 1.10, .66, .29, .27), (0, .04, 1.25, .40, .19, .20)]
FF = [(.66, -.06, .90), (1.10, -.13, 1.04), (1.56, -.21, .92), (2.02, -.31, .56), (2.46, -.42, -.10)]                 # shoulder, elbow, wrist, mid blade, tip
RF = [(.44, -.10, -1.28), (.66, -.15, -1.58), (.83, -.19, -1.90), (.91, -.21, -2.24)]
zs = [r[2] for r in SHELL]; hw = lambda z: float(np.interp(z, zs, [r[3] for r in SHELL])); up_ = lambda z: float(np.interp(z, zs, [r[4] for r in SHELL])); my = lambda z: float(np.interp(z, zs, [r[1] for r in SHELL]))
top = lambda z, f: (hw(z) * f, my(z) + up_(z) * math.sqrt(max(0, 1 - f * f)), z)                                       # point on the carapace at share f of its half width

def sculpt(S):
    S.tube('shell', SHELL, 'shell')
    o = [(z, hw(z) * 1.045 + .012 * math.sin(i * math.pi)) for i, z in enumerate(np.linspace(1.18, -1.95, 26))]; o = [(z, x + (.016 if i % 2 else -.010)) for i, (z, x) in enumerate(o)]                        # scalloped marginal rim
    S.plate('rim', [(1.26, -.1), (1.26, .28), *o, (-2.06, .05), (-2.06, -.1)], (0, .0, 0), 'shell', rim=.028, mid=.12, soft=.30, k=.09, roll=-90)
    S.line('ridge', [top(z, 0) for z in np.linspace(1.12, -1.85, 14)], .030, .060)
    for i, z in enumerate(np.linspace(.95, -1.55, 9)): S.blob('knob', V3(*top(z, 0)) + (0, .012, 0), V3(.050, .042, .105) * (1.1 - .035 * abs(i - 3)), 'shell', .05, pitch=(z + .1) * -14)
    for f in (.30, .56, .80): S.line('ridge', [top(z, f) for z in np.linspace(1.02 - f * .18, -1.72 + f * .10, 12)], .020, .042)
    for z in np.linspace(.78, -1.30, 9): S.line('rib', [(*top(z, f)[:2], z - .16 * f * f * (.6 - z * .3)) for f in (.05, .3, .55, .78, .92)], .0055, .060)                                              # ribs under the leather
    S.plate('plastron', [(.96, -.1), *[(-.22 + 1.20 * math.cos(a), .80 * math.sin(a) ** .8 * (1 + .12 * math.cos(a))) for a in np.linspace(.12, math.pi - .12, 22)], (-1.40, -.1)], (0, -.265, 0), 'shell', rim=.02, mid=.075, soft=.45, k=.11, roll=-90)
    for x in (.14, .34, .54): S.line('plastron_ridge', [(x, -.40, z) for z in np.linspace(.75, -.9, 7)], .008, .05)
    S.tube('neck', [(0, .02, .72, .36, .22, .24), (0, .03, 1.02, .30, .215, .235), (0, .05, 1.26, .245, .20, .215), (0, .07, 1.44, .215, .175, .19)], 'neck', .06)
    for i, z in enumerate((1.17, 1.24, 1.31, 1.38)): r = .275 - .10 * (z - 1.17); S.line('fold', [(r * math.sin(a), .05 - r * .88 * math.cos(a), z + .025 * math.cos(a) + .012 * math.sin(a * 5 + i)) for a in np.linspace(-.3, 2.7, 10)], -.010, .022)
    S.muscle('neck_side', [(.22, .06, .95), (.19, .06, 1.2), (.15, .08, 1.45)], .075, 'neck', .06, tendon=.6); S.muscle('gular', [(.09, -.17, .95), (.09, -.13, 1.22), (.07, -.07, 1.5)], .07, 'neck', .05, tendon=.6)
    S.tube('tail', [(0, -.07, -1.70, .13, .09, .10), (0, -.09, -1.95, .085, .065, .07), (0, -.13, -2.15, .045, .036, .038), (0, -.17, -2.30, .015, .014, .014)], 'tail', .07)
    a, b, w, m, e = map(np.array, FF)
    S.tube('front', [(*(a - (.22, 0, -.02)), .20, .17, .17), (*mix(a, b, .35), .185, .135, .135), (*b, .185, .100, .100), (*mix(b, w, .5), .195, .076, .076), (*w, .205, .060, .060), (*mix(w, m, .5), .190, .048, .048), (*m, .155, .038, .038), (*mix(m, e, .5), .108, .028, .028), (*mix(m, e, .85), .055, .020, .020), (*e, .020, .013, .013)], 'front', .12, cap=(.10, .02))
    S.muscle('front_m', [a + V3(-.18, .16, .02), mix(a, b, .5) + V3(0, .10, .02), mix(a, b, 1.05) + V3(0, .05, .02)], .13, 'front', .08, flat=1.2, tendon=.5, belly=.4); S.muscle('front_m', [a + V3(-.05, .02, -.13), mix(a, b, .8) + V3(0, .01, -.12), mix(b, w, .6) + V3(0, .0, -.10)], .075, 'front', .06, flat=1.1, tendon=.4)
    for q, amp in ((-.115, .013), (-.04, .009), (.03, .008), (.09, .006)):                               # digits fan inside the blade; the first one stiffens the leading edge
        pts = [mix(b, w, .55), w, mix(w, m, .5), m, mix(m, e, .5), mix(m, e, .85)]; T = [unit(np.gradient(np.array(pts), axis=0)[i]) for i in range(6)]; S.line('ray', [p - np.cross((0, 1, 0), t) * q * k + (0, .06, 0) for p, t, k in zip(pts, T, (1, 1.15, 1.1, .95, .65, .3))], amp, .032)
    a, b, m, e = map(np.array, RF); S.tube('rear', [(*(a - (.14, 0, -.08)), .15, .12, .12), (*mix(a, b, .5), .135, .085, .085), (*b, .150, .055, .055), (*mix(b, m, .5), .175, .040, .040), (*m, .175, .030, .030), (*mix(m, e, .6), .125, .022, .022), (*e, .05, .014, .014)], 'rear', .09, cap=(.08, .03))
    for q in (-.10, -.035, .035, .10): t = unit(e - b); S.line('ray', [p - np.cross((0, 1, 0), t) * q * k + (0, .05, 0) for p, k in ((mix(a, b, .9), .8), (mix(b, m, .5), 1.1), (m, 1.25), (mix(m, e, .55), 1.0))], .007, .028)
    head(S)

def head(S):
    with S.at(HEAD, PITCH):
        S.tube('skull', [(0, .0, -.10, .185, .165, .165), (0, .008, .05, .232, .192, .180, 2.2), (0, .010, .20, .236, .188, .172, 2.3, .1), (0, .0, .36, .190, .168, .145, 2.4, .12), (0, -.016, .50, .135, .138, .112, 2.3, .15), (0, -.034, .62, .082, .102, .080, 2.2, .1), (0, -.050, .70, .044, .068, .058)], 'head', .07, cap=(.09, .04))
        S.tube('beak', [(0, -.020, .56, .080, .070, .070), (0, -.040, .67, .060, .060, .064), (0, -.074, .745, .036, .042, .046), (0, -.118, .775, .020, .022, .024), (0, -.158, .772, .007, .009, .009)], 'head', .035, up=(0, 0, 1))
        S.blob('brow', (.146, .100, .365), (.034, .024, .070), 'head', .06, yaw=-20, pitch=10, roll=-14); S.blob('cheek', (.205, -.045, .14), (.050, .095, .13), 'head', .07); S.tube('crest', [(0, .19, -.02, .03, .018), (0, .185, .22, .035, .018), (0, .135, .46, .025, .014)], 'head', .05)
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.045, -.10, .150, .060, .075), (0, -.050, .04, .190, .058, .078, 2.3), (0, -.045, .20, .168, .052, .070, 2.4), (0, -.034, .36, .120, .046, .058, 2.3), (0, -.022, .49, .074, .040, .046, 2.2), (0, -.006, .58, .040, .032, .034), (0, .016, .635, .016, .020, .018)], 'jaw', .026, cap=(.06, .012))
        S.muscle('adductor', [(.185, .02, .02), (.200, -.07, .09), (.165, -.18, .13)], .060, 'head', .06, flat=.65, tendon=.6); S.muscle('pterygoid', [(.11, -.22, .18), (.12, -.17, .04), (.11, -.09, -.12)], .075, 'jaw', .06, tendon=.6)
        S.tube('mouth', [(0, -.160, .14, .130, .028, .05, 2.6), (0, -.140, .28, .122, .045, .06, 2.8), (0, -.124, .42, .086, .040, .06, 2.8), (0, -.122, .55, .052, .030, .05, 2.6), (0, -.135, .66, .022, .018, .04)], None, .010, 'sub', cap=(.04, .015))
        with S.at(JAW, OPEN): S.tube('mouth', [(0, .018, .08, .126, .045, .036, 2.6), (0, .018, .20, .114, .05, .044, 2.8), (0, .020, .34, .078, .05, .040, 2.8), (0, .024, .46, .042, .045, .030, 2.6), (0, .038, .54, .014, .04, .018)], None, .010, 'sub', cap=(.04, .012)); S.tube('tongue', [(0, -.022, .08, .075, .022, .03), (0, -.016, .22, .070, .022, .03), (0, -.010, .36, .035, .014, .018)], 'jaw', .012)
        eyelids(S, (.160, .052, .385), .046, (.86, .16, .46), brow=0, slit=.62, orbit=.75)
        S.blob('nostril', (.026, .034, .665), (.010, .010, .014), None, .008, 'sub')
        S.line('tomium', [(.180, -.150, .22), (.150, -.142, .36), (.105, -.132, .50), (.062, -.130, .62), (.028, -.140, .71)], .008, .020, False)

def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, .04, -.35)); b('spine1', 'hips', (0, .04, .30)); b('neck1', 'spine1', (0, .02, 1.02)); b('neck2', 'neck1', (0, .05, 1.24)); b('head', 'neck2', HEAD); R = rot(PITCH); b('jaw', 'head', np.array(HEAD) + R @ np.array(JAW)); b('tail1', 'hips', (0, -.08, -1.80)); b('tail2', 'tail1', (0, -.11, -2.06))
    p = 'spine1'
    for i in range(4): b(f'front{i + 1}_l', p, FF[i]); p = f'front{i + 1}_l'
    p = 'hips'
    for i in range(3): b(f'rear{i + 1}_l', p, RF[i]); p = f'rear{i + 1}_l'
    K.chain('front', [f'front{i}_l' for i in (1, 2, 3, 4)], FF[0], FF[4], .07, .5); K.chain('rear', [f'rear{i}_l' for i in (1, 2, 3)], RF[0], RF[3], .06, .5); K.chain('shell', ['spine1'], (0, 0, -2), (0, 0, 1.2), .03); K.chain('neck', ['neck1', 'neck2'], (0, 0, .7), HEAD, .05, .6); K.chain('tail', ['tail1', 'tail2'], (0, -.07, -1.7), (0, -.17, -2.3), .04, .5)
    K.chain('head', ['head'], HEAD, (0, 0, 2.3), .03); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, -.2, 2.1), .015)

TRIS, KEEP_DENSE = (24000, 5200), True
DENSE = [((0, .0, 1.80), (.32, .36, .50), .9), ((.17, .13, 1.78), (.09, .08, .09), 1), ((1.6, -.25, .5), (1.0, .4, .9), .4), ((0, .5, -.2), (.12, .2, 1.8), .35)]
UV = [('shell', ['spine1', 'hips'], None), ('neck', ['neck1', 'neck2'], None), ('head', ['head'], None, 1.7), ('jaw', ['jaw'], None, 1.6), ('front', [f'front{i}_l' for i in (1, 2, 3, 4)], (0, 0, -1), 1.1, FF), ('rear', [f'rear{i}_l' for i in (1, 2, 3)], (0, 0, -1), 1., RF), ('tail', ['tail1', 'tail2'], None)]
TEXEL_PUSH, AO, MASK = .022, (.07, .7), [.7, .25, 0, 0, .2, .35]

def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up = T.up; n, n2 = T.noise(1.4, 4), T.noise(6, 4, seed=2); fine = T.noise(30, 4, seed=6); N = len(z)
    d = skin(T, '#2b3736', '#58675f', '#cdbf9f', scale=.022, amp=.55, wrinkle=.9, feature=0, crack=.12, mud_height=0, mouth_color='#9a5f58', iris=('#6d5a34', '#1d150c'), pupil=.40, rough=.55); c = d['color']; w = (1 - T.mouth) * T.skin
    shell = T.region('spine1', 'hips') * step(.02, .10, np.minimum(T.dist('front', False), np.minimum(T.dist('rear', False), T.dist('neck', False)))) * T.skin; dorsal = shell * step(-.25, .15, up + .1 * n); flip = T.region('front*', 'rear*'); head = T.region('head', 'jaw')
    # scutes of the head and the flipper edges: dark plates, pale joints
    q = (P - F32(HEAD)) @ F32(rot(PITCH)); q[:, 0] = np.abs(q[:, 0]); dm, e, i = T.cells(.075, .7, .35); lead = step(.0, .55, T.N[:, 2]) * T.region('front*'); plate = np.clip(head * step(-.12, -.02, q[:, 1]) * step(.55, .42, q[:, 2]) + lead * .9, 0, 1) * w; seam = step(.10, .03, e)
    c[:] = mix(c, mix(np.array(rgb('#26302e')) * (1 + .5 * (i - .5) + .2 * n2)[:, None], np.tile(rgb('#a79f83'), (N, 1)), seam * .75), plate * .8); d['height'] = mix(d['height'], .0035 * step(0, .2, e) + .0008 * fine, plate)
    dm, e, i = T.cells(.045, .8, .4); fs = flip * w * (1 - plate); c[:] = mix(c, c * (.75 + .5 * i)[:, None] * (1 - .30 * step(.10, .02, e))[:, None], fs * .8); c[:] = mix(c, rgb('#b3a98c') * (1 + .15 * n2)[:, None], fs * step(-.15, -.7, up + .2 * n2) * .75); c[:] = mix(c, rgb('#8f907c'), fs * step(.25, .7, T.curv(.03)) * .35)
    # leathery carapace: slate leather, rubbed pale ridges, freckles, algae in the hollows, barnacle clusters
    ridge = np.maximum(step(.055, .012, T.dist('ridge')), .5 * step(.05, .01, T.dist('rib'))); lea = T.noise(9, 5, ridged=True, seed=4); f, _, i = T.cells(.06, 1., 1.3); fre = step(.55, .95, f + .3 * n2) * (i > .55)
    col = rgb('#34352d') * (1 + .28 * n + .22 * n2 + .10 * fine)[:, None]; col = mix(col, rgb('#5d5a48') * (1 + .2 * n2)[:, None], step(-.1, .6, T.noise(2.4, 4, seed=8)) * .55); col = mix(col, rgb('#8d8570') * (1 + .25 * n2)[:, None], np.clip(ridge * .5 + step(.1, .6, T.curv(.05)) * .4, 0, 1)); col = mix(col, rgb('#b9b196'), fre * .28); col = col * (1 - .35 * np.clip(-T.c2, 0, 1))[:, None]
    alg = step(.05, .55, T.noise(1.7, 5, seed=30) + .25 * n2 - .4 * ridge) * step(.1, .6, up); col = mix(col, rgb('#46552f') * (1 + .4 * fine)[:, None], alg * .55)
    bm = step(.20, .42, T.noise(1.9, 2, seed=40)) * step(.0, .4, up); fb, eb, ib = voronoi(P / .052, .75); r = np.sqrt(np.clip(fb, 0, 9)); r = fb; cone = step(.50, .22, r) * (ib > .40) * bm; pit = step(.16, .08, r) * cone; rib = .85 + .15 * np.sin(np.arctan2(T.noise(20, 1), T.noise(20, 1, seed=3)) * 6); col = mix(col, rgb('#cfc8b4') * (rib + .15 * fine)[:, None], cone * .92); col = mix(col, rgb('#2b2a22'), pit * .9)
    c[:] = mix(c, col, dorsal); d['height'] = mix(d['height'], .0045 * lea * .5 + .0016 * n2 + .0007 * fine + .011 * cone - .008 * pit, dorsal); d['rough'] = mix(d['rough'], .60 + .14 * n2 + .15 * cone - .1 * ridge, dorsal)
    pl = shell * (1 - step(-.25, .15, up + .1 * n)); c[:] = mix(c, rgb('#c2b48f') * (1 + .18 * n + .14 * n2 - .5 * np.clip(-T.c2, 0, 1))[:, None], pl * .9)
    bk = np.maximum(step(.03, -.01, T.dist('beak', False)) * step(.54, .64, q[:, 2]), T.region('jaw') * step(.40, .52, q[:, 2])) * w; gr = T.noise(16, 3, stretch=(3, .5, 1), seed=9); c[:] = mix(c, mix(np.tile(rgb('#2e2820'), (N, 1)), rgb('#9a875e'), step(-.2, .5, gr + .3 * n2)) * (1 + .1 * fine)[:, None], bk * .9); d['height'] = mix(d['height'], .0012 * gr, bk); d['rough'] = mix(d['rough'], .38, bk)
    c[:] = mix(c, rgb('#151a18'), step(.090, .055, np.linalg.norm(q - F32([.170, .055, .392]), axis=1)) * head * w * .55); c[:] = mix(c, c * .12, step(.005, -.002, T.dist('nostril', False)) * T.skin); d['height'] *= step(-.004, .014, T.dist('almond', False)); c[:] = np.clip(c, 0, 1)
    d['thin'] = np.clip(step(.3, .9, T.region('front4', 'rear3')) * .25, 0, 1) * T.skin; return d

def base(p): p.rot('jaw', JAW_SHUT)
def clips(A):
    A.meta['swimSpeed'] = 1.7
    def fly(p, t, amp=1., rear=1.):
        """Wing beat of a sea turtle: power stroke down and back with the leading edge low, feathered recovery up; the tip lags."""
        u = t + .055 * math.sin(2 * math.pi * t); f = math.cos(2 * math.pi * u); v = -math.sin(2 * math.pi * u); f2, v2 = math.cos(2 * math.pi * (u - .07)), -math.sin(2 * math.pi * (u - .07)); f3 = math.cos(2 * math.pi * (u - .15))
        p.both('front1', -17 * v * amp, 13 * v * amp, (33 * f + 6) * amp); p.both('front2', -6 * v2 * amp, 4 * f * amp, (10 * f2) * amp); p.both('front3', -5 * v2 * amp, 0, 13 * f3 * amp); p.both('front4', 0, 0, 15 * math.cos(2 * math.pi * (u - .22)) * amp)
        for sd, k in (('_l', 1), ('_r', -1)): w = wave(t, .2 if k > 0 else .32); p.rot('rear1' + sd, 5 * w * rear, k * 4 * w * rear, k * (4 * wave(t, .1) - 3) * rear); p.rot('rear2' + sd, 4 * w * rear, 0, k * 4 * wave(t, .3) * rear); p.rot('rear3' + sd, 0, 0, k * 6 * wave(t, .42) * rear)
        return f, v
    def neck(p, x=0, y=0, z=0): p.rot('neck1', x * .35, y * .35); p.rot('neck2', x * .35, y * .35); p.rot('head', x * .3, y * .3, z)
    def swim(p, t):
        base(p); f, v = fly(p, t); s = wave(t, .02); p.move('hips', 0, .045 * -math.cos(2 * math.pi * (t - .06)), .05 * wave(t, .1)); p.rot('hips', 3.2 * wave(t, .22), 0, 0); neck(p, -3.0 * wave(t, .25)); p.rot('jaw', .5); p.rot('tail1', 2 * wave(t, .3), 3 * wave(t, .1))
    def glide(p, t):
        base(p); s = wave(t, .1); p.both('front1', 3, 8 + 2 * s, 9 + 3 * s); p.both('front2', 0, 4, 2 * wave(t, .2)); p.both('front3', 0, 6, -4 + 2 * wave(t, .3)); p.both('front4', 0, 4, -6 + 3 * wave(t, .38)); p.both('rear1', 2 * s, 0, -3); p.both('rear3', 0, 0, 4 * wave(t, .3)); p.rot('hips', 1.2 * wave(t, .3), 0, 3.5 * wave(t, .05)); neck(p, -1, 4 * wave(t, .3)); p.rot('jaw', .5)
    def idle(p, t):
        base(p); fly(p, t * 2, .42, 1.5); look = pulse(t, .06, .20, .36, .50) - pulse(t, .54, .68, .82, .95); p.move('hips', 0, .05 * wave(t, .1), 0); p.rot('hips', -5 + 2 * wave(t, .2), 0, 2.5 * look); neck(p, -4 + 3 * wave(t, .3), 26 * look, 6 * look); p.rot('jaw', .5 + 5 * pulse(t, .44, .47, .50, .55)); p.rot('tail1', 0, 6 * wave(t, .2))
    def call(p, t):
        """Defensive gape: the neck draws in, then lunges with the beak wide open and claps shut."""
        base(p); fly(p, t * 2, .55); w = pulse(t, .02, .24, .34, .46); g = pulse(t, .20, .36, .58, .66); l = pulse(t, .34, .46, .62, .95); v = math.sin(2 * math.pi * 7 * t) * pulse(t, .34, .42, .52, .62); p.move('neck1', 0, 0, -.10 * w + .09 * l); p.move('neck2', 0, 0, -.06 * w + .05 * l); neck(p, 10 * w - 14 * g, 1.5 * v, 2 * v); p.rot('hips', -5 * l); p.move('hips', 0, 0, .16 * l); p.rot('jaw', .5 + 30 * g + 1.5 * v)
    return dict(swim=(2.6, 40, swim), glide=(5.0, 40, glide), idle=(9.0, 88, idle), call=(2.8, 50, call))
