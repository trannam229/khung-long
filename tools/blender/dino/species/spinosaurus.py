"""Spinosaurus aegyptiacus, 13.9 m, after the 2020 reconstruction: short hind legs, sail of 1.65 m spines, paddle tail, crocodile-like snout with a rosette."""
from lib import *

META = dict(length=13.9, height=4.6, gait='biped', wet=.06)
VOXEL, VOXEL1, DETAIL = .014, .02, .26
FACE = ((0, 3.30, 5.10), 1.0)
HEAD, PITCH, OPEN, JAW, JAW_SHUT = (0, 3.50, 4.36), 13, 22, (0, -.19, .0), -22
HIP, KNEE, ANKLE, BALL = (.38, 2.12, -.15), (.56, 1.42, .50), (.49, .60, -.14), (.50, .13, .10)
TOES = dict(toe2=[(.44, .12, .14), (.34, .09, .40), (.29, .08, .56)], toe3=[(.50, .125, .16), (.515, .09, .48), (.52, .08, .70)], toe4=[(.56, .12, .13), (.69, .09, .37), (.76, .08, .51)])
SH, EL, WR = (.55, 1.98, 2.72), (.70, 1.40, 2.42), (.62, 1.06, 2.90)
BODY = [(0, 1.95, -7.95, .012, .02, .02), (0, 1.96, -7.0, .045, .08, .08), (0, 1.99, -5.6, .085, .14, .14), (0, 2.07, -4.2, .15, .21, .23), (0, 2.18, -2.8, .24, .30, .36, 2, .1), (0, 2.28, -1.5, .35, .42, .54, 2.1, .12), (0, 2.34, -.6, .44, .50, .68, 2.2, .1),
        (0, 2.35, .2, .52, .52, .80, 2.2, .1), (0, 2.32, 1.1, .68, .54, .87, 2.2, .1), (0, 2.31, 1.95, .74, .57, .85, 2.15, .1), (0, 2.40, 2.55, .60, .53, .76, 2.1, .08), (0, 2.62, 2.98, .41, .45, .58, 2.1), (0, 2.90, 3.38, .30, .37, .43), (0, 3.18, 3.72, .235, .31, .35), (0, 3.40, 4.02, .20, .265, .31), (0, 3.48, 4.30, .19, .22, .27)]
SAIL = np.array([(2.98, 2.98), (2.72, 3.50), (2.35, 4.00), (1.85, 4.42), (1.35, 4.56), (.85, 4.46), (.35, 4.40), (-.10, 4.22), (-.50, 3.85), (-.90, 3.36), (-1.35, 2.94), (-1.7, 2.74)])
FIN = np.array([(-1.7, .40, .50), (-2.4, .62, .46), (-3.4, .84, .52), (-4.6, .90, .56), (-5.8, .78, .50), (-6.8, .58, .38), (-7.6, .30, .20), (-8.0, .06, .05)])     # z, above, below the tail axis
spine_y = lambda z: np.interp(z, [r[2] for r in BODY], [r[1] for r in BODY])
sail_y = lambda z: pchip(-SAIL[:, 0], SAIL[:, 1:2], -np.atleast_1d(z))[:, 0]
fin_y = lambda z, i: pchip(-FIN[:, 0], FIN[:, 1:3], -np.atleast_1d(z))[:, i]
SPINES = np.linspace(2.78, -1.55, 16)

