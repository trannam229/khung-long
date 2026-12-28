"""Archelon ischyros, 4.5 m, the largest sea turtle: leathery shell with a knobbed keel and rib ridges, huge front flippers that fly under water, hooked beak.
Origin = middle of the shell."""
from lib import *

META = dict(length=4.5, height=1.2, gait='swim', origin='center', wet=.5, headSize=.85)
VOXEL, VOXEL1, DETAIL = .0060, .011, .10
FACE = ((0, .02, 1.78), .52)
HEAD, PITCH, OPEN, JAW, JAW_SHUT = (0, .08, 1.40), 7, 20, (0, -.095, .05), -20
SHELL = [(0, -.01, -2.02, .06, .05, .05), (0, .0, -1.80, .28, .15, .13), (0, .02, -1.35, .66, .29, .26, 2.1), (0, .04, -.75, .98, .42, .37, 2.15), (0, .05, -.10, 1.14, .48, .43, 2.2), (0, .05, .45, 1.10, .465, .43, 2.2), (0, .05, .85, .90, .40, .38, 2.1), (0, .04, 1.10, .64, .30, .30), (0, .04, 1.27, .36, .19, .20)]
FF = [(.66, -.06, .90), (1.10, -.13, 1.04), (1.56, -.21, .92), (2.02, -.31, .56), (2.46, -.42, -.10)]                 # shoulder, elbow, wrist, mid blade, tip
RF = [(.44, -.10, -1.28), (.66, -.15, -1.58), (.83, -.19, -1.90), (.91, -.21, -2.24)]
zs = np.array([r[2] for r in SHELL]); row = lambda z: pchip(zs, np.array([(r[3], r[4], r[1]) for r in SHELL]), np.array([z]))[0]; hw = lambda z: float(row(z)[0]); up_ = lambda z: float(row(z)[1]); my = lambda z: float(row(z)[2])      # half width, height and axis, as smooth as the tube itself
top = lambda z, f: (hw(z) * f, my(z) + up_(z) * math.sqrt(max(0, 1 - f * f)), z)                                       # point on the carapace at share f of its half width

