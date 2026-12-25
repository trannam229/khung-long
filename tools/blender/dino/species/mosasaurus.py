"""Mosasaurus hoffmannii, 13 m. Marine lizard: a 1.5 m wedge of a skull with conical teeth, barrel trunk, four paddles, long tail whose spine bends down into a shark-like fluke.
Origin = middle of the trunk; swims with the tail, side to side."""
from lib import *

META = dict(length=13.0, height=2.4, gait='swim', origin='center', wet=.55, headSize=1.55)
VOXEL, VOXEL1, DETAIL = .010, .020, .22
FACE = ((0, .10, 5.05), .92)
HEAD, PITCH, OPEN, JAW, JAW_SHUT = (0, .20, 4.30), 3, 22, (0, -.17, .06), -24.5
BODY = [(0, -.92, -7.18, .012, .02, .02), (0, -.60, -6.78, .035, .05, .05), (0, -.30, -6.35, .060, .10, .10), (0, -.10, -5.85, .085, .17, .17), (0, .0, -5.30, .115, .25, .25), (0, .04, -4.5, .175, .34, .35), (0, .05, -3.5, .29, .45, .47), (0, .03, -2.5, .45, .56, .59), (0, .0, -1.6, .63, .65, .69, 2.1), (0, -.02, -.6, .80, .72, .80, 2.2),
        (0, -.02, .5, .88, .75, .86, 2.2), (0, .0, 1.6, .80, .70, .80, 2.2), (0, .04, 2.6, .62, .60, .67, 2.1), (0, .10, 3.4, .48, .48, .55), (0, .15, 4.0, .41, .40, .47), (0, .18, 4.45, .36, .33, .40)]
FF = [(.56, -.40, 2.42), (1.02, -.62, 2.20), (1.55, -.86, 1.78), (2.10, -1.06, 1.02)]                 # front paddle: shoulder, wrist, mid blade, tip
RF = [(.40, -.40, -1.72), (.78, -.58, -1.92), (1.16, -.76, -2.28), (1.52, -.90, -2.86)]
mid_y = lambda z: np.interp(z, [r[2] for r in BODY], [r[1] for r in BODY])
half_w = lambda z: np.interp(z, [r[2] for r in BODY], [r[3] for r in BODY])