def sculpt(S):
    S.tube('body', BODY, 'body')
    S.blob('ilium', (.27, 2.62, .0), (.18, .24, .74), 'body', .2, yaw=2)
    S.tube('epaxial', [(.0, 1.99, -6.6, .02), (.03, 2.12, -4.6, .05), (.10, 2.42, -2.9, .10), (.17, 2.68, -1.3, .14), (.20, 2.80, .2, .15), (.20, 2.80, 1.4, .16), (.15, 2.90, 2.3, .16), (.0, 3.07, 2.95, .15), (.0, 3.32, 3.45, .13), (.0, 3.57, 3.92, .11), (.0, 3.64, 4.22, .08), (.0, 3.62, 4.44, .05)], 'body', .14)
    S.muscle('scapula', [(.52, 1.98, 2.80), (.68, 2.32, 2.45), (.64, 2.60, 1.80)], .14, 'body', .24, flat=.55, tendon=.15)
    S.blob('pectoral', (.0, 1.84, 2.52), (.60, .34, .50), 'body', .28, pitch=18); S.blob('gut', (0, 1.78, 1.2), (.56, .36, 1.05), 'body', .3)
    S.muscle('cfl', [(.0, 2.07, -4.3), (.16, 2.06, -2.6), (.32, 2.02, -1.2), (.42, 1.94, -.30)], .29, 'body', .16, flat=.70, belly=.72, tendon=.03)
    S.muscle('neck_side', [(.42, 2.36, 2.75), (.33, 2.82, 3.22), (.25, 3.20, 3.72), (.16, 3.46, 4.25)], .16, 'body', .24, flat=.7, belly=.5, tendon=.6)
    S.muscle('throat', [(.0, 2.06, 2.95), (.0, 2.46, 3.38), (.0, 2.90, 3.82), (.0, 3.18, 4.25)], .15, 'body', .12, tendon=.6)
    # sail: a thin sheet of skin over 16 neural spines, scalloped between the tips
    zs = np.linspace(2.98, -1.7, 90); w = np.interp(zs, SPINES[::-1], np.arange(16)[::-1]); top = sail_y(zs) - .030 * np.abs(np.sin(w * math.pi))
    S.plate('sail', [(2.9, 2.55), *zip(zs, top), (-1.6, 2.4)], (0, 0, 0), 'body', rim=.017, mid=.040, soft=1.0, k=.16)
    r = np.random.default_rng(3)
    for i, z in enumerate(SPINES):
        t = sail_y(z)[0] - .012; b = 2.72; lean = np.interp(z, [-1.5, 0, 1.4, 2.8], [-.16, -.10, -.02, .10]) + r.uniform(-.015, .015)
        S.tube('nspine', [(0, b, z - lean, .078, .10), (0, mix(b, t, .4), z - lean * .5, .054, .062), (0, mix(b, t, .8), z - lean * .12, .041, .046), (0, t, z, .032, .036)], None, .05, 'line', amp=.030, up=(0, 0, 1))
    # paddle tail: long neural spines above, chevrons below
    zt = np.linspace(-1.7, -8.0, 60); up, dn = fin_y(zt, 0), fin_y(zt, 1); y = spine_y(zt); q = np.abs(np.sin((zt + 1.7) * math.pi / .27))
    S.plate('fin', [*zip(zt, y + up - .02 * q), *list(zip(zt, y - dn + .015 * q))[::-1]], (0, 0, 0), 'body', rim=.015, mid=.045, soft=.5, k=.12)
    for z in np.arange(-1.97, -7.6, -.27):
        c = spine_y(z); a, b = fin_y(z, 0)[0], fin_y(z, 1)[0]; S.tube('nspine', [(0, c + .05, z + .22, .045), (0, c + a * .6, z + .08, .034), (0, c + a - .02, z - .04, .022)], None, .034, 'line', amp=.017); S.tube('nspine', [(0, c - .08, z + .16, .036), (0, c - b * .6, z + .02, .028), (0, c - b + .02, z - .10, .02)], None, .03, 'line', amp=.013)
    theropod_leg(S, HIP, KNEE, ANKLE, BALL, .76, TOES, tw=.078, claw=.85, pad=.040); S.blob('haunch', (.40, 2.06, .0), (.20, .46, .42), 'leg', .22, pitch=30)
    S.tube('hallux', [(.40, .30, .0, .045), (.33, .16, .06, .042), (.30, .08, .16, .036)], 'leg', .04); S.horn([(.30, .08, .17, .030), (.292, .07, .23, .022), (.285, .02, .27, .002)], CLAW, 'foot_l', seg=7)
    head(S); arm(S)
    for i, (y, z, r_, w) in enumerate([(2.30, 2.92, .52, .045), (2.60, 3.16, .43, .034), (2.84, 3.40, .37, .04), (3.02, 3.60, .33, .03), (3.18, 3.80, .29, .034), (3.30, 4.02, .26, .028)]):
        S.line('fold', [(r_ * math.sin(a) * .96, y - r_ * math.cos(a) * .72, z + r_ * math.cos(a) * .95) for a in np.linspace(-.3, 1.5, 7)], -.13 * w, 1.3 * w)
    for i, (z, w) in enumerate([(.62, .06), (.84, .065), (1.06, .05), (1.30, .07), (1.54, .055), (1.78, .07), (2.0, .05)]): S.line('rib', [(.56, 2.72, z + .10), (.72, 2.36, z - .02), (.68, 1.95, z + .02), (.42, 1.62, z + .16)], .09 * w, 1.2 * w)

