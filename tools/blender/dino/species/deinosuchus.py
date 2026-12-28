"""Deinosuchus riograndensis, Late Cretaceous, 10 m: a giant relative of the alligators in a crocodilian high walk. Low wide trunk on short legs with the knees and elbows out,
thick lumpy back armour, a deep tail with a double, then single row of upright scutes, a long broad snout with a bulge at the tip."""
from _quad import *
from lib import _exp

META = dict(length=10, height=1.6, gait='quad', headSize=1.35, wet=.35)
VOXEL, VOXEL1, DETAIL = .010, .018, .22
MASK = [1, .25, 0, 0, .2, .35, .12]
HEAD, PITCH, OPEN, JAW = (0, 1.03, 2.38), 5, 22, (0, -.175, .0)
FACE = ((0, .88, 3.05), .86)
F = [(.46, .92, 1.22), (.88, .62, .98), (.80, .21, 1.18), (.84, .060, 1.34)]
H = [(.40, .98, -1.10), (.86, .72, -.74), (.76, .24, -1.06), (.81, .065, -.80)]
TIPS = (.88, .03, 1.56), (.87, .03, -.50)
BODY = [(0, .25, -6.15, .012, .03, .03), (0, .29, -5.65, .032, .10, .105), (0, .36, -4.95, .058, .165, .175), (0, .48, -4.15, .098, .225, .245), (0, .62, -3.35, .155, .28, .315), (0, .75, -2.65, .240, .32, .365), (0, .86, -2.05, .345, .35, .395, 2.1), (0, .94, -1.55, .45, .38, .425, 2.2), (0, .99, -1.0, .54, .42, .44, 2.3),
        (0, 1.0, -.4, .66, .44, .48, 2.4), (0, 1.0, .2, .72, .45, .50, 2.4), (0, .99, .8, .67, .44, .47, 2.4), (0, .98, 1.3, .56, .41, .43, 2.4), (0, .97, 1.72, .455, .36, .38, 2.3), (0, .97, 2.10, .395, .30, .335, 2.2), (0, .98, 2.45, .35, .25, .29, 2.2)]
SP, NK, TL = [(1.0, -.45), (1.0, .15), (1.0, .78)], [(1.0, 1.42), (1.0, 1.92)], [(.94, -1.55), (.84, -2.15), (.73, -2.78), (.61, -3.42), (.50, -4.05), (.41, -4.70), (.32, -5.35)]
ROW = lambda z, j: float(np.interp(z, [b[2] for b in BODY], [b[j] for b in BODY]))
RING = .155                                           # length of one tail ring: one pair of scutes, one row of big scales
# skull in its own frame, mouth shut: half width, roof and the wavy tooth line along z; the lower jaw is built on the same line
Z = [-.15, .0, .15, .35, .55, .75, .92, 1.06, 1.18, 1.29, 1.36, 1.41, 1.44, 1.457]
W = [.30, .375, .395, .362, .315, .292, .275, .238, .244, .240, .206, .152, .092, .035]
TOP = [.12, .150, .160, .135, .085, .045, .018, .002, .020, .030, .010, -.026, -.062, -.092]
LIP = [-.165, -.165, -.160, -.128, -.150, -.198, -.175, -.140, -.160, -.172, -.158, -.146, -.137, -.130]
ZJ = [-.17, .0, .18, .38, .58, .78, .95, 1.08, 1.20, 1.30, 1.365]
WJ = [.27, .350, .365, .328, .284, .260, .230, .214, .212, .180, .095]
BOT = [-.30, -.385, -.415, -.385, -.345, -.325, -.300, -.285, -.280, -.255, -.215]