def sculpt(S):
    S.tube('body', BODY, 'body')
    S.tube('epaxial', [(0, .16, -5.3, .03), (.02, .30, -4.6, .06), (.06, .42, -3.4, .15), (.14, .46, -2.2, .24), (.22, .46, -1.0, .32), (.24, .46, .5, .34), (.20, .44, 1.9, .28), (.14, .38, 3.0, .20), (.10, .36, 4.0, .13)], 'body', .22)
    S.tube('keel', [(0, .24, -5.4, .02), (0, .42, -4.4, .03), (0, .53, -3.2, .035), (0, .64, -1.8, .03), (0, .70, -.4, .02)], 'body', .07)
    S.muscle('caudofemoral', [(.38, -.18, -1.3), (.30, -.18, -2.6), (.03, -.03, -4.9)], .27, 'body', .16, flat=.6, tendon=.2, belly=.3); S.muscle('tail_low', [(.18, -.40, -1.9), (.11, -.28, -3.2), (.01, -.08, -5.0)], .20, 'body', .14, flat=.6, tendon=.12, belly=.3)
    S.blob('pectoral', (.42, -.46, 2.25), (.40, .28, .60), 'body', .22, yaw=-12); S.blob('gut', (0, -.52, .1), (.62, .42, 1.6), 'body', .3); S.blob('pelvis', (.30, -.42, -1.62), (.30, .24, .46), 'body', .2)
    S.muscle('neck_side', [(.52, .12, 2.5), (.38, .20, 3.4), (.28, .24, 4.3)], .20, 'body', .13, flat=.6, tendon=.4); S.muscle('throat', [(.16, -.42, 2.7), (.15, -.30, 3.6), (.10, -.16, 4.4)], .17, 'body', .12, tendon=.45)
    S.plate('fluke', [(-4.70, .04), (-5.15, .19), (-5.62, .33), (-6.02, .60), (-6.38, .94), (-6.60, 1.08), (-6.70, 1.0), (-6.63, .66), (-6.52, .32), (-6.54, -.02), (-6.78, -.38), (-7.08, -.76), (-7.32, -1.12), (-7.29, -1.20), (-7.02, -1.10), (-6.60, -.82), (-6.13, -.50), (-5.60, -.28), (-5.15, -.18)], (0, 0, 0), 'body', rim=.012, mid=.046, soft=.45, k=.10)
    for i in range(7):                                                                       # fibres that fan out in the fluke
        a, b = [(-5.95, -.02), (-6.0, .05), (-5.8, .08), (-6.4, -.36), (-6.6, -.52), (-6.75, -.62), (-5.6, .10)][i], [(-6.55, .42), (-6.62, .66), (-6.50, .82), (-6.78, -.42), (-7.02, -.72), (-7.18, -.98), (-6.2, .58)][i]
        S.line('ray', [(.05, *mix(np.array(a), np.array(b), t)[::-1]) for t in (0, .35, .7, 1)], .008, .03)
    for n, q, c in (('front', FF, 1.), ('rear', RF, .74)):
        a, b, m, e = map(np.array, q); S.tube(n, [(*(a - (.16, 0, 0)), .30 * c, .24 * c, .24 * c), (*mix(a, b, .5), .27 * c, .165 * c, .165 * c), (*b, .29 * c, .110 * c, .110 * c), (*mix(b, m, .5), .32 * c, .082 * c, .082 * c), (*m, .29 * c, .062 * c, .062 * c), (*mix(m, e, .5), .21 * c, .046 * c, .046 * c), (*mix(m, e, .85), .11 * c, .032 * c, .032 * c), (*e, .045 * c, .022 * c, .022 * c)], n, .20 * c, cap=(.14 * c, .06 * c))
        d = unit(e - b); s = np.cross((0, 1, 0), d)
        for o in (-.20, -.11, -.02, .07, .15):                                                 # five fingers under the skin
            S.line('ray', [p - s * o * k * c + (0, .10 * c, 0) for p, k in ((mix(a, b, .8), .6), (b, .95), (mix(b, m, .6), 1.1), (m, 1.0), (mix(m, e, .55), .62), (mix(m, e, .85), .3))], .014 * c, .045 * c)
        S.muscle(n + '_m', [a + V3(-.16, .30, .04) * c, mix(a, b, .35) + V3(0, .12, 0) * c, mix(a, b, .98) + V3(0, .05, 0) * c], .22 * c, n, .14 * c, flat=1.2, tendon=.4, belly=.3)
    head(S)
    for i in range(6): z = 2.75 + .28 * i + .04 * math.sin(i * 2.1); r = float(half_w(z)); y = float(mid_y(z)); S.line('fold', [(r * 1.08 * math.sin(a), y - r * 1.15 * math.cos(a), z + .10 * math.cos(a)) for a in np.linspace(-.3, 1.5, 7)], -.007, .055)
    for z in np.linspace(-1.0, 1.7, 9): r = float(half_w(z)); S.line('rib', [(r * .72, .36, z + .16), (r * 1.0, .05, z + .06), (r * .98, -.32, z), (r * .68, -.62, z + .06)], .010, .09)