def head(S):
    with S.at(HEAD, PITCH):
        S.tube('skull', [(0, .0, -.12, .15, .15, .20, 2.4), (0, .01, .06, .215, .185, .26, 2.5, .05), (0, .0, .24, .215, .185, .255, 2.6, .12), (0, -.02, .42, .170, .165, .235, 2.6, .2), (0, -.055, .60, .128, .135, .200, 2.6, .2), (0, -.10, .84, .100, .110, .150, 2.6, .16),
                         (0, -.135, 1.06, .088, .090, .115, 2.5, .12), (0, -.150, 1.22, .077, .072, .088, 2.4, .1), (0, -.158, 1.35, .098, .070, .112, 2.4, .1), (0, -.170, 1.47, .098, .060, .110, 2.4, .1), (0, -.180, 1.53, .080, .048, .090, 2.3)], 'head', .08, cap=(.08, .06))
        S.muscle('temporal', [(.12, .13, -.10), (.19, .08, .05), (.20, -.10, .18)], .08, 'head', .08, flat=.7)
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.05, -.14, .13, .09, .09, 2.4), (0, -.09, .05, .180, .10, .15, 2.5, -.08), (0, -.095, .30, .158, .09, .125, 2.6), (0, -.075, .60, .112, .075, .090, 2.6), (0, -.055, .90, .080, .062, .068, 2.5), (0, -.050, 1.12, .064, .058, .060, 2.4), (0, -.050, 1.30, .084, .068, .072, 2.4), (0, -.050, 1.42, .080, .062, .066, 2.4), (0, -.048, 1.47, .062, .05, .054, 2.3)], 'jaw', .03, cap=(.06, .05))
        S.muscle('adductor', [(.19, -.02, .05), (.20, -.20, .10), (.165, -.42, .14)], .085, 'head', .07, flat=.62, tendon=.6); S.muscle('pterygoid', [(.11, -.44, .18), (.14, -.34, .0), (.12, -.18, -.14)], .10, 'jaw', .08, tendon=.6)
        # brow ridges, fluted midline crest, jugal, long nasal ridges
        S.tube('postorbital', [(.165, .13, .18, .036, .026), (.180, .158, .28, .040, .034), (.170, .162, .38, .034, .030), (.145, .148, .46, .022, .02)], 'head', .05); S.tube('lacrimal', [(.155, .152, .41, .028, .026), (.120, .124, .50, .026, .026), (.085, .065, .63, .016, .016)], 'head', .05); S.blob('jugal', (.175, -.14, .30), (.035, .045, .17), 'head', .09, pitch=4, yaw=-14)
        S.plate('crest', [(.32, .10), (.38, .18), (.44, .220), (.51, .232), (.59, .218), (.68, .172), (.77, .10), (.86, .02), (.6, .0)], (0, 0, 0), 'head', rim=.014, mid=.026, soft=.08, k=.05)
        for i in range(5): z = .44 + .07 * i; S.line('flute', [(.03, .06 - .02 * i, z + .02), (.022, .13 - .02 * i, z), (.012, .20 - .025 * i, z - .01)], .008, .018)
        S.line('maxilla', [(.13, .03, .60), (.105, -.03, .84), (.085, -.075, 1.06), (.075, -.10, 1.2)], .010, .03); S.blob('fossa', (.165, .0, .57), (.05, .05, .11), None, .06, 'sub', yaw=-10, pitch=10)
        r = np.random.default_rng(7)
        for i in range(12): z = .92 + .05 * i; S.blob('nasal', (r.uniform(-.005, .035), np.interp(z, [.9, 1.06, 1.22, 1.5], [.0, -.045, -.08, -.115]) - .004, z), r.uniform(.6, 1.1) * V3(.024, .010, .032), 'head', .03, pitch=10, yaw=r.uniform(-40, 40))
        S.tube('mouth', [(0, -.255, .18, .135, .05, .09, 2.6), (0, -.265, .42, .112, .10, .10, 3), (0, -.265, .70, .076, .09, .09, 3), (0, -.255, 1.0, .056, .06, .07, 3), (0, -.250, 1.22, .046, .05, .06, 2.8), (0, -.275, 1.38, .066, .065, .06, 2.8), (0, -.275, 1.46, .056, .05, .06, 2.6)], None, .012, 'sub', cap=(.06, .035))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, .02, .14, .125, .08, .06, 2.6), (0, .02, .34, .122, .08, .10, 3), (0, .02, .62, .080, .08, .085, 3), (0, .02, .92, .050, .08, .070, 2.8), (0, .02, 1.12, .038, .08, .060, 2.6), (0, .02, 1.30, .054, .08, .060, 2.6), (0, .02, 1.39, .046, .07, .055, 2.4)], None, .012, 'sub', cap=(.05, .03))
            S.tube('tongue', [(0, -.055, .16, .06, .03, .04), (0, -.050, .42, .066, .03, .04), (0, -.045, .74, .040, .024, .03), (0, -.040, .98, .02, .015, .02)], 'jaw', .015)
        eyelids(S, (.170, .095, .355), .054, (.90, .16, .36), brow=.7)
        S.blob('nostril', (.092, -.045, .90), (.022, .014, .036), None, .016, 'sub', pitch=14, yaw=-10); S.line('nostril_rim', [(.105, -.06, .84), (.10, -.022, .87), (.092, -.018, .92), (.088, -.045, .96)], .007, .014)
        S.line('lip', [(.19, -.24, .30), (.150, -.245, .48), (.116, -.242, .72), (.088, -.236, 1.00), (.076, -.225, 1.20), (.096, -.262, 1.35), (.094, -.270, 1.46), (.05, -.258, 1.56), (0, -.255, 1.585)], .010, .018, False)
        S.line('lip_groove', [(.20, -.19, .30), (.165, -.20, .48), (.124, -.20, .72), (.095, -.198, 1.00), (.082, -.19, 1.20), (.105, -.215, 1.35), (.103, -.222, 1.46), (.05, -.215, 1.575), (0, -.21, 1.59)], -.005, .014, False)
        with S.at(JAW, OPEN):
            S.line('lip', [(.165, .0, .22), (.148, .0, .36), (.108, .0, .62), (.076, .0, .92), (.064, .0, 1.12), (.082, .01, 1.30), (.074, .01, 1.42), (.03, .0, 1.51), (0, .0, 1.52)], .008, .016, False); S.line('jaw_groove', [(.17, -.07, .12), (.155, -.07, .38), (.108, -.06, .66), (.076, -.045, .96)], -.006, .016)
        teeth(S)