def jaws(S, Z, W, TOP, LIP, ZJ, WJ, BOT, JAW, OPEN, rim, z0, n=2.6, taper=.12, wall=1.9, k=.05):
    """Skull and lower jaw from one shared lip line, so the closed mouth fits at every wave; rounded gum rims, then the carved mouth. z0 = corner of the mouth, wall = thickness of the cheeks in rims."""
    I = lambda A, z, Zs=Z: float(np.interp(z, Zs, A)); lip = lambda z: I(LIP, z); f = lambda c: V3(0, *c) - V3(*JAW)
    S.tube('skull', [(0, l + .36 * (t - l), z, w, .64 * (t - l), .36 * (t - l), n, taper) for z, w, t, l in zip(Z, W, TOP, LIP)], 'head', k, cap=(.10, .012))
    with S.at(JAW, OPEN): S.tube('jaw', [(*f((lip(z) - .34 * (lip(z) - b), z)), w, .34 * (lip(z) - b), .66 * (lip(z) - b), n, -taper) for z, w, b in zip(ZJ, WJ, BOT)], 'jaw', k * .5, cap=(.08, .03))
    yield
    zs = np.linspace(z0 + .02, Z[-1] - rim * 1.9, 14); zj = np.linspace(z0 + .02, ZJ[-1] - .02, 14)
    S.tube('gum', [(I(W, z) - rim * 1.05, lip(z) + rim * .55, z, rim, rim + .20 * (I(TOP, z) - lip(z)), rim) for z in zs] + [(0, lip(Z[-1]) + rim * .55, Z[-1] - rim * 2, rim, rim, rim)], 'head', rim)
    with S.at(JAW, OPEN): S.tube('gum', [(*(f((lip(z) - rim * .75, z)) + (I(WJ, z, ZJ) - rim * 1.05, 0, 0)), rim, rim, rim + .20 * (lip(z) - I(BOT, z, ZJ))) for z in zj] + [(*f((lip(ZJ[-1]) - rim * .75, ZJ[-1] - rim * 1.6)), rim, rim, rim)], 'jaw', rim)
    zs = np.linspace(z0, Z[-1] - rim * 3.4, 9); zj = np.linspace(z0, ZJ[-1] - rim * 2.4, 9); s = lambda z: .55 + .45 * step(z0, z0 + .2, z)
    S.tube('mouth', [(0, lip(z), z, (I(W, z) - rim * wall) * s(z), .42 * (I(TOP, z) - lip(z)) * s(z), .09, 2.8) for z in zs], None, rim * .4, 'sub', cap=(.04, .03))
    with S.at(JAW, OPEN): S.tube('mouth', [(*f((lip(z), z)), (I(WJ, z, ZJ) - rim * wall) * s(z), .09, .46 * (lip(z) - I(BOT, z, ZJ)) * s(z), 2.8) for z in zj], None, rim * .4, 'sub', cap=(.04, .03))

def paw(S, n, c, d, w, h, toes, r, claw=1., web=0.):
    """Splayed foot with free toes. c wrist / ankle, d ball, w half width over the knuckles, h half height of the wrist, toes = [(degrees outwards, length, has a claw)] from the inner one out, r toe radius."""
    c, d = V3(*c), V3(*d); f = unit((d - c) * (1, 0, 1)); s = V3(f[2], 0, -f[0]); q = []
    S.tube(n + '_palm', [(*c, w * .60, h, h), (*(mix(c, d, .55) + (0, r * .30, 0)), w * .80, h * .66, h * .60), (d[0], r * 1.15, d[2], w * .98, r * 1.05, r * 1.0, 2.3), (*(d + f * r * 1.6)[[0]], r * .95, (d + f * r * 1.6)[2], w * .80, r * .75, r * .75, 2.3)], n, w * .35, cap=(.04, .03))
    for i, (a, l, k) in enumerate(toes):
        u = i / (len(toes) - 1) * 2 - 1; t = math.radians(a); e = f * math.cos(t) + s * math.sin(t); p = d + s * w * .80 * u - f * w * .30 * u * u; p[1] = 0; at = lambda x, y: p + e * l * x + (0, y * r, 0); q.append((p, e, l))
        S.tube('toe', [(*at(-.20, 1.15), r * 1.0), (*at(.12, 1.30), r * 1.06), (*at(.34, 1.42), r * 1.10), (*at(.52, 1.18), r * .94), (*at(.70, 1.12), r * 1.0), (*at(.86, .92), r * .84), (*at(1, .80), r * .72)], n, r * .45)
        for x in (.22, .46, .60, .80): g = np.cross(e, (0, 1, 0)); S.line('knuckle', [at(x, 1.3) + g * r * j + (0, r * (1.0 - .8 * abs(j)), 0) for j in (-.9, 0, .9)], -.10 * r, .16 * r)
        if k: b = r * claw; horn(S, [(*at(1, .85) - e * b * .3, b * .62, b * .62), (*at(1, .88) + e * b * .7, b * .54, b * .56), (*at(1, .66) + e * b * 1.5, b * .34, b * .38), (*at(1, .22) + e * b * 2.2, .003, .003)], CLAW, n + 't_l', 9, 7, boost=1.2)
        else: S.blob('toe', at(1.02, .72), (r * .66, r * .62, r * .80), n, r * .4, yaw=a)
    for (p, e, l), (p2, e2, l2) in zip(q, q[1:]):
        if web: m = (p + p2) / 2; g = [p - e * .02, p + e * l * web, (p + e * l * web + p2 + e2 * l2 * web) / 2 - unit(e + e2) * l * .16, p2 + e2 * l2 * web, p2 - e2 * .02]; S.plate('web', [(x[2] - m[2], x[0] - m[0]) for x in g], (m[0], r * .62, m[2]), n, rim=r * .20, mid=r * .30, soft=.05, k=r * .4, roll=-90)

