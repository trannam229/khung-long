"""Ophthalmosaurus icenicus, 5 m. The dolphin-shaped ichthyosaur with the largest eyes for its size: deep teardrop body, narrow beak, dorsal fin, vertical crescent tail.
Origin = middle of the body; tuna-like swimmer: the front half stays stiff, the tail beats side to side."""
from lib import *

META = dict(length=5.0, height=1.3, gait='swim', origin='center', wet=.7, headSize=1.1)
VOXEL, VOXEL1, DETAIL = .0050, .010, .10
FACE = ((0, -.02, 1.95), .60)
HEAD, PITCH, OPEN, JAW, JAW_SHUT = (0, .0, 1.42), 2, 13, (0, -.088, .06), -13
BODY = [(0, -.64, -2.44, .008, .012, .012), (0, -.45, -2.27, .018, .03, .03), (0, -.24, -2.09, .032, .055, .055), (0, -.07, -1.90, .046, .085, .085), (0, -.005, -1.68, .058, .105, .110), (0, .0, -1.40, .085, .140, .145), (0, .0, -1.05, .155, .215, .225), (0, .0, -.60, .265, .315, .335), (0, .0, -.05, .365, .405, .435),
        (0, .0, .45, .405, .440, .470), (0, .0, .88, .370, .395, .425), (0, .0, 1.20, .295, .320, .345), (0, .0, 1.46, .220, .245, .260)]
FF = [(.27, -.20, .92), (.50, -.35, .84), (.76, -.50, .62), (1.00, -.62, .26)]
RF = [(.12, -.22, -.90), (.25, -.31, -.98), (.38, -.39, -1.12), (.48, -.44, -1.32)]
E0, ER = (.112, .036, .200), .084                                                       # eye centre in the skull frame, eyeball radius
mid_y = lambda z: np.interp(z, [r[2] for r in BODY], [r[1] for r in BODY])
half_w = lambda z: np.interp(z, [r[2] for r in BODY], [r[3] for r in BODY])

def sculpt(S):
    S.tube('body', BODY, 'body')
    S.tube('epaxial', [(.0, .11, -1.6, .02), (.03, .17, -1.15, .07), (.08, .24, -.6, .13), (.12, .29, .0, .17), (.12, .31, .6, .16), (.09, .25, 1.1, .11)], 'body', .10); S.blob('pectoral', (.20, -.26, .85), (.20, .15, .28), 'body', .11, yaw=-10); S.blob('gut', (0, -.27, .2), (.27, .22, .70), 'body', .14)
    for y in (.045, -.045): S.tube('peduncle', [(.004, y * .4, -1.98, .006), (.034, y * 1.1, -1.65, .020), (.075, y * 1.5, -1.25, .03), (.13, y * 2, -.8, .03)], 'body', .035)                         # tendons to the tail
    S.plate('fluke', [(-1.50, .03), (-1.75, .11), (-1.93, .27), (-2.12, .47), (-2.32, .65), (-2.45, .73), (-2.48, .71), (-2.36, .52), (-2.21, .29), (-2.115, .07), (-2.115, -.07), (-2.22, -.30), (-2.36, -.52), (-2.51, -.73), (-2.49, -.76), (-2.35, -.68), (-2.13, -.49), (-1.93, -.28), (-1.75, -.12), (-1.50, -.03)], (0, 0, 0), 'body', rim=.0065, mid=.026, soft=.16, k=.045)
    S.plate('dorsal', [(.42, .34), (.24, .49), (.06, .65), (-.12, .78), (-.25, .845), (-.30, .83), (-.27, .72), (-.235, .60), (-.235, .48), (-.30, .34), (0, .25)], (0, 0, 0), 'body', rim=.007, mid=.034, soft=.20, k=.06)
    for n, q, c in (('front', FF, 1.), ('rear', RF, .52)):
        a, b, m, e = map(np.array, q); S.tube(n, [(*(a - V3(.09, -.02, 0) * c), .125 * c, .10 * c, .10 * c), (*mix(a, b, .5), .118 * c, .066 * c, .066 * c), (*b, .135 * c, .046 * c, .046 * c), (*mix(b, m, .5), .143 * c, .035 * c, .035 * c), (*m, .125 * c, .027 * c, .027 * c), (*mix(m, e, .5), .088 * c, .020 * c, .020 * c), (*mix(m, e, .85), .045 * c, .014 * c, .014 * c), (*e, .018 * c, .010 * c, .010 * c)], n, .075 * c, cap=(.05 * c, .03 * c))
        s = np.cross((0, 1, 0), unit(e - b))
        for o in (-.085, -.045, -.005, .035, .07): S.line('ray', [p - s * o * k * c + (0, .045 * c, 0) for p, k in ((mix(a, b, .9), .8), (mix(b, m, .4), 1.1), (m, 1.0), (mix(m, e, .5), .66), (mix(m, e, .85), .3))], .0035 * c, .018 * c)
        S.muscle(n + '_m', [a + V3(-.06, .12, .02) * c, mix(a, b, .4) + V3(0, .05, 0) * c, mix(a, b, 1) + V3(0, .02, 0) * c], .085 * c, n, .06 * c, flat=1.2, tendon=.4, belly=.3)
    head(S)
    S.line('fold', [(.20, .17, 1.36), (.255, .0, 1.31), (.22, -.17, 1.33), (.10, -.29, 1.38)], -.0035, .022); S.line('fold', [(.24, .10, 1.24), (.29, -.04, 1.20), (.24, -.21, 1.21)], -.0022, .022)