def teeth(S):
    """Straight conical croc teeth. Premaxillary rosette, gap over the notch, small maxillary row peaking at the third; the lower rosette is the longest and shows outside the lips."""
    up = [(.022, 1.520, .085), (.058, 1.500, .125), (.080, 1.455, .150), (.084, 1.405, .135), (.078, 1.350, .10)] + [(float(np.interp(z, [.36, .6, .84, 1.14], [.150, .110, .082, .066])), z, l) for z, l in zip(np.linspace(1.12, .38, 11), [.07, .10, .125, .125, .11, .10, .09, .08, .07, .06, .05])]
    for i, (x, z, l) in enumerate(up):
        l *= .85 + .15 * math.sin(i * 2.4); r = .009 + .075 * l; y = float(np.interp(z, [.3, 1.1, 1.24, 1.36, 1.52], [-.235, -.225, -.218, -.250, -.250])); S.horn([(x, y + .012, z, r), (x * 1.03, y - l * .5, z - .002, r * .74), (x * 1.02, y - l * .85, z - .010, r * .36), (x * 1.0, y - l, z - .016, .002)], TOOTH, 'head', up=(0, 0, 1), seg=6, rings=4)
    with S.at(JAW, OPEN):
        lo = [(.020, 1.470, .07), (.050, 1.440, .075), (.078, 1.385, .070), (.080, 1.300, .080)] + [(float(np.interp(z, [.3, .6, .9, 1.2], [.136, .094, .063, .052])), z, l) for z, l in zip(np.linspace(1.22, .32, 13), [.09, .08, .09, .095, .09, .085, .08, .075, .07, .06, .055, .05, .04])]
        for i, (x, z, l) in enumerate(lo): l *= .9 + .12 * math.sin(i * 3.1); r = .008 + .07 * l; o = 1.0 if i < 2 else 1.42 if i < 4 else 1.62 if i == 4 else 1.05; S.horn([(x, -.012, z, r), (x * o, l * .5, z + .004, r * .74), (x * o * 1.02, l * .85, z, r * .36), (x * o, l, z - .006, .002)], TOOTH, 'jaw', up=(0, 0, 1), seg=6, rings=4)