def sculpt(S):
    S.tube('shell', SHELL, 'shell')
    o = [(z, hw(z) * 1.03 + .010 * math.sin(i * .9)) for i, z in enumerate(np.linspace(1.12, -1.95, 60))]                        # soft, gently waved margin of skin over the marginal bones
    S.plate('rim', [(1.16, -.1), *o, (-2.05, .04), (-2.05, -.1)], (0, .01, 0), 'shell', rim=.010, mid=.12, soft=.26, k=.18, roll=-90)
    S.line('ridge', [top(z, 0) for z in np.linspace(1.14, -1.90, 24)], .034, .075)
    for i, z in enumerate(np.linspace(.92, -1.55, 9)): S.blob('knob', V3(*top(z, 0)) + (0, .002, 0), V3(.046, .040, .125) * (1.1 - .035 * abs(i - 3)), 'shell', .09, pitch=(z + .1) * 14)
    for f in (.31, .59, .83): S.line('ridge', [top(z, f) for z in np.linspace(1.08 - f * .20, -1.82 + f * .10, 24)], .026, .050)                                                                    # seven keels, like a leatherback
    for z in np.linspace(.78, -1.30, 9): S.line('rib', [(*top(z, f)[:2], z - .16 * f * f * (.6 - z * .3)) for f in np.linspace(.05, .92, 9)], .0035, .075)                                              # ribs under the leather
    for x in (.16, .40, .62): S.line('plastron_ridge', [(x * (1 - .35 * step(-.2, -1.2, z)), -.40, z) for z in np.linspace(.70, -1.2, 12)], .010, .06)
    S.tube('neck', [(0, .02, .62, .42, .24, .28), (0, .03, .95, .345, .235, .265), (0, .05, 1.22, .275, .21, .235), (0, .07, 1.44, .230, .180, .195), (0, .08, 1.56, .19, .15, .15)], 'neck', .14)
    for i, z in enumerate((1.14, 1.20, 1.26, 1.32, 1.38)): r = .300 - .16 * (z - 1.14); S.line('fold', [(r * math.sin(a), .05 - r * .88 * math.cos(a), z + .025 * math.cos(a) + .014 * math.sin(a * 5 + i * 1.7)) for a in np.linspace(-.3, 2.6, 12)], -.0065, .020)
    S.muscle('neck_side', [(.22, .06, .95), (.19, .06, 1.2), (.15, .08, 1.45)], .075, 'neck', .06, tendon=.6); S.muscle('gular', [(.09, -.17, .95), (.09, -.13, 1.22), (.07, -.07, 1.5)], .07, 'neck', .05, tendon=.6)
    S.tube('tail', [(0, -.07, -1.70, .13, .09, .10), (0, -.09, -1.95, .085, .065, .07), (0, -.13, -2.15, .045, .036, .038), (0, -.17, -2.30, .015, .014, .014)], 'tail', .07)
    a, b, w, m, e = map(np.array, FF)
    S.tube('front', [(*(a - (.26, 0, -.02)), .26, .19, .19), (*mix(a, b, .35), .215, .145, .145), (*b, .205, .102, .102), (*mix(b, w, .5), .215, .076, .076), (*w, .225, .058, .058), (*mix(w, m, .5), .212, .046, .046), (*m, .178, .036, .036), (*mix(m, e, .5), .126, .027, .027), (*mix(m, e, .85), .066, .018, .018), (*e, .024, .012, .012)], 'front', .18, cap=(.10, .02))
    S.muscle('front_m', [a + V3(-.18, .16, .02), mix(a, b, .5) + V3(0, .10, .02), mix(a, b, 1.05) + V3(0, .05, .02)], .12, 'front', .14, flat=1.3, tendon=.5, belly=.4); S.muscle('front_m', [a + V3(-.05, .02, -.13), mix(a, b, .8) + V3(0, .01, -.12), mix(b, w, .6) + V3(0, .0, -.10)], .075, 'front', .06, flat=1.1, tendon=.4)
    for q, amp in ((-.115, .013), (-.04, .009), (.03, .008), (.09, .006)):                               # digits fan inside the blade; the first one stiffens the leading edge
        pts = [mix(b, w, .55), w, mix(w, m, .5), m, mix(m, e, .5), mix(m, e, .85)]; T = [unit(np.gradient(np.array(pts), axis=0)[i]) for i in range(6)]; S.line('ray', [p - np.cross((0, 1, 0), t) * q * k + (0, .06, 0) for p, t, k in zip(pts, T, (1, 1.15, 1.1, .95, .65, .3))], amp * .7, .032)
    a, b, m, e = map(np.array, RF); S.tube('rear', [(*(a - (.14, 0, -.08)), .15, .12, .12), (*mix(a, b, .5), .135, .085, .085), (*b, .150, .055, .055), (*mix(b, m, .5), .175, .040, .040), (*m, .175, .030, .030), (*mix(m, e, .6), .125, .022, .022), (*e, .05, .014, .014)], 'rear', .09, cap=(.08, .03))
    for q in (-.10, -.035, .035, .10): t = unit(e - b); S.line('ray', [p - np.cross((0, 1, 0), t) * q * k + (0, .05, 0) for p, k in ((mix(a, b, .9), .8), (mix(b, m, .5), 1.1), (m, 1.25), (mix(m, e, .55), 1.0))], .007, .028)
    head(S)