def head(S):
    with S.at(HEAD, PITCH):
        S.tube('skull', [(0, .0, -.12, .215, .235, .225), (0, .0, .04, .193, .210, .190, 2.1), (0, -.004, .20, .158, .172, .140, 2.2), (0, -.018, .33, .112, .118, .092, 2.3), (0, -.032, .45, .077, .078, .056, 2.4, .08), (0, -.043, .60, .054, .052, .038, 2.4, .08), (0, -.050, .78, .040, .038, .029, 2.4), (0, -.055, .96, .029, .027, .021, 2.3), (0, -.058, 1.08, .020, .018, .015), (0, -.060, 1.125, .012, .011, .009)], 'head', .06, cap=(.08, .009))
        S.blob('eye_mound', V3(*E0) + (-.030, 0, 0), (.090, .118, .135), 'head', .05)
        S.blob('brow', (.098, .130, .195), (.030, .016, .110), 'head', .05, yaw=-12, pitch=4, roll=-18); S.muscle('cheek', [(.165, -.02, .02), (.150, -.09, .13), (.095, -.095, .30)], .05, 'head', .04, flat=.6, tendon=.4)
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.022, -.10, .135, .045, .055), (0, -.026, .06, .128, .036, .052, 2.2), (0, -.018, .20, .098, .032, .042, 2.3), (0, -.006, .33, .068, .029, .034, 2.4), (0, .004, .48, .048, .025, .028, 2.4), (0, .009, .66, .036, .020, .022, 2.4), (0, .010, .84, .026, .015, .017, 2.3), (0, .010, .985, .017, .011, .012), (0, .010, 1.03, .010, .007, .008)], 'jaw', .016, cap=(.05, .007))
        S.tube('mouth', [(0, -.104, .16, .070, .012, .02, 2.4), (0, -.088, .30, .058, .022, .024, 2.8), (0, -.077, .42, .042, .020, .024, 2.8), (0, -.075, .60, .031, .013, .02, 2.8), (0, -.075, .80, .021, .009, .016, 2.6), (0, -.074, .98, .012, .006, .012, 2.4)], None, .006, 'sub', cap=(.012, .006))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, .026, .10, .066, .018, .016, 2.4), (0, .028, .22, .060, .024, .024, 2.8), (0, .029, .34, .043, .022, .022, 2.8), (0, .031, .50, .029, .018, .018, 2.8), (0, .031, .68, .020, .016, .014, 2.6), (0, .027, .86, .011, .014, .010, 2.4)], None, .006, 'sub', cap=(.012, .006)); S.tube('tongue', [(0, .0, .12, .036, .011, .014), (0, .004, .28, .034, .010, .012), (0, .008, .42, .016, .006, .008)], 'jaw', .007)
        E, e = V3(*E0), ER; L = unit(V3(.93, .10, .26)); yaw = math.degrees(math.atan2(L[0], L[2])); S.blob('lids', E, e * 1.10, 'head', e * .45); S.blob('almond', E + L * e * 1.15, (e * .92, e * .76, e * .75), None, e * .09, 'sub', yaw=yaw, roll=-5); S.blob('almond', E, e * 1.012, None, e * .04, 'sub'); S.ball(E, e, L, 'head', bulge=.05, rings=9, seg=22, boost=2.2)
        x_ = unit(np.cross((0, 1, 0), L)); y_ = np.cross(L, x_)
        for q, d, wd in ((1.20, -.0045, .010), (1.42, -.0030, .012)): S.line('lid_fold', [E + unit(L + (x_ * math.cos(a) + y_ * math.sin(a) * .95) * q) * e * 1.1 for a in np.linspace(-.4, 3.9, 13)], d, wd)
        S.blob('nostril', (.076, .024, .385), (.010, .011, .030), None, .008, 'sub', yaw=-22, pitch=12)
        S.line('groove', [(.066, -.028, .46), (.046, -.036, .64), (.034, -.042, .82), (.022, -.048, 1.0)], -.0035, .010)
        edge = lambda z: float(np.interp(z, [.42, .60, .78, .96, 1.08], [.057, .041, .029, .0195, .010])); yl = lambda z: float(np.interp(z, [.42, .60, .78, .96, 1.08], [-.080, -.078, -.0765, -.0745, -.072]))
        for i, z in enumerate(np.linspace(1.07, .44, 22)): l = .024 * (1 + .2 * math.sin(i * 2.4)); S.horn([(edge(z), yl(z) + .012, z, .0050), (edge(z) * 1.05 + .001, yl(z) - l * .4, z, .0040), (edge(z) * 1.03, yl(z) - l, z - .006, .0007)], TOOTH, 'head', up=(0, 0, 1), seg=5, rings=2)
        with S.at(JAW, OPEN):
            e2 = lambda z: float(np.interp(z, [.38, .55, .75, .90, 1.0], [.050, .035, .024, .016, .009]))
            for i, z in enumerate(np.linspace(1.0, .40, 21)): l = .022 * (1 + .2 * math.sin(i * 3)); S.horn([(e2(z), .012, z, .0046), (e2(z), .025 + l * .4, z, .0037), (e2(z) - .001, .025 + l, z - .005, .0007)], TOOTH, 'jaw', up=(0, 0, 1), seg=5, rings=2)