def head(S):
    with S.at(HEAD, PITCH):
        S.tube('skull', [(0, .0, -.14, .31, .24, .32), (0, .0, .08, .365, .245, .31, 2.3), (0, -.005, .32, .355, .225, .27, 2.5, .12), (0, -.015, .58, .290, .200, .215, 2.5, .15), (0, -.030, .84, .222, .165, .165, 2.5, .15), (0, -.045, 1.08, .176, .135, .128, 2.4, .1), (0, -.058, 1.28, .138, .108, .100, 2.3), (0, -.068, 1.42, .102, .080, .080, 2.2), (0, -.076, 1.49, .078, .060, .066)], 'head', .12, cap=(.10, .06))
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.11, -.14, .24, .10, .13), (0, -.115, .10, .315, .100, .135, 2.4), (0, -.105, .36, .300, .092, .120, 2.5), (0, -.092, .62, .238, .080, .100, 2.5), (0, -.078, .88, .178, .070, .082, 2.4), (0, -.066, 1.12, .134, .060, .066, 2.4), (0, -.056, 1.30, .098, .048, .052, 2.3), (0, -.052, 1.415, .050, .028, .030)], 'jaw', .045, cap=(.10, .03))
        S.muscle('adductor', [(.29, .06, .02), (.32, -.12, .14), (.27, -.32, .22)], .115, 'head', .11, flat=.62, tendon=.6); S.muscle('pterygoid', [(.18, -.42, .28), (.20, -.30, .04), (.18, -.16, -.22)], .13, 'jaw', .10, tendon=.6)
        S.muscle('temporal', [(.12, .18, -.10), (.19, .18, .18), (.16, .15, .46)], .095, 'head', .09, flat=1.3); S.blob('quadrate', (.325, -.07, .10), (.055, .12, .10), 'head', .08)
        S.tube('snout_ridge', [(0, .175, .50, .045, .025), (0, .115, .85, .040, .025), (0, .065, 1.15, .035, .022), (0, .020, 1.36, .02, .015)], 'head', .05)
        S.tube('mouth', [(0, -.285, .22, .235, .055, .09, 2.6), (0, -.262, .48, .215, .085, .10, 3), (0, -.228, .76, .158, .080, .10, 3), (0, -.200, 1.02, .118, .066, .09, 2.8), (0, -.178, 1.24, .088, .052, .08, 2.6), (0, -.165, 1.38, .052, .036, .06, 2.4)], None, .018, 'sub', cap=(.08, .03))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, .035, .16, .225, .095, .075, 2.6), (0, .035, .42, .205, .10, .10, 3), (0, .035, .68, .150, .10, .092, 3), (0, .030, .94, .108, .09, .078, 2.8), (0, .025, 1.16, .076, .08, .062, 2.6), (0, .020, 1.30, .042, .07, .045, 2.4)], None, .018, 'sub', cap=(.08, .03))
            S.tube('tongue', [(0, -.055, .16, .12, .040, .05), (0, -.050, .45, .115, .036, .05), (0, -.048, .72, .075, .028, .035), (0, -.040, .90, .03, .016, .02)], 'jaw', .02)
        eyelids(S, (.247, .070, .560), .056, (.88, .26, .34), brow=0, slit=.60, orbit=.8); S.blob('brow', (.236, .136, .555), (.040, .026, .125), 'head', .05, yaw=-13, pitch=8, roll=-14)
        S.blob('nostril', (.088, .030, 1.15), (.020, .020, .062), None, .016, 'sub', yaw=-10, pitch=12); S.blob('nostril_rim', (.082, .052, 1.13), (.020, .014, .075), 'head', .02, yaw=-10, pitch=12)
        S.line('lip', [(.330, -.262, .24), (.272, -.235, .50), (.208, -.200, .78), (.166, -.178, 1.04), (.128, -.162, 1.26), (.088, -.146, 1.40), (.05, -.140, 1.47)], .010, .028, False)
        with S.at(JAW, OPEN): S.line('lip_low', [(.300, -.02, .24), (.262, -.02, .50), (.196, -.018, .78), (.148, -.016, 1.02), (.110, -.012, 1.22), (.05, -.015, 1.38)], .008, .026, False)
        edge = lambda z: float(np.interp(z, [.22, .50, .78, 1.04, 1.26, 1.42, 1.50], [.272, .238, .180, .140, .106, .066, .03])); yl = lambda z: float(np.interp(z, [.22, .50, .78, 1.04, 1.26, 1.42, 1.50], [-.268, -.245, -.212, -.186, -.166, -.146, -.13]))
        for i, z in enumerate(np.linspace(1.475, .34, 14)):
            l = (.118 if 1 <= i <= 9 else .088) * (1 + .13 * math.sin(i * 2.4)); r = .014 + .13 * l; x, y = edge(z), yl(z); S.horn([(x * .99, y + .035, z, r), (x * 1.03 + .004, y - l * .25, z + .004, r * .88), (x * 1.045 + .006, y - l * .65, z - .006, r * .52), (x * 1.02 + .004, y - l, z - .032, .0025)], TOOTH, 'head', up=(0, 0, 1), seg=8, rings=5)
        for i, (x, z) in enumerate(((.055, .52), (.050, .62), (.045, .72), (.038, .80))): S.horn([(x, -.13, z, .016), (x, -.17, z - .006, .012), (x, -.20, z - .024, .002)], TOOTH, 'head', up=(0, 0, 1), seg=6, rings=3)   # pterygoid teeth on the palate
        with S.at(JAW, OPEN):
            e2 = lambda z: float(np.interp(z, [.26, .50, .78, 1.02, 1.22, 1.36], [.250, .222, .162, .120, .086, .04]))
            for i, z in enumerate(np.linspace(1.345, .34, 13)):
                l = (.108 if 1 <= i <= 8 else .080) * (1 + .13 * math.sin(i * 3.0)); r = .013 + .13 * l; x = e2(z); S.horn([(x, -.055, z, r), (x + .002, l * .22 - .02, z + .006, r * .92), (x - .002, l * .65 - .02, z - .006, r * .55), (x - .010, l - .02, z - .028, .0025)], TOOTH, 'jaw', up=(0, 0, 1), seg=8, rings=5)