def head(S):
    with S.at(HEAD, PITCH):
        S.tube('skull', [(0, .0, -.10, .185, .165, .165), (0, .008, .05, .232, .192, .180, 2.2), (0, .010, .20, .236, .188, .172, 2.3, .1), (0, .0, .36, .190, .168, .145, 2.4, .12), (0, -.016, .50, .135, .138, .112, 2.3, .15), (0, -.034, .62, .088, .108, .086, 2.2, .1), (0, -.050, .70, .050, .074, .064)], 'head', .13, cap=(.09, .04))
        S.tube('beak', [(0, -.024, .56, .088, .078, .078), (0, -.044, .67, .070, .066, .070), (0, -.080, .740, .046, .048, .052), (0, -.116, .764, .029, .029, .031), (0, -.146, .762, .013, .014, .014), (0, -.158, .760, .004, .004, .004)], 'head', .05, up=(0, 0, 1), cap=(.07, .003))
        S.tube('brow', [(.190, .070, .20, .02), (.170, .100, .32, .032, .022), (.140, .100, .42, .028, .018), (.085, .050, .56, .012)], 'head', .09); S.blob('cheek', (.200, -.045, .13), (.050, .095, .14), 'head', .10); S.tube('crown', [(0, .10, -.16, .14, .09), (0, .115, .05, .13, .088), (0, .10, .28, .10, .072), (0, .05, .48, .06, .05)], 'head', .08)
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.045, -.10, .150, .060, .075), (0, -.050, .04, .190, .058, .078, 2.3), (0, -.045, .20, .168, .052, .070, 2.4), (0, -.034, .36, .120, .046, .058, 2.3), (0, -.022, .49, .074, .040, .046, 2.2), (0, -.006, .58, .040, .032, .034), (0, .016, .635, .016, .020, .018)], 'jaw', .026, cap=(.06, .012))
        S.muscle('adductor', [(.185, .02, .02), (.200, -.07, .09), (.165, -.18, .13)], .060, 'head', .06, flat=.65, tendon=.6); S.muscle('pterygoid', [(.11, -.22, .18), (.12, -.17, .04), (.11, -.09, -.12)], .075, 'jaw', .06, tendon=.6)
        S.tube('mouth', [(0, -.160, .14, .130, .028, .05, 2.6), (0, -.140, .28, .122, .045, .06, 2.8), (0, -.124, .42, .086, .040, .06, 2.8), (0, -.122, .55, .052, .030, .05, 2.6), (0, -.135, .66, .022, .018, .04)], None, .010, 'sub', cap=(.04, .015))
        with S.at(JAW, OPEN): S.tube('mouth', [(0, .018, .08, .126, .045, .036, 2.6), (0, .018, .20, .114, .05, .044, 2.8), (0, .020, .34, .078, .05, .040, 2.8), (0, .024, .46, .042, .045, .030, 2.6), (0, .038, .54, .014, .04, .018)], None, .010, 'sub', cap=(.04, .012)); S.tube('tongue', [(0, -.022, .08, .075, .022, .03), (0, -.016, .22, .070, .022, .03), (0, -.010, .36, .035, .014, .018)], 'jaw', .012)
        eyelids(S, (.163, .050, .385), .048, (.86, .16, .46), brow=0, slit=.62, orbit=.75)
        L = unit(V3(.86, .16, .46)); u = unit(np.cross((0, 1, 0), L)); v = np.cross(L, u); S.tube('lid', [(*(V3(.163, .050, .385) + (.88 * math.cos(a) * u + .72 * math.sin(a) * v + math.sqrt(1 - (.88 * math.cos(a)) ** 2 - (.72 * math.sin(a)) ** 2) * L) * .048), .0085) for a in np.linspace(0, 2 * math.pi, 13)], 'head', .022, up=L)   # lid rim thick enough for the low mesh
        S.blob('nostril', (.030, .042, .655), (.011, .016, .015), None, .008, 'sub')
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
    d = skin(T, '#5f615a', '#96958a', '#ddd0b0', scale=.018, amp=.35, wrinkle=.8, feature=0, crack=.08, mud_height=0, mouth_color='#9a5f58', iris=('#94733a', '#2c1e0e'), pupil=.30, rough=.55); c = d['color']; w = (1 - T.mouth) * T.skin
    shell = T.region('spine1', 'hips') * step(.02, .10, np.minimum(T.dist('front', False), np.minimum(T.dist('rear', False), T.dist('neck', False)))) * T.skin; dorsal = shell * step(-.25, .15, up + .1 * n); flip = T.region('front*', 'rear*'); head = T.region('head', 'jaw')
    # scutes of the head and the flipper edges: dark plates, pale joints
    q = (P - F32(HEAD)) @ F32(rot(PITCH)); q[:, 0] = np.abs(q[:, 0]); dm, e, i = T.cells(.075, .7, .35); lead = step(.0, .55, T.N[:, 2]) * T.region('front*'); plate = np.clip(head * step(-.12, -.02, q[:, 1]) * step(.55, .42, q[:, 2]) + lead * .9, 0, 1) * w; seam = step(.10, .03, e)
    c[:] = mix(c, mix(np.array(rgb('#55574f')) * (1 + .22 * (i - .5) + .10 * n2)[:, None], np.tile(rgb('#b5ad90'), (N, 1)), seam * .55), plate * .75) * (1 + .15 * T.form * plate)[:, None]; d['height'] = mix(d['height'], .0022 * step(0, .2, e) + .0006 * fine, plate)
    dm, e, i = T.cells(.045, .8, .4); fs = flip * w * (1 - plate); c[:] = mix(c, c * (.90 + .2 * i)[:, None] * (1 - .14 * step(.10, .02, e))[:, None], fs * .8); c[:] = mix(c, rgb('#d6ccb0') * (1 + .15 * n2)[:, None], fs * step(-.15, -.7, up + .2 * n2) * .75); c[:] = mix(c, rgb('#b6b8a2'), fs * step(.25, .7, T.curv(.03)) * .35)
    # leathery carapace: slate leather, rubbed pale ridges, freckles, algae in the hollows, barnacle clusters
    ridge = np.maximum(step(.055, .012, T.dist('ridge')), .5 * step(.05, .01, T.dist('rib'))); lea = T.noise(9, 5, ridged=True, seed=4); f, _, i = T.cells(.06, 1., 1.3); fre = step(.55, .95, f + .3 * n2) * (i > .55)
    col = rgb('#5b4333') * (1 + .10 * n + .08 * n2 + .05 * fine)[:, None]; col = mix(col, rgb('#7d5f48') * (1 + .08 * n2)[:, None], step(-.2, .7, T.noise(1.6, 3, seed=8)) * .50); col = mix(col, rgb('#b2967a') * (1 + .10 * n2)[:, None], np.clip(ridge * .42 + step(.1, .7, T.curv(.05)) * .30, 0, 1)); col = mix(col, rgb('#c2a689'), fre * .20); col = col * (1 - .30 * np.clip(-T.c2, 0, 1) + .22 * np.clip(1.5 * T.curv(.10), -1, 1))[:, None]
    alg = step(.05, .55, T.noise(1.7, 5, seed=30) + .25 * n2 - .4 * ridge) * step(.1, .6, up); col = mix(col, rgb('#6d7550') * (1 + .15 * fine)[:, None], alg * .30)
    bm = step(.30, .48, T.noise(1.9, 2, seed=40)) * step(.0, .4, up) * step(-.2, -.7, z); fb, eb, ib = voronoi(P / .052, .75); r = np.sqrt(np.clip(fb, 0, 9)); r = fb; cone = step(.50, .22, r) * (ib > .40) * bm; pit = step(.16, .08, r) * cone; rib = .85 + .15 * np.sin(np.arctan2(T.noise(20, 1), T.noise(20, 1, seed=3)) * 6); col = mix(col, rgb('#cfc8b4') * (rib + .15 * fine)[:, None], cone * .92); col = mix(col, rgb('#2b2a22'), pit * .9)
    c[:] = mix(c, col, dorsal); d['height'] = mix(d['height'], .0014 * lea + .0008 * n2 + .0006 * fine + .011 * cone - .008 * pit, dorsal); d['rough'] = mix(d['rough'], .60 + .14 * n2 + .15 * cone - .1 * ridge, dorsal)
    pl = shell * (1 - step(-.25, .15, up + .1 * n)); c[:] = mix(c, rgb('#ddd1b0') * (1 + .08 * n + .06 * n2 - .4 * np.clip(-T.c2, 0, 1))[:, None], pl * .9)
    bk = np.maximum(step(.03, -.01, T.dist('beak', False)) * step(.54, .64, q[:, 2]), T.region('jaw') * step(.40, .52, q[:, 2])) * w; gr = T.noise(16, 3, stretch=(3, .5, 1), seed=9); c[:] = mix(c, mix(np.tile(rgb('#5c4f3b'), (N, 1)), rgb('#b8a478'), step(-.3, .6, gr + .3 * n2)) * (1 + .1 * fine)[:, None], bk * .9); d['height'] = mix(d['height'], .0012 * gr, bk); d['rough'] = mix(d['rough'], .38, bk)
    c[:] = mix(c, rgb('#4c4a3c'), step(.095, .056, np.linalg.norm(q - F32([.172, .052, .392]), axis=1)) * head * w * .60); c[:] = mix(c, rgb('#1d211d'), step(.022, .011, np.linalg.norm(q - F32([.034, .050, .655]), axis=1)) * T.skin * .9); d['height'] *= step(-.004, .014, T.dist('almond', False)); c[:] = np.clip(c, 0, 1)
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