def sculpt(S):
    S.tube('body', BODY, 'body'); r = np.random.default_rng(4)
    S.blob('ilium', (.30, 1.22, -1.05), (.24, .16, .48), 'body', .16); S.muscle('scapula', [(.50, .88, 1.36), (.62, 1.10, 1.10), (.50, 1.28, .62)], .14, 'body', .2, flat=.55, tendon=.45); S.blob('pectoral', (.20, .70, 1.20), (.38, .20, .40), 'body', .18, pitch=8); S.blob('gut', (0, .66, -.05), (.58, .20, .95), 'body', .22)
    S.tube('epaxial', [(.0, .70, -3.2, .02), (.08, 1.02, -2.5, .10), (.16, 1.18, -1.7, .15), (.22, 1.27, -.7, .17), (.24, 1.28, .3, .17), (.21, 1.26, 1.1, .16), (.17, 1.17, 1.8, .14), (.12, 1.10, 2.35, .10)], 'body', .16)
    S.muscle('cfl', [(.0, .62, -3.4), (.18, .70, -2.7), (.34, .80, -1.9), (.52, .84, -1.15)], .25, 'body', .14, flat=.72, belly=.74, tendon=.05)         # the big tail muscle that pulls the thigh back
    S.muscle('neck_side', [(.52, .92, 1.25), (.42, .96, 1.75), (.32, 1.0, 2.35)], .22, 'body', .14, flat=.8, tendon=.6); S.muscle('throat', [(.10, .62, 1.55), (.14, .62, 2.05), (.12, .68, 2.55)], .16, 'body', .14, tendon=.6)
    head(S); limbs(S)
    for i in range(5): z = 1.42 + .125 * i; w, y, q = ROW(z, 3), ROW(z, 1), ROW(z, 5); S.line('fold', [(w * 1.06 * math.sin(a), y - q * 1.1 * math.cos(a), z + .10 * math.cos(a) + r.uniform(-.01, .01)) for a in np.linspace(0, 1.55, 8)], -.010 * r.uniform(.6, 1.5), .026)
    for i in range(7): z = .55 - .20 * i; S.line('fold', [(ROW(z, 3) * 1.0, 1.06, z - .04), (ROW(z, 3) * 1.0, .86, z), (ROW(z, 3) * .82, .66, z + .03), (ROW(z, 3) * .5, .54, z + .05)], -.008 * r.uniform(.5, 1.4), .038)
    armour(S, r)

def armour(S, r):
    j = lambda q: r.uniform(-q, q); O = []                                              # (x, z, half width, half length, height)
    for i in range(17):                                                                 # one row of scutes per vertebra; the deck narrows to the hips and the neck
        z = 1.42 - .185 * i; q = .80 + .20 * math.sin(math.pi * (i + 1.5) / 19); O += [(x * q, z - .5 * x * .1 + j(.012), s * q * (1 + j(.07)), .088, h * (1 + j(.15))) for x, s, h in ((.095, .083, .042), (.275, .085, .050), (.440, .076, .052))]
        if 2 < i < 13: O.append((.575 * q + j(.02), z - .09 + j(.02), .050 * q, .060, .034))
    O += [(.105, 1.88, .098, .115, .062), (.300, 1.86, .080, .105, .056), (.115, 1.66, .090, .105, .056), (.330, 1.64, .070, .090, .048)] + [(x, 2.13 + j(.01), .046, .050, .034) for x in (.055, .160, .262)]       # nape shield, then a row of small ones behind the skull
    slope = lambda z: (ROW(z + .1, 1) + ROW(z + .1, 4) - ROW(z - .1, 1) - ROW(z - .1, 4)) / .2
    P = S.snap([(x, ROW(z, 1) + ROW(z, 4) * (1 - min(.97, x / ROW(z, 3)) ** 2.4) ** .42, z) for x, z, *_ in O], .3)
    for (x, z, w, l, h), p in zip(O, P):
        n = unit(V3(x / ROW(z, 3) ** 1.6 * .8, 1, 0)); d = unit(V3(0, slope(z), 1)); p = p - n * h * .25
        S.tube('osteo', [(*(p + d * l * q), w * (1.03 - abs(q) ** 3) ** .5, h * g, h * .5, 2.2, .75) for q, g in ((-1, .35), (-.8, .85), (-.45, 1.15), (0, 1.), (.5, .70), (.85, .38), (1, .15))], 'body', .012, up=n, cap=(h * .3, h * .2))
        for _ in range(3 if w > .06 else 1): a = r.uniform(0, 6.28); S.blob('osteo', p + n * h * .62 + (math.cos(a) * w * .45, 0, 0) + d * math.sin(a) * l * .45, (w * .34, h * .42, l * .34), 'body', .016)        # lumps
    T = []; i = 0                                                                       # tail: two rows of upright scutes that close up and end as one
    for i in range(29):
        z = -1.72 - RING * i; t = i / 28; two = i < 15; T.append((z, .015 + .24 * (1 - i / 15) ** 1.1 if two else 0, mix(.055, .155, step(0, .42, t)) * (1 - .35 * step(.62, 1, t)), two))
    P = S.snap([(x, ROW(z, 1) + ROW(z, 4) + .02, z) for z, x, h, two in T], .3)
    for (z, x, h, two), p in zip(T, P):
        a = RING * .52; S.plate('crest', [(a, -.03), (a * .55, h * .38), (-a * .30, h * .92), (-a * .72, h), (-a * 1.0, h * .72), (-a * .92, -.03)], p - (0, .010, 0), 'body', rim=.009, mid=.026, soft=.07, k=.022, pitch=-math.degrees(math.atan(slope(z))), roll=-14 * two * min(1, x / .1), yaw=j(3))