TZ = [-.72, -1.05, -1.36, -1.66, -1.93, -2.20]
def rig(K):
    b = K.bone; at = lambda z: (0, float(mid_y(z)), z); b('root', None, (0, 0, 0)); b('hips', 'root', at(-.35)); b('spine1', 'hips', at(.10)); b('spine2', 'spine1', at(.62)); b('ribs', 'spine1', (0, -.03, .3)); b('neck1', 'spine2', at(1.12)); b('head', 'neck1', HEAD); R = rot(PITCH); b('jaw', 'head', np.array(HEAD) + R @ np.array(JAW)); p = 'hips'
    for i, z in enumerate(TZ, 1): b(f'tail{i}', p, (0, 0, z)); p = f'tail{i}'
    for n, q, par in (('front', FF, 'spine2'), ('rear', RF, 'hips')):
        for i in range(3): b(f'{n}{i + 1}_l', par, q[i]); par = f'{n}{i + 1}_l'
        K.chain(n, [f'{n}{i}_l' for i in (1, 2, 3)], q[0], q[3], .05, .5)
    K.chain('body', [f'tail{i}' for i in range(6, 0, -1)] + ['hips', 'spine1', 'spine2', 'neck1'], (0, 0, -2.45), HEAD, .06, .5); K.chain('head', ['head'], HEAD, (0, -.05, 2.6), .03); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, -.3, 2.5), .012)
    K.soft('ribs', (.2, -.05, .3), (.42, .5, .75), .5, ['hips', 'spine1', 'spine2'])

TRIS, KEEP_DENSE = (24000, 5200), True
DENSE = [((0, -.05, 1.95), (.25, .30, .75), .85), ((.17, .04, 1.62), (.12, .13, .14), 1), ((.65, -.42, .65), (.45, .3, .5), .35), ((0, 0, -2.2), (.1, .8, .5), .35), ((0, .65, -.1), (.08, .3, .4), .3)]
UV = [('tail', [f'tail{i}' for i in range(1, 7)], None), ('trunk', ['hips', 'spine1', 'spine2', 'ribs', 'neck1'], None), ('head', ['head'], None, 1.8), ('jaw', ['jaw'], None, 1.6), ('front', ['front1_l', 'front2_l', 'front3_l'], (0, 0, -1), 1., FF), ('rear', ['rear1_l', 'rear2_l', 'rear3_l'], (0, 0, -1), 1., RF)]
TEXEL_PUSH, AO, MASK = .018, (.06, .5), [.30, .25, 0, 0, .2, .35]