def arm(S):
    S.tube('uparm', [(*SH, .16, .22, .22), (.64, 1.72, 2.56, .135, .17, .17), (*EL, .095, .115, .125)], 'arm', .14, up=(0, 0, 1)); S.muscle('deltoid', [(.56, 2.24, 2.78), (.70, 1.86, 2.70), (.71, 1.52, 2.50)], .14, 'arm', .08, flat=.7); S.muscle('triceps', [(.60, 2.02, 2.42), (.70, 1.70, 2.36), (.70, 1.42, 2.32)], .13, 'arm', .07, flat=.75)
    S.tube('forearm', [(*EL, .098, .11, .12), (.685, 1.26, 2.60, .10, .105, .10), (*WR, .062, .07, .07)], 'arm', .06, up=(0, 1, 0)); S.muscle('extensor', [(.75, 1.44, 2.50), (.745, 1.28, 2.66), (.66, 1.12, 2.86)], .07, 'arm', .05, flat=.8); S.blob('palm', (.61, .98, 2.98), (.05, .085, .085), 'arm', .05, pitch=35)
    for n, w, p, c in (('fing1', .040, [(.565, .98, 3.03), (.53, .86, 3.13), (.52, .77, 3.17)], .30), ('fing2', .036, [(.61, .95, 3.06), (.60, .80, 3.17), (.595, .68, 3.21)], .22), ('fing3', .030, [(.655, .95, 3.02), (.67, .82, 3.11), (.675, .72, 3.13)], .17)):
        a, b, e = map(np.array, p); S.tube(n, [(*a, w * 1.1), (*b, w), (*e, w * .85)], 'arm', .035); d = unit(e - b); o = V3(0, 0, .3) * c; S.horn([(*mix(b, e, .8), w * .9, w * 1.05), (*(e + d * c * .4 + o * .28), w * .62, w * .9), (*(e + d * c * .8 + o * .20), w * .34, w * .52), (*(e + d * c * 1.08 - o * .12), .002, .002)], CLAW, 'hand_l', up=(0, 0, 1), seg=9, rings=7)

def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, 2.30, -.15)); p = 'hips'
    for i, (y, z) in enumerate([(2.35, .50), (2.33, 1.20), (2.36, 1.95)], 1): b(f'spine{i}', p, (0, y, z)); p = f'spine{i}'
    chest = p; b('ribs', chest, (0, 2.15, 1.6))
    for i, (y, z) in enumerate([(2.52, 2.72), (2.82, 3.25), (3.10, 3.62), (3.34, 3.95)], 1): b(f'neck{i}', p, (0, y, z)); p = f'neck{i}'
    b('head', p, HEAD); R = rot(PITCH); b('jaw', 'head', np.array(HEAD) + R @ np.array(JAW)); b('throat', 'neck3', (0, 2.85, 3.85)); p = 'hips'
    for i, z in enumerate([-.95, -1.7, -2.55, -3.45, -4.35, -5.25, -6.15, -7.05], 1): b(f'tail{i}', p, (0, float(spine_y(z)), z)); p = f'tail{i}'
    b('thigh_l', 'hips', HIP); b('shin_l', 'thigh_l', KNEE); b('foot_l', 'shin_l', ANKLE)
    for n, q in TOES.items(): b(n + '_l', 'foot_l', q[0]); b(n + 'b_l', n + '_l', mix(np.array(q[0]), np.array(q[1]), .75)); K.chain(n, [n + '_l', n + 'b_l'], q[0], q[2], .022)
    b('uparm_l', chest, SH); b('forearm_l', 'uparm_l', EL); b('hand_l', 'forearm_l', WR)
    K.chain('body', [f'tail{i}' for i in range(8, 0, -1)] + ['hips', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'neck3', 'neck4'], BODY[0][:3], HEAD, .08, .5)
    K.chain('head', ['head'], HEAD, (0, 3.2, 6), .06); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, 2.7, 5.7), .025); K.chain('leg', ['thigh_l', 'shin_l', 'foot_l'], HIP, BALL, .08, .28); K.chain('arm', ['uparm_l', 'forearm_l', 'hand_l'], SH, (.60, .8, 3.15), .06, .3)
    K.soft('ribs', (.45, 2.05, 1.6), (.75, .75, 1.0), .7, ['spine1', 'spine2', 'spine3']); K.soft('throat', (0, 2.80, 3.85), (.30, .36, .50), .7, ['neck2', 'neck3', 'neck4', 'neck1'])