TZ = [-1.95, -2.65, -3.35, -4.05, -4.72, -5.35, -5.95, -6.50]
def rig(K):
    b = K.bone; at = lambda z: (0, float(mid_y(z)), z); b('root', None, (0, 0, 0)); b('hips', 'root', at(-1.2)); b('spine1', 'hips', at(-.1)); b('spine2', 'spine1', at(1.3)); b('ribs', 'spine1', (0, -.05, .4)); b('neck1', 'spine2', at(2.6)); b('neck2', 'neck1', at(3.5)); b('head', 'neck2', HEAD); R = rot(PITCH); b('jaw', 'head', np.array(HEAD) + R @ np.array(JAW)); p = 'hips'
    for i, z in enumerate(TZ, 1): b(f'tail{i}', p, (0, max(float(mid_y(z)), -.02), z)); p = f'tail{i}'
    for n, q, par in (('front', FF, 'spine2'), ('rear', RF, 'hips')):
        for i in range(3): b(f'{n}{i + 1}_l', par, q[i]); par = f'{n}{i + 1}_l'
        K.chain(n, [f'{n}{i}_l' for i in (1, 2, 3)], q[0], q[3], .12, .5)
    K.chain('body', [f'tail{i}' for i in range(8, 0, -1)] + ['hips', 'spine1', 'spine2', 'neck1', 'neck2'], (0, -.02, -7.2), HEAD, .14, .5); K.chain('head', ['head'], HEAD, (0, .1, 6), .06); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, -.3, 5.8), .03)
    K.soft('ribs', (.45, -.1, .3), (.9, 1.0, 1.7), .55, ['hips', 'spine1', 'spine2'])

TRIS, KEEP_DENSE = (26000, 5900), True
DENSE = [((0, .05, 5.0), (.45, .60, 1.0), .95), ((.26, .27, 4.86), (.13, .13, .14), 1), ((1.4, -.8, 1.8), (1.0, .6, 1.0), .35), ((1.0, -.7, -2.3), (.8, .5, .8), .3), ((0, -.1, -6.5), (.2, 1.3, .9), .3)]
UV = [('tail', [f'tail{i}' for i in range(1, 9)], None), ('trunk', ['hips', 'spine1', 'spine2', 'ribs', 'neck1', 'neck2'], None), ('head', ['head'], None, 1.9), ('jaw', ['jaw'], None, 1.7), ('front', ['front1_l', 'front2_l', 'front3_l'], (0, 0, -1), 1., FF), ('rear', ['rear1_l', 'rear2_l', 'rear3_l'], (0, 0, -1), 1., RF)]
TEXEL_PUSH, AO = .035, (.12, 1.1)