def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up = T.up; n, n2 = T.noise(1.6, 4), T.noise(7, 4, seed=2); fine = T.noise(38, 3, stretch=(1, 1, .35), seed=6); flip = T.region('front*', 'rear*'); head = T.region('head', 'jaw')
    d = skin(T, '#1b2836', '#45586a', '#cfd4d0', scale=.014, amp=.10, wrinkle=.18, feature=0, crack=.04, mud_height=0, mouth_color='#a0605e', tooth=('#efe8d6', '#b0956a'), iris=('#7d6a3c', '#171310'), pupil=.36, rough=.36); c = d['color']; w = (1 - T.mouth) * T.skin
    # dolphin-smooth skin: dark cape, blue-grey flank that swirls up behind the flipper, pale belly
    rel = (y - mid_y(z)) / np.maximum(.10, np.interp(z, [r[2] for r in BODY], [r[4] for r in BODY])); s = rel + .16 * n + .06 * n2 + .20 * up + .14 * np.sin(z * 2.6 + .6); own = mix(mix(np.tile(rgb('#d9dcd6'), (len(z), 1)), rgb('#5b7081'), step(-.62, -.22, s)), rgb('#182430'), step(-.02, .42, s)); own = own * (1 + .10 * n2 + .06 * fine + .10 * n)[:, None]
    q = (P - F32(HEAD)) @ F32(rot(PITCH)); q[:, 0] = np.abs(q[:, 0]); r = np.linalg.norm((q - F32(E0)) * F32([.6, 1, .85]), axis=1)
    beak = step(.36, .55, q[:, 2]) * head; own = mix(own, mix(np.tile(rgb('#c9ccc4'), (len(z), 1)), rgb('#1d2833'), step(-.095, -.055, q[:, 1] + .01 * n2)) * (1 + .1 * n2)[:, None], beak); own = mix(own, rgb('#101820'), step(.150, .100, r) * head * .85)
    streak = step(.05, .02, np.abs(q[:, 1] - .02 - .35 * (-q[:, 2] + .06) * .25)) * step(.08, -.02, q[:, 2]) * step(-.42, -.12, q[:, 2]) * step(.12, .2, q[:, 0]); own = mix(own, rgb('#9fb0b8'), streak * .5)                                                      # pale flash behind the eye
    own = mix(own, mix(np.tile(rgb('#aab4b6'), (len(z), 1)), rgb('#1b2733'), step(-.35, .25, up + .3 * n)) * (1 + .1 * n2)[:, None], flip); own = mix(own, rgb('#141d27') * (1 + .15 * n2)[:, None], np.maximum(step(-1.72, -1.95, z), step(.42, .52, y) * step(.5, .3, z) * step(-.4, -.3, z)) * (1 - flip) * .85)
    f, _, i = T.cells(.050, 1., 1.4); spot = step(.45, .85, f + .3 * n2) * (i > .72) * step(-.45, -.1, s) * step(.55, .15, s); own = mix(own, rgb('#b7c3c6'), spot * .32 * (1 - head)); f, _, i = T.cells(.035, 1., 1.2); spot = step(.5, .85, f) * (i > .7) * step(-.95, -.7, s) * step(-.25, -.5, s); own = mix(own, rgb('#50626f'), spot * .5 * (1 - head) * (1 - flip))
    own = own * (1 - .35 * np.clip(-T.c1, 0, 1) - .3 * np.clip(-T.c2, 0, 1))[:, None]; rake = step(.72, .86, T.noise(5, 2, ridged=True, stretch=(.5, 2.2, .35), seed=12)) * step(.12, .5, T.noise(1.5, 3, seed=13)); own = mix(own, rgb('#b9c4c6'), rake * .40); d['height'] -= rake * .0008                          # thin rake marks
    c[:] = mix(c, own, w * .88); d['rough'] = mix(d['rough'], .34 + .06 * n2, w * .8); c[:] = mix(c, c * .12, step(.005, -.002, T.dist('nostril', False)) * T.skin); d['height'] *= step(-.004, .014, T.dist('almond', False))
    m = T.mat == EYE; a, b = T.aux[m, 0], T.aux[m, 1]; plates = .75 + .25 * step(.03, .10, np.abs((b * 15) % 1 - .5) * 2 - .06) ; ring = step(.52, .56, a) * step(.86, .80, a); c[m] = mix(c[m], rgb('#8f8468') * (plates * (.8 + .25 * T.N[m, 1]))[:, None], ring * .62); d['rough'][m] = .045                # sclerotic ring showing through
    d['thin'] = np.clip(step(-1.95, -2.2, z) * .4 + step(.5, .7, y) * .35 + step(.5, .95, T.region('front3', 'rear3')) * .3, 0, 1) * T.skin; return d