TRIS = (27000, 5200)
KEEP_DENSE = True
DENSE = [((0, 3.35, 5.1), (.35, .7, .95), .85), ((.16, 3.5, 4.75), (.12, .14, .14), 1), ((.52, .06, .35), (.4, .3, .55), .4), ((.6, .9, 3.0), (.25, .4, .4), .45)]
UV = [('tail', [f'tail{i}' for i in range(1, 9)], None, .9), ('trunk', ['hips', 'spine1', 'spine2', 'spine3', 'ribs'], None, .9), ('neck', ['neck1', 'neck2', 'neck3', 'neck4', 'throat'], None), ('head', ['head'], None, 1.6), ('jaw', ['jaw'], None, 1.35),
      ('leg', ['thigh_l', 'shin_l', 'foot_l'], (-1, 0, 0), 1., [HIP, KNEE, ANKLE, BALL]), ('arm', ['uparm_l', 'forearm_l', 'hand_l'], (-1, 0, 0), 1., [SH, EL, WR])] + [(n, [n + '_l', n + 'b_l'], (0, -1, 0), 1., q) for n, q in TOES.items()]

def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up = T.up; body = 1 - T.region('head', 'jaw', 'foot', 'toe*', 'shin', 'hand')
    ax = spine_y(z); top = np.interp(z, [r[2] for r in BODY], [r[1] + r[4] for r in BODY]); trunk = z > -1.65
    sh = np.where(trunk, y - top, 0) * T.skin; sail = step(.04, .16, sh) * trunk * body; sv = np.clip(sh / np.maximum(sail_y(z) - top, .1), 0, 1.05)
    fin = ~trunk * step(1.0, 1.25, np.abs(y - ax) / np.interp(-z, [1.6, 4.2, 5.6, 8], [.5, .26, .17, .03])) * body * T.skin
    n = T.noise(.7, 4); n2 = T.noise(2.6, 4, seed=2); warp = .6 * T.noise(.6, 3, seed=1)
    # flank: broken dark bars that lean back, finer towards the tail; tail fin barred to the edge
    bars = np.sin(2 * math.pi * (z * .95 + .35 * (y - ax) + warp)); pat = step(-.1, .95, bars + .5 * n2) * step(-.35, .45, up + .4 * n) * body * (1 - sail) * .55
    d = skin(T, '#51523a', '#857a56', '#cabd98', pat, '#30311f', scale=.026, wrinkle=.8, feature=.45, mud='#6b6048', mud_height=.32, grain=.38, iris=('#c9a531', '#5a3a0a'), pupil=.13, slit=.0, rough=.64); c = d['color']
    rib = step(.055, .015, T.dist('nspine')); g = T.noise(3.2, 4, seed=8); veins = T.noise(5.5, 5, ridged=True, seed=3, stretch=(1, .55, 1.3)) ** 2
    # sail: rust-red web, ochre towards the root, dark spines and edge, one pale broken band
    web = mix(mix(np.tile(rgb('#8f8866'), (len(z), 1)), rgb('#947453'), step(.12, .50, sv + .16 * n)), rgb('#7b4d3b'), step(.55, .95, sv + .16 * n))
    web = web * (1 + .16 * g - .18 * np.clip(veins, 0, 1))[:, None]; band = step(.10, .02, np.abs(sv - .62 - .05 * n - .03 * np.sin(z * 3))) * step(-.35, .25, T.noise(2.1, 3, seed=6)); web = mix(web, rgb('#cfae82') * (1 + .2 * g)[:, None], band * .35)
    web = mix(web, rgb('#4a382c') * (1 + .3 * g)[:, None], np.clip(rib * .40 + step(.90, 1.0, sv + .03 * n2) * .55 + step(.45, .8, np.sin(2 * math.pi * (z * .85 + .3 * n)) + .5 * n2 - .4) * .30 * step(.75, .25, sv), 0, 1)); c[:] = mix(c, web, sail)
    fb = step(-.35, .75, np.sin(2 * math.pi * (z * .95 + .25 * np.abs(y - ax)) + 2 * n) + .7 * n2) * .60; fw = mix(mix(np.tile(rgb('#8a8361'), (len(z), 1)), rgb('#85634a'), step(.15, .65, np.abs(y - ax) + .1 * n)), rgb('#45402f'), fb) * (1 + .25 * g - .25 * np.clip(veins, 0, 1) - .22 * rib)[:, None]; c[:] = mix(c, fw, fin)
    thin = .26 * np.clip(sail * step(.02, .14, sh) + .8 * fin, 0, 1) * (1 - .75 * rib) * (1 - .35 * np.clip(veins, 0, 1));   # muscle and fat between the spines: only a hint of light comes through
    d['thin'] = thin; d['height'] = d['height'] * (1 - .62 * np.maximum(sail, fin)) - .0025 * np.clip(veins, 0, 1) * np.maximum(sail, fin); d['rough'] = d['rough'] - .10 * sail
    # head: dark eye stripe down the snout, red crest, pale speckled lips and throat
    head = T.region('head'); jaw = T.region('jaw'); w = 1 - T.mouth; R = rot(PITCH); q = (P * F32([1, 1, 1]) - F32(HEAD)) @ F32(R); q[:, 0] = np.abs(q[:, 0])
    line = step(.055, .015, np.abs(q[:, 1] - np.interp(q[:, 2], [-.2, .355, .9, 1.5], [.10, .085, -.07, -.17])) + .02 * n2) * head * step(-.2, .1, q[:, 2]) * w; c[:] = mix(c, rgb('#2b2c25'), line * .55 * T.skin)
    cr = step(.02, .07, q[:, 1] - np.interp(q[:, 2], [.3, .5, .8, .9], [.18, .12, .015, 0])) * step(.07, .04, q[:, 0]) * head * step(.30, .38, q[:, 2]) * step(.88, .78, q[:, 2]); c[:] = mix(c, mix(np.tile(rgb('#8a4a34'), (len(z), 1)), rgb('#b07c4c'), step(.10, .2, q[:, 1])) * (1 + .4 * g)[:, None], cr * .65)
    lip = step(.10, .03, T.dist('lip')) * np.clip(head + jaw, 0, 1) * w; spots = step(.55, .75, T.cells(.045, 1.)[0]) * step(.3, .6, T.cells(.045, 1.)[2]); c[:] = mix(c, rgb('#b9ab82') * (1 + .3 * T.noise(25, 3))[:, None], np.clip(lip * .7 + jaw * w * .45, 0, 1) * T.skin * (1 - line)); c[:] = c * (1 - .38 * spots * np.clip(head + jaw + .25 * T.region('neck*', 'throat') * step(.2, -.4, up), 0, 1) * w * T.skin)[:, None]
    c[:] = mix(c, c * .12, step(.010, -.004, T.dist('nostril', False)) * T.skin); d['height'] *= (1 - .25 * head) * step(-.008, .028, T.dist('almond', False)); d['rough'] = d['rough'] - .10 * lip * T.skin
    return d