def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up = T.up; n, n2 = T.noise(.75, 4), T.noise(3.4, 4, seed=2); flip = T.region('front*', 'rear*'); head = T.region('head', 'jaw'); w = (1 - getattr(T, 'mouth', 0)) * T.skin
    f1, _, i1 = T.cells(.30, 1., .9); f2, _, i2 = T.cells(.11, 1., 1.6); blot = step(.35, .85, f1 + .3 * n2) * (i1 > .5) * step(.6, -.1, up) * step(-.75, -.2, up); bars = step(.30, .95, np.sin(2 * math.pi * (z * .62 + .35 * n)) + .7 * n2) * step(-.45, .1, up) * step(.95, .5, up)
    d = skin(T, '#1a252c', '#4a5d62', '#c6c1b0', np.clip(np.maximum(blot * .75, bars * .55) * (1 - .6 * head), 0, 1), '#17212a', scale=.024, amp=.36, wrinkle=.40, feature=0, crack=.05, mud_height=0, mouth_color='#93504e', tooth=('#efe6cf', '#9c7c4c'), iris=('#a98a34', '#33250c'), pupil=.30, rough=.46); c = d['color']
    # countershading: a crisp, ragged line between the dark back and the pale belly
    rel = (y - mid_y(z)) / np.maximum(.25, np.interp(z, [r[2] for r in BODY], [r[4] for r in BODY])); line = rel + .22 * n + .13 * n2 + .30 * up; c[:] = mix(c, rgb('#c9c4b4') * (1 + .10 * n2 - .35 * np.clip(-T.c2, 0, 1))[:, None], step(-.42, -.66, line) * (1 - flip) * w * .9)
    c[:] = mix(c, rgb('#17222a') * (1 + .35 * n2)[:, None], step(.35, .75, line) * (1 - flip) * w * .55)
    pale = step(.66, 1.05, f2 + .35 * n2) * (i2 > .74) * step(-.3, .3, T.noise(.6, 3, seed=21)) * step(-.1, .5, up + .4 * n) * T.skin * (1 - .5 * head); c[:] = mix(c, rgb('#7f939a') * (1 + .3 * n2)[:, None], pale * .40)
    fine = T.noise(15, 4, stretch=(1, 1, .4), seed=6); c[:] = c * (1 + .13 * fine)[:, None]
    scar = step(.66, .84, T.noise(1.5, 3, ridged=True, stretch=(.6, 1.8, .5), seed=12)) * step(.05, .45, T.noise(.8, 3, seed=13)); c[:] = mix(c, rgb('#aeb6b0'), scar * .42 * w); d['height'] = d['height'] - scar * .0035 * w                       # bite scars from rivals
    edge = step(.10, .6, T.curv(.09)) * np.maximum(flip, step(-5.6, -6.2, z)); c[:] = mix(c, rgb('#8d9c9c'), edge * .35); c[:] = mix(c, rgb('#cfcaba') * (1 + .12 * n2)[:, None], flip * step(-.1, -.6, up) * .7)
    lips = step(.030, .008, np.minimum(T.dist('lip'), T.dist('lip_low'))) * w; c[:] = mix(c, rgb('#8c8a80') * (1 + .2 * n2)[:, None], lips * .5); gum = step(.05, .015, T.dist('mouth', False)) * step(.01, .03, T.dist('mouth', False)) * head * T.skin; c[:] = mix(c, rgb('#7d4c4a'), gum * .75)
    q = (P - F32(HEAD)) @ F32(rot(PITCH)); q[:, 0] = np.abs(q[:, 0]); c[:] = mix(c, rgb('#10161a'), step(.125, .070, np.linalg.norm(q - F32([.262, .076, .565]), axis=1)) * head * w * .7); c[:] = mix(c, c * .12, step(.010, -.004, T.dist('nostril', False)) * T.skin); d['height'] *= step(-.006, .022, T.dist('almond', False))
    pits = step(.018, .006, np.linalg.norm(np.stack([(q[:, 2] * 14 + .5) % 1 - .5, (q[:, 1] + .150) * 14], 1), axis=1) / 14) * step(.62, .8, q[:, 2]) * w * head; d['height'] -= pits * .008; c[:] = c * (1 - .6 * pits)[:, None]                                       # nerve pits along the upper jaw
    d['thin'] = np.clip(step(.45, .95, T.region('front3', 'rear3')) * .25 + step(-6.0, -6.5, z) * .3, 0, 1) * T.skin; return d