def head(S):
    with S.at(HEAD, PITCH):
        J = jaws(S, Z, W, TOP, LIP, ZJ, WJ, BOT, JAW, OPEN, .026, .14); next(J)
        S.muscle('adductor', [(.30, -.04, .02), (.335, -.18, .10), (.28, -.33, .14)], .12, 'head', .08, flat=.62, tendon=.6); S.blob('jowl', (.27, -.30, -.04), (.155, .165, .21), 'jaw', .10, yaw=-6, pitch=-10)      # the heavy closing muscle behind the jaw joint
        # flat skull table with raised rims, eye mounds in front of it, ridges down the snout, swollen nose
        S.tube('table', [(0, .125, -.10, .185, .055, .06, 3), (0, .150, .04, .205, .055, .06, 3.2), (0, .150, .18, .190, .050, .06, 3.2), (0, .140, .27, .15, .040, .05, 3)], 'head', .035); S.tube('table_rim', [(.170, .165, -.13, .030, .022), (.200, .195, .02, .034, .024), (.190, .185, .18, .034, .024), (.165, .160, .30, .03, .02)], 'head', .05)
        S.line('ear', [(.228, .150, -.06), (.240, .150, .04), (.236, .146, .14), (.226, .142, .20)], -.020, .020); S.blob('mound', (.170, .155, .360), (.095, .085, .125), 'head', .05, yaw=-8)
        S.tube('ridge', [(.170, .115, .46, .040, .030), (.150, .070, .62, .036, .024), (.130, .030, .82, .032, .016), (.110, -.005, 1.02, .02, .010)], 'head', .07); S.blob('dip', (0, .165, .42), (.055, .040, .13), None, .06, 'sub'); S.tube('mid_ridge', [(0, .050, .55, .035, .015), (0, .030, .85, .050, .020), (0, .005, 1.08, .06, .020), (0, .010, 1.20, .06, .02)], 'head', .08)
        S.blob('cheekb', (.330, -.03, .20), (.050, .055, .17), 'head', .07, yaw=-10); S.blob('nose', (0, .030, 1.275), (.125, .042, .115), 'head', .05, pitch=4); S.blob('maxilla', (.200, -.10, .74), (.060, .075, .15), 'head', .08, yaw=-4); r = np.random.default_rng(9)
        for i in range(52):                                                             # rugose bone under tight skin
            z = r.uniform(.50, 1.36); x = r.uniform(0, .92) * np.interp(z, Z, W); y = np.interp(z, Z, TOP); s = r.uniform(.55, 1.15); S.blob('lump', S.snap([(x, y - .10 * (x / np.interp(z, Z, W)) ** 3, z)], .15)[0] - V3(x * .5, .9, 0) * .012 * s, (.024 * s, .018 * s, .032 * s), 'head', .022, yaw=r.uniform(-50, 50), roll=-40 * x / .25)
        next(J, None)
        with S.at(JAW, OPEN): S.tube('tongue', [(0, -.085, .16, .15, .035, .05), (0, -.080, .45, .14, .034, .05), (0, -.070, .80, .10, .028, .04), (0, -.055, 1.02, .05, .018, .03)], 'jaw', .02)
        eye(S, (.212, .182, .372), .044, (.86, .30, .40), brow=.75, open_=(.40, .30))
        S.blob('nostril', (.046, .066, 1.285), (.016, .020, .036), None, .012, 'sub', yaw=-16, pitch=6); S.tube('nostril_rim', [(.028, .062, 1.235, .012), (.062, .062, 1.25, .013), (.074, .056, 1.29, .013), (.056, .054, 1.325, .012)], 'head', .018)
        teeth(S)