def base(p):
    p.rot('jaw', JAW_SHUT); p.both('uparm', 4)

def clips(A):
    A.leg('leg', ['thigh', 'shin', 'foot'], ['toe2', 'toe3', 'toe4'], BALL, (.52, .04, .68)); tail = [f'tail{i}' for i in range(1, 9)]; neck = ['neck1', 'neck2', 'neck3', 'neck4']; spine = ['spine1', 'spine2', 'spine3']; body = dict(spine=spine, neck=neck, tail=tail, base=base)
    def idle(p, t):
        """Heron-like: scans, lowers the snout to the water, holds, lifts again. The paddle tail sculls slowly."""
        base(p); s = wave(t, .1); b = wave(t, 0, 2); dip = pulse(t, .18, .36, .52, .70); look = 16 * (pulse(t, .0, .08, .14, .24) - pulse(t, .66, .76, .86, .98)); p.move('hips', .05 * s, -.02 + .01 * b - .04 * dip, .02 * dip); p.rot('hips', .4 * b + 3 * dip, 1.2 * s, 1.4 * s); p.scale('ribs', 1 + .025 * b, 1 + .016 * b, 1 + .01 * b); p.scale('throat', 1 + .03 * wave(t, .15, 2))
        p.steady([*spine, *neck, 'head'], .8 * (1 - dip)); p.rot('neck1', 12 * dip, look * .2); p.rot('neck2', 12 * dip, look * .2); p.rot('neck3', -2 * dip, look * .2); p.rot('neck4', -5 * dip, look * .2); p.rot('head', 6 * dip, look * .4 + 5 * wave(t, 0, 3) * dip, look * .15); p.rot('jaw', .5 + .5 * b + 5 * dip)
        p.both('uparm', 4 * wave(t, .2, 2) - 6 * dip); p.both('hand', -6 * pulse(t, .4, .46, .5, .6))
        for i, n in enumerate(tail): p.rot(n, .3 * b, 3.2 * wave(t, .08 + .09 * i) * (.5 + .1 * i), .3 * s)
        A.stand(p)
    def call(p, t):
        base(p); up = pulse(t, .02, .20, .30, .44); out = pulse(t, .26, .42, .76, .98); shake = math.sin(2 * math.pi * 8 * t) * pulse(t, .38, .46, .66, .78); p.move('hips', 0, -.03 * up - .08 * out, -.06 * up + .10 * out); p.rot('hips', -3 * up - 2 * out, 0, .8 * shake)
        p.scale('ribs', 1 + .06 * up - .03 * out, 1 + .05 * up - .02 * out, 1.); p.scale('throat', 1 + .05 * up + .20 * out + .04 * shake); p.spread(spine, -3 * up - 3 * out); p.spread(neck, 14 * up - 20 * out, 3 * shake + 8 * math.sin(2 * math.pi * t) * out); p.rot('head', 6 * up - 4 * out, 1.5 * shake, 4 * shake); p.rot('jaw', 2 * up + 40 * out + 2 * shake); p.both('uparm', -16 * out, 0, 10 * out); p.both('hand', 14 * out)
        for i, n in enumerate(tail): p.rot(n, -1.5 * out, 1.2 * shake * i / 8 + 4 * out * math.sin(i * .7 + 7 * t))
        A.stand(p)
    def armed(g, amp):
        def fn(p, t): g(p, t); w = math.cos(2 * math.pi * t); [p.rot(b + k, *r) for k, q in (('_l', 1), ('_r', -1)) for b, r in (('uparm', (amp * w * q, 0, 0)), ('forearm', (-amp * .6 * (1 + w * q), 0, 0)))]
        return fn
    walk, A.meta['walkSpeed'] = gait(A, 1.7, .66, 1.35, .24, dict(leg_l=0, leg_r=.5), bob=.03, sway=.10, roll=3.2, yaw=6, pitch=.8, tail_yaw=30, tail_lag=.075, neck_nod=2.5, drop=.05, narrow=.18, **body)
    run, A.meta['runSpeed'] = gait(A, .82, .46, 1.75, .40, dict(leg_l=0, leg_r=.5), bob=-.06, sway=.06, roll=2.6, yaw=8, pitch=1.6, tail_yaw=30, tail_lag=.07, neck_nod=3, drop=.12, narrow=.22, lean=2, jaw=5, heel=(-6, 40), **body)
    return dict(idle=(7.2, 72, idle), walk=(1.7, 28, armed(walk, 9)), run=(.82, 20, armed(run, 14)), call=(3.0, 48, call))