def base(p): p.rot('jaw', JAW_SHUT)
def clips(A):
    tail = [f'tail{i}' for i in range(1, 9)]; A.meta['swimSpeed'] = 3.4
    AMP, LAG = [3.0, 5.0, 6.8, 8.5, 10.2, 11.8, 13.0, 14.0], .075
    def body(p, t, a, k=1):
        """One travelling wave from the shoulders to the fluke; the head stays on course."""
        s = lambda ph: wave(t, ph, k); p.move('hips', .10 * a * s(.10), 0, 0); p.rot('hips', 0, 1.8 * a * s(.0), 1.2 * a * s(.2)); p.rot('spine1', 0, -1.6 * a * s(-.05)); p.rot('spine2', 0, -1.8 * a * s(-.12)); p.steady(['neck1', 'neck2', 'head'], .75)
        for i, b in enumerate(tail): p.rot(b, 0, -AMP[i] * a * s(.10 + LAG * i))
    def paddles(p, t, drop=0., back=0., amp=1.):
        for n, ph, g in (('front', 0., 1.), ('rear', .3, .8)):
            for sd, k in (('_l', 1), ('_r', -1)):
                v = wave(t, ph + (.0 if k > 0 else .12)); p.rot(n + '1' + sd, (4 * v + back * .3) * amp * g, k * back * g, k * (5 * v - drop) * g); p.rot(n + '2' + sd, 3 * v * amp, k * back * .3, k * 4 * wave(t, ph + .12) * amp); p.rot(n + '3' + sd, 0, 0, k * 6 * wave(t, ph + .22) * amp)
    def breath(p, t): p.scale('ribs', 1 + .012 * wave(t, .3), 1 + .010 * wave(t, .3))
    def swim(p, t): base(p); body(p, t, 1.); paddles(p, t, 6, 22); p.rot('jaw', 1.2 + .8 * wave(t, .4)); breath(p, t); p.rot('head', .8 * wave(t, .1), 0, 0)
    def glide(p, t): base(p); body(p, t, .22); paddles(p, t, -4, 6, .6); p.rot('hips', 1.2 * wave(t, .3), 0, 2.5 * wave(t, .1)); p.rot('jaw', 1 + .5 * wave(t, .4)); breath(p, t)
    def idle(p, t):
        base(p); body(p, t, .34, 2); paddles(p, t, 4, -6, 1.6); look = pulse(t, .08, .22, .38, .52) - pulse(t, .55, .68, .80, .94); p.move('hips', 0, .10 * wave(t, .1), 0); p.rot('neck1', 0, 6 * look); p.rot('neck2', 0, 7 * look, 3 * look); p.rot('head', -2, 7 * look, 5 * look); p.rot('jaw', 1.2 + 7 * pulse(t, .40, .46, .52, .60)); breath(p, t)
    def call(p, t):
        """Threat gape: the head draws back, the jaws open wide with a tremor, then snap shut and the neck kicks forward."""
        base(p); body(p, t, .5, 2); paddles(p, t, 10, -14); w = pulse(t, .02, .22, .60, .74); g = pulse(t, .14, .34, .62, .70); sn = pulse(t, .66, .72, .76, .95); v = math.sin(2 * math.pi * 9 * t) * pulse(t, .30, .38, .56, .64)
        p.move('hips', 0, 0, -.22 * w + .30 * sn); p.rot('neck1', -5 * w + 3 * sn); p.rot('neck2', -6 * w + 4 * sn, 0, 1.2 * v); p.rot('head', -11 * g + 6 * sn, 0, 1.5 * v); p.rot('jaw', 1.2 + 38 * g + 1.6 * v); p.scale('ribs', 1 + .03 * w)
    return dict(swim=(2.3, 36, swim), glide=(5.0, 40, glide), idle=(9.0, 72, idle), call=(3.0, 54, call))