def teeth(S):
    """Blunt thick cones on the wave crests; the upper row stands outside the lower one, the fourth lower tooth sits in the notch behind the swollen tip."""
    lip = lambda z: float(np.interp(z, Z, LIP)); f = lambda a, z: float(np.interp(z, Z if a is W else ZJ, a))
    for i, (z, l) in enumerate([(1.395, .055), (1.350, .070), (1.290, .085), (1.225, .090), (1.155, .065), (1.000, .060), (.945, .075), (.885, .092), (.820, .105), (.752, .108), (.688, .092), (.628, .078), (.572, .068), (.520, .060), (.470, .054), (.422, .048), (.378, .042), (.335, .036)]):
        l *= 1 + .08 * math.sin(i * 2.4); q = .013 + .150 * l; x = f(W, z) - .024; y = lip(z); horn(S, [(x, y + .03, z, q), (x + .010, y - l * .30, z + .003, q * .92), (x + .009, y - l * .72, z - .002, q * .56), (x + .003, y - l, z - .010, .003)], TOOTH, 'head', 8, 6, up=(0, 0, 1)); S.extra[-1]['keep'] = l > .07
    with S.at(JAW, OPEN):
        for i, (z, l) in enumerate([(1.335, .070), (1.285, .060), (1.225, .062), (1.085, .115), (1.030, .080), (.965, .062), (.905, .060), (.845, .060), (.785, .062), (.725, .070), (.665, .076), (.605, .070), (.545, .062), (.490, .056), (.440, .050), (.390, .044), (.345, .038)]):
            l *= 1 + .08 * math.sin(i * 3.1); q = .012 + .145 * l; o = i == 3; x = f(WJ, z) - (.018 if o else .034); y = lip(z) - JAW[1]; horn(S, [(x, y - .03, z, q), (x + .012 * o, y + l * .30, z + .003, q * .92), (x + .010 * o, y + l * .72, z - .002, q * .56), (x + .002, y + l, z - .010, .003)], TOOTH, 'jaw', 8, 6, up=(0, 0, 1)); S.extra[-1]['keep'] = o

def limbs(S):
    a, b, c, d = map(np.array, F)
    S.tube('uparm', [(.42, 1.0, 1.24, .17, .21, .22), (*a, .19, .21, .22), (*mix(a, b, .55), .155, .175, .18), (*b, .118, .130, .135)], 'arm', .14, up=UP, cap=(.14, .08)); S.muscle('deltoid', [(.52, 1.10, 1.30), (.76, .88, 1.18), (.88, .66, 1.04)], .115, 'arm', .10, flat=.8, tendon=.4); S.muscle('triceps', [(.50, .92, .94), (.74, .80, .90), (.90, .62, .90)], .120, 'arm', .09, flat=.8, tendon=.4)
    S.blob('olecranon', (.905, .60, .90), (.050, .060, .055), 'arm', .05); S.tube('forearm', [(*b, .115, .125, .130), (*mix(b, c, .45), .100, .112, .120), (*c, .082, .080, .086)], 'arm', .06, up=UP); S.muscle('extensor', [(.92, .60, 1.05), (.90, .42, 1.13), (.84, .24, 1.22)], .066, 'arm', .05, flat=.85, tendon=.4); S.muscle('flexor', [(.86, .56, .92), (.83, .40, 1.0), (.79, .24, 1.12)], .066, 'arm', .05, flat=.85, tendon=.4)
    paw(S, 'arm', c, d, .135, .075, [(-34, .15, 1), (-14, .19, 1), (5, .21, 1), (25, .19, 0), (48, .15, 0)], .037)
    a, b, c, d = map(np.array, H)
    S.tube('thigh', [(.36, 1.04, -1.12, .22, .28, .32, 2.1), (*a, .24, .29, .33, 2.1), (*mix(a, b, .5), .20, .23, .27, 2.1), (*mix(a, b, .85), .155, .165, .18), (*b, .132, .142, .150)], 'leg', .15, up=UP, cap=(.15, .08)); S.muscle('quad', [(.42, 1.14, -.84), (.70, .98, -.70), (.88, .76, -.68)], .145, 'leg', .09, flat=.85, tendon=.4); S.muscle('hamstring', [(.46, .92, -1.42), (.70, .74, -1.18), (.86, .62, -.90)], .150, 'leg', .1, flat=.8, tendon=.35)
    S.tube('shin', [(*b, .130, .140, .150), (*mix(b, c, .45), .112, .118, .135), (*c, .088, .086, .094)], 'leg', .06, up=UP); S.muscle('gastroc', [(.86, .66, -.86), (.83, .48, -1.02), (.77, .28, -1.13)], .110, 'leg', .06, flat=.85, tendon=.3, belly=.35); S.muscle('tibialis', [(.90, .68, -.70), (.86, .48, -.82), (.79, .27, -.98)], .070, 'leg', .05, flat=.85, tendon=.4)
    S.blob('heel', (.75, .17, -1.12), (.066, .085, .075), 'leg', .06); paw(S, 'leg', c, d, .150, .085, [(-20, .22, 1), (-3, .28, 1), (14, .29, 1), (32, .24, 0)], .042, web=.62)
    for i in range(6): t = .12 + .14 * i; p = mix(b, c, t) + (.02, 0, -.17 + .05 * t); S.tube('fringe', [(*(p + (0, .035, .02)), .012, .02), (*(p + (0, 0, -.018)), .015, .03), (*(p + (0, -.035, .015)), .010, .02)], 'leg', .02, up=UP)          # keeled scales down the back of the shin
    r = np.random.default_rng(8)
    for (x, y, z), w, n, J in ((F[1], .13, 5, F), (F[2], .088, 4, F), (H[1], .145, 5, H), (H[2], .095, 4, H)):
        for i in range(n): yy = y + (i - n / 2) * .040; zz = np.interp(yy, [J[2][1], J[1][1], J[0][1]], [J[2][2], J[1][2], J[0][2]]); xx = np.interp(yy, [J[2][1], J[1][1], J[0][1]], [J[2][0], J[1][0], J[0][0]]); S.line('fold', [(xx + w * math.sin(q), yy + .015 * math.cos(q * 2 + i), zz + w * math.cos(q)) for q in np.linspace(-.1, 2.7, 7)], -.007 * r.uniform(.5, 1.5), .015)