def base(p): p.rot('jaw', JAW_SHUT)
def clips(A):
    A.meta['swimSpeed'] = 4.4; tail = [f'tail{i}' for i in range(1, 7)]; AMP, LAG = [2.5, 4.5, 7.5, 10., 13., 7.], .07
    def body(p, t, a, k=1):
        s = lambda ph: wave(t, ph, k); p.move('hips', .035 * a * s(.12), 0, 0); p.rot('hips', 0, 2.6 * a * s(.02), 1.5 * a * s(.2)); p.rot('spine1', 0, -1.6 * a * s(.0)); p.rot('spine2', 0, -1.2 * a * s(-.05)); p.steady(['neck1', 'head'], .7)
        for i, b in enumerate(tail): p.rot(b, 0, -AMP[i] * a * s(.10 + LAG * i))
    def paddles(p, t, drop=0., back=0., amp=1.):
        for n, ph, g in (('front', 0., 1.), ('rear', .3, .7)):
            for sd, k in (('_l', 1), ('_r', -1)): v = wave(t, ph + (0 if k > 0 else .08)); p.rot(n + '1' + sd, (3 * v + back * .25) * amp, k * back * g, k * (4 * v * amp - drop) * g); p.rot(n + '2' + sd, 2 * v * amp, k * back * .2, k * 3 * wave(t, ph + .1) * amp); p.rot(n + '3' + sd, 0, 0, k * 4 * wave(t, ph + .2) * amp)
    def swim(p, t): base(p); body(p, t, 1.); paddles(p, t, 4, 10); p.rot('hips', .8 * wave(t, .3)); p.rot('jaw', .6 + .3 * wave(t, .3))
    def glide(p, t): base(p); body(p, t, .16); paddles(p, t, -6, -4, 1.2); p.rot('hips', 1.5 * wave(t, .3), 0, 3 * wave(t, .1)); p.rot('jaw', .5); p.scale('ribs', 1 + .01 * wave(t, .2))
    def idle(p, t):
        base(p); body(p, t, .34, 3); paddles(p, t * 2, 4, -8, 2.2); look = pulse(t, .10, .22, .36, .5) - pulse(t, .55, .66, .80, .92); p.move('hips', 0, .05 * wave(t, .1), 0); p.rot('hips', 2 * wave(t, .3), 3 * look, 4 * look); p.rot('neck1', 0, 6 * look); p.rot('head', 0, 6 * look, 4 * look); p.rot('jaw', .6 + 4 * pulse(t, .42, .46, .50, .55)); p.scale('ribs', 1 + .012 * wave(t, .3, 2))
    def call(p, t):
        """Sideways snap at prey: a bend, the beak opens, two quick bites."""
        base(p); body(p, t, .8, 2); paddles(p, t, 10, -14); w = pulse(t, .03, .22, .62, .92); g = pulse(t, .12, .26, .36, .42) + .8 * pulse(t, .46, .54, .60, .66); v = math.sin(2 * math.pi * 8 * t) * pulse(t, .16, .24, .5, .62); p.rot('spine2', -3 * w, 4 * w); p.rot('neck1', -4 * w, 7 * w); p.rot('head', -5 * g, 8 * w + 1.5 * v, 5 * w); p.rot('jaw', .6 + 17 * g)
    return dict(swim=(1.0, 24, swim), glide=(4.6, 40, glide), idle=(8.0, 72, idle), call=(2.2, 44, call))