def rig(K):
    J = V3(*HEAD) + rot(PITCH) @ V3(*JAW)
    rig_quad(K, (.99, -1.08), SP, NK, HEAD, (J, J + rot(PITCH + OPEN) @ V3(0, 0, 1.3)), TL, BODY[0][:3], F, H, TIPS, ((.45, .88, -.05), (.62, .55, .95)), throat=('neck2', (0, .72, 2.15), (.36, .26, .50)), soft=.07, head_soft=.03)
TRIS = (30000, 5900); KEEP_DENSE = True
DENSE = [((0, .85, 3.10), (.48, .45, .85), .85), ((.21, 1.18, 2.76), (.11, .11, .11), 1), ((.86, .05, 1.42), (.24, .14, .26), .55), ((.84, .05, -.66), (.24, .14, .32), .5), ((0, .85, -3.4), (.10, .5, 2.6), .5), ((.3, 1.45, .3), (.45, .16, 1.9), .4)]
UV = quad_uv(7, 3, 2, F, H, throat=True, head=1.4)

def grid(u, v, seed=0):
    """Brick pattern of rectangular scales, u = rows, v = place in the row -> (dome 0..1, random id)."""
    a = np.floor(u); v = v + .5 * (a % 2); b = np.floor(v); e = np.minimum(.5 - np.abs(u - a - .5), .5 - np.abs(v - b - .5)); return step(-.03, .22, e), np.modf(np.abs(np.sin(a * 12.99 + b * 78.23 + seed) * 43758.5))[0]
def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up = T.up; head = np.clip(T.region('head', 'jaw'), 0, 1); limb = np.clip(T.region('arm*', 'leg*'), 0, 1); body = (1 - head) * (1 - limb) * T.skin; n, n2 = T.noise(.8, 4), T.noise(3.2, 4, seed=2); q = local(T, HEAD, PITCH, 1); q[:, 0] = np.abs(q[:, 0]); g = lambda j: np.interp(z, [b[2] for b in BODY], [b[j] for b in BODY]); ax = g(1); tile = lambda h: np.tile(rgb(h), (len(z), 1))
    # countershading by height on the body, not by facing alone: olive back, grey-olive flank, cream below; soft cross bands on tail and flank
    rel = (y - ax) / np.maximum(.06, np.where(y > ax, g(4), g(5))); s = mix(mix(rel * .8 + .28 * up, up * .8 + .25 + .4 * (y - .5), limb), np.interp(q[:, 1] - np.interp(q[:, 2], Z, LIP), [-.22, -.06, .05, .20], [-1, -.35, .15, .7]) + .15 * up, head) + .14 * n + .05 * n2
    own = mix(mix(tile('#d3c69c'), tile('#83795a'), step(-.60, -.06, s)), tile('#5a553c'), step(.05, .75, s)) * (1 + .06 * n + .05 * n2)[:, None]
    band = step(-.05, .75, np.sin(2 * math.pi * (z * 1.02 + .10 * rel * step(-1, -2, z) + .22 * n)) + .30 * n2) * (body + .5 * limb * (1 - head)) * step(-.75, -.15, s) * mix(.45, 1., step(-.6, -2.2, z))
    d = skin(T, own, own, own, band * .60, '#38341f', scale=.024, wrinkle=.8, feature=.35, crack=.15, grain=.26, mud='#6a5f47', mud_height=.26, mouth_color='#e2ae92', claw=('#2c2721', '#80735d'), tooth=('#e0d3b0', '#8a693e'), iris=('#b3a03c', '#46400f'), pupil=.34, slit=.75, rough=.58, form=.26); c = d['color']; h = d['height']; w = T.skin * (1 - T.mouth)
    # rectangular scales: rings on the tail, bricks across the belly; round ones along the flank
    side = step(.35, .7, np.abs(T.N[:, 0])); tail = step(-1.35, -1.75, z) * body; wx, wy = T.noise(2.6, 2, seed=11), T.noise(2.6, 2, seed=12); ring, rid = grid((z + 1.72) / RING + .5 + .16 * wx, rel * np.interp(z, [-6, -4, -1.5], [2.2, 3.0, 4.2]) + .25 * wy); low = step(-.45, -.80, up) * (1 - head) * (1 - limb) * T.skin; bel, bid = grid(z / .105 + .30 * wx, x / .115 + .30 * wy, 3.); fd, fe, fi = T.cells(.082, .75)
    fl = step(.75, .35, np.abs(up)) * body * (1 - tail) * step(-1.0, -.55, rel); own_h = np.clip(tail * side + low + .8 * fl, 0, 1); dome = mix(mix(step(0, .22, fe) * (.5 + .5 * fd), ring, tail * side), bel, low); idn = mix(mix(fi, rid, tail * side), bid, low)
    d['height'] = h = h * (1 - .60 * own_h) + .0070 * dome * own_h; c[:] = c * (1 + own_h * (.15 * (idn - .5) - .20 * (1 - dome)))[:, None]
    # armour: worn paler keels, pits, dirt between the scutes
    o = np.maximum(step(.012, -.010, T.dist('osteo', False)), .8 * step(.010, -.006, T.dist('crest', False))) * T.skin; f = T.noise(16, 4); pit = step(.25, .75, T.noise(30, 3, ridged=True)); hi = step(.0, .5, T.c2); k = mix(mix(tile('#4d4833'), tile('#7a7152'), step(-.3, .5, f + .4 * n2)), tile('#a79c78'), hi * .45); c[:] = mix(c, k * (1 - .20 * pit)[:, None] * (.60 + .45 * np.clip(T.ao, 0, 1))[:, None], o * .62)
    d['rough'] = mix(d['rough'], .52 + .20 * np.abs(f), o * .8); d['height'] = mix(d['height'], .0035 * f - .0045 * pit, o * .8); gap = step(.055, .004, T.dist('osteo', False)) * step(0, .012, T.dist('osteo', False)) * T.skin; c[:] = c * (1 - .22 * gap)[:, None]
    # head: cracked skin tight on the bone, sense pits along the jaws, pale lips, dark patches behind the eye and on the jaw
    m = head * w; _, ce, ci = T.cells(.062, .9, .5); cr = step(.07, .0, ce); d['height'] = d['height'] * (1 - .55 * m) + m * (.0030 * step(.0, .12, ce) + .0020 * T.noise(24, 4)); c[:] = c * (1 - m * (.20 * cr - .10 * (ci - .5)))[:, None]
    pd, _, pi = T.cells(.030, .8); dot = step(.80, .95, pd) * (pi > .35) * m * step(.13, .05, np.abs(q[:, 1] - np.interp(q[:, 2], Z, LIP))) * step(.10, .3, q[:, 2]); c[:] = c * (1 - .50 * dot)[:, None]; d['height'] -= .0022 * dot
    blot = step(.10, .55, T.noise(4.2, 4, seed=7) + .12) * m * step(-.28, -.02, q[:, 1] - np.interp(q[:, 2], Z, LIP)); c[:] = mix(c, rgb('#443f2a'), blot * .42); r = np.linalg.norm((q - F32([.205, .18, .38])) / F32([.10, .075, .13]), axis=1) + .3 * T.noise(14, 3); c[:] = mix(c, c * .62, step(1.2, .6, r) * m)
    gum = step(.022, .004, T.dist('mouth', False)) * head * T.skin * (1 - T.mouth); c[:] = mix(c, rgb('#9a7a62'), gum * .55); c[:] = mix(c, c * .10, step(.008, -.006, T.dist('nostril', False)) * T.skin); d['height'] *= step(-.008, .02, T.dist('almond', False)) * .999 + .001
    d['rough'] = np.where(w > .5, d['rough'] - .06 * low, d['rough']); c[:] = np.clip(c, 0, 1); lids(T, d, .044); T.ao = mix(T.ao, np.maximum(T.ao, .72), T.mouth); return d

DROP = .26                                            # the idle: belly low between bent legs
def splay(p, l, deg):
    """Swing the knee about the line from hip to ankle; the foot stays where it is."""
    G = [p.world(b)[0] for b in l.b]; u = unit(p.world(l.b[2])[1] - p.world(l.b[0])[1]); Q = _exp(u * math.radians(deg))
    for b, g in zip(l.b, (Q @ G[0], Q @ G[1], G[2])): p.aim(b, g)
def toes_up(A, clip):
    """Long toes hang down while a foot swings: lift them just enough to clear the ground."""
    def fn(p, t):
        clip[2](p, t)
        for l in A.legs.values():
            for b in l.toes:
                G, X = p.world(b); d = (l.tip - p.K.pos[b]) * (1.3, 1, 1.3); r = np.linalg.norm(d); a, c = ((y - X[1]) / r for y in ((X + G @ d)[1], l.tip[1]))
                if a < c: p.rot(b, math.degrees(math.asin(max(a, -1)) - math.asin(max(c, -1))))
    return (*clip[:2], fn)
REST = -.449, (0, 0, 0, 2.6, 2, -2, 5.2), (-.8, 7.5, .1, -1.5, -1.1, -2.8, -2.7), (.40, -.20, 38, 48), (.28, .10, 30, -45)      # flat on the ground: hips down, pitch of spine 1-3, neck 1-2, head and jaw, pitch of the tail bones, where the hind and fore feet go (out, forward, turned out, swivel of the knee about the line from hip to ankle)
def base(p): p.rot('jaw', -OPEN)
def clips(A):
    def idle(p, t):
        """Crouched and still: slow breath, one look around, a long gape to cool off, the tail tip curls."""
        base(p); b = wave(t, 0, 3); s = wave(t, .1); gape = pulse(t, .46, .56, .76, .84); look = pulse(t, .08, .18, .30, .40)
        p.move('hips', .015 * s, -DROP + .006 * b, 0); p.rot('hips', .2 * b, 1.2 * s, .4 * s); p.spread(['spine1', 'spine2', 'spine3'], 0, -1.5 * s, -.4 * s); p.scale('ribs', 1 + .022 * b, 1 + .016 * b, 1); p.scale('throat', 1 + .03 * b + .05 * gape * (1 + math.sin(2 * math.pi * 14 * t)))
        p.steady(['neck1', 'neck2', 'head'], .8); p.spread(['neck1', 'neck2'], 2 - 7 * gape, 13 * look - 5 * gape); p.rot('head', 2 - 5 * gape, 9 * look, 2 * look); p.rot('jaw', 17 * gape)
        for i in range(7): p.rot(f'tail{i + 1}', (2.6, .9, 0, -.6, -.9, -.6, -.3)[i], (2 + 1.7 * i) * wave(t, .12 + .075 * i) + 1.6 * (i - 2))
        A.stand(p)
    def rest(p, t):
        """Flat on the belly across the way: throat and tail on the ground, legs folded out at the sides, jaws a little open."""
        base(p); b = wave(t); p.move('hips', 0, REST[0], 0); p.scale('ribs', 1 + .030 * b, 1 + .010 * b, 1); p.scale('throat', 1 + .02 * wave(t, .3))
        for n, a in zip(['spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'head', 'jaw'], REST[1]): p.rot(n, a)
        for i, a in enumerate(REST[2]): p.rot(f'tail{i + 1}', a, 1.2 * (i - 1) + (0, 0, 0, 0, 2, 5, 9)[i] * wave(t, .05 * i))
        for n, l in A.legs.items(): k = 1 if n[-1] == 'l' else -1; dx, dz, w, q = REST[3] if n[0] == 'l' else REST[4]; plant(p, l, dx=dx * k, dz=dz, yaw=w * k); splay(p, l, q * k)
    def call(p, t, spine, neck, tail):
        """Bellow: a breath in, then up on the fore legs, head and tail lifted, jaws wide."""
        base(p); up = pulse(t, .02, .16, .22, .36); out = pulse(t, .20, .38, .74, .97); sh = math.sin(2 * math.pi * 9 * t) * pulse(t, .36, .44, .64, .78)
        p.move('hips', 0, -DROP * (1 - out) - .05 * out, -.05 * up + .03 * out); p.rot('hips', 1 * up - 4 * out, 0, .4 * sh); p.spread(spine, 1 * up - 5 * out, 0, .5 * sh); p.spread(neck, 6 * up - 20 * out, 5 * out + 1.2 * sh); p.rot('head', 5 * up - 13 * out, 3 * out, 2 * sh); p.rot('jaw', 36 * out + 1.5 * sh)
        p.scale('ribs', 1 + .05 * up - .02 * out, 1 + .04 * up, 1); p.scale('throat', 1 + .06 * up + .16 * out + .03 * sh)
        for i, b in enumerate(tail): p.rot(b, mix((2.6, .9, 0, -.6, -.9, -.6, -.3)[i], (3.5, 1.5, 1, 1, 1, 1, 1)[i], out), 7 * out * math.sin(2 * math.pi * 1.3 * (t - .3) - .5 * i))
        A.stand(p)
    walk = dict(leg_l=0, arm_l=.42, leg_r=.5, arm_r=.92); trot = dict(leg_l=0, arm_l=.47, leg_r=.5, arm_r=.97)
    c = quad_clips(A, F, H, TIPS, 3, 2, 7, base, call=call, call_t=2.8,
        walk=dict(T=1.16, duty=.68, L=.95, lift=.12, phases=walk, bob=.010, sway=.05, roll=3, yaw=8, nod=1.5, drop=.02, narrow=.06, tail_yaw=45, tail_lag=.07, scap=.10),
        run=dict(T=.54, duty=.44, L=1.06, lift=.18, phases=trot, bob=-.025, sway=.03, roll=3, yaw=9, nod=2, drop=.03, narrow=.10, tail_yaw=40, tail_lag=.07, tail_up=2, scap=.12, jaw=3))
    c.update(walk=toes_up(A, c['walk']), run=toes_up(A, c['run'])); c['idle'] = (9., 90, idle); c['rest'] = (5., 50, rest); return c
