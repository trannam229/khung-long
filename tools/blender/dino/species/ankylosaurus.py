"""Ankylosaurus magniventris, adult, 7 m: low and very broad, osteoderm rows, two neck rings, horned armoured head, bone club on a stiff tail."""
from _quad import *

META = dict(length=7, height=1.9, gait='quad', headSize=.85)
VOXEL, VOXEL1 = .010, .017
DETAIL = .22; MASK = [1, .25, 0, 0, .2, .35, .12]
HEAD, PITCH, OPEN, SCALE, JAW = (0, 1.14, 1.92), 14, 14, 1.12, (0, -.13, .02)
FACE = ((0, 1.02, 2.32), .72)
F = [(.66, .98, .92), (.84, .57, .72), (.77, .22, .87), (.77, .08, .92)]
H = [(.58, 1.14, -.92), (.74, .61, -.71), (.71, .24, -.85), (.71, .09, -.75)]
TIPS = (.77, .03, 1.08), (.71, .03, -.55)
BODY = [(0, .86, -4.05, .06, .06, .06), (0, .87, -3.70, .090, .080, .085), (0, .88, -3.20, .110, .095, .105), (0, .92, -2.72, .155, .135, .16), (0, .98, -2.25, .26, .20, .26, 2.1), (0, 1.05, -1.75, .53, .31, .39, 2.2, .06), (0, 1.11, -1.2, .86, .40, .47, 2.3, .06), (0, 1.12, -.6, 1.07, .45, .54, 2.6, .04), (0, 1.12, .0, 1.14, .475, .58, 2.6, .04),
        (0, 1.10, .5, 1.05, .455, .56, 2.6, .04), (0, 1.08, .95, .82, .42, .50, 2.4, .04), (0, 1.08, 1.30, .58, .36, .42, 2.2), (0, 1.09, 1.62, .45, .29, .34, 2.2), (0, 1.10, 1.92, .37, .24, .28, 2.2)]
SP, NK, TL = [(1.14, -.35), (1.13, .15), (1.10, .65)], [(1.09, 1.14), (1.10, 1.55)], [(1.08, -1.42), (1.00, -1.95), (.94, -2.46), (.90, -2.98), (.88, -3.48)]
ROW = lambda z, j: float(np.interp(z, [b[2] for b in BODY], [b[j] for b in BODY]))
def osteoderms():
    """(name, angle from the spine, z, size, keel height): transverse rows over the trunk, pairs on the tail, two neck rings, small ossicles in the gaps."""
    r = np.random.default_rng(2); out = []; j = lambda q: r.uniform(-q, q)
    for i in range(9):                                                                  # the flank scutes are the widest and point out and back
        z = 1.00 - .30 * i; q = .84 + .16 * math.sin(math.pi * min(1, i / 8 + .15)); q *= 1 - .25 * step(-1.0, -1.5, z)
        for a, s, k in ((9, .115, .34), (27, .130, .38), (46, .140, .42), (67, .148, .46), (87, .165, 1.05))[:(3 if i == 0 else 4 if i == 8 else 5)]: out.append(('osteo', a + j(1), z - .03 * (a > 60) + j(.012), s * q * (1 + j(.06)), k))
        for a in (0, 18, 36.5, 57)[:(3 if i == 0 else 4 if i < 8 else 0)]: out += [('stud', a + j(1.5), z - .15 + j(.012), .050 * q, .45), ('stud', a + 5.5 + j(1), z - .19 + j(.02), .032, .5), ('stud', a - 5.5 + j(1), z - .11 + j(.02), .030, .5)][:3 if a else 2]
    for i in range(7): t = i / 6; z = -1.62 - 1.24 * t; out += [('osteo', a, z - .02 * (a > 60), q * (1 - .45 * t), k) for a, q, k in ((22, .110, .5), (72, .122, .95), (47, .100, .5))[:(3 if i < 2 else 2)]]
    for z, s in ((1.53, .125), (1.23, .155)): out += [('osteo', a, z, s * q, k) for a, q, k in ((16, .95, .55), (46, 1.05, .62), (77, 1.05, .95))]
    return out

def sculpt(S):
    S.tube('body', BODY, 'body')
    S.blob('ilium', (.44, 1.34, -.90), (.42, .14, .52), 'body', .28, pitch=-8); S.muscle('scapula', [(.70, .92, 1.10), (.90, 1.20, .85), (.72, 1.42, .30)], .14, 'body', .28, flat=.50, tendon=.45); S.blob('pectoral', (.24, .80, 1.05), (.44, .22, .36), 'body', .2, pitch=14); S.blob('gut', (0, .74, -.15), (.88, .24, .95), 'body', .25)
    S.muscle('neck_side', [(.50, 1.0, 1.15), (.34, 1.02, 1.55), (.25, 1.05, 1.95)], .19, 'body', .12, flat=.8, tendon=.6); S.muscle('cfl', [(.04, .86, -2.75), (.20, .92, -2.05), (.48, .94, -1.4), (.62, .92, -1.0)], .20, 'body', .1, flat=.7, belly=.7, tendon=.2)
    head(S); limbs(S); r = np.random.default_rng(7)
    for i in range(7): z = 1.22 + .10 * i; q, d = ROW(z, 3), ROW(z, 5); S.line('fold', [(q * math.sin(a), ROW(z, 1) - d * 1.05 * math.cos(a), z + .12 * math.cos(a)) for a in np.linspace(0, 1.5, 7)], -.009 * r.uniform(.6, 1.5), .024)
    for i in range(7): z = .50 - .17 * i; S.line('fold', [(ROW(z, 3) * .98, .98, z), (ROW(z, 3) * .90, .74, z + .03), (ROW(z, 3) * .6, .54, z + .08)], -.007 * r.uniform(.6, 1.4), .040)
    def place(a, z, sink):                                                              # point, normal and tilt on the armour deck
        t = math.radians(abs(a)); y, w, u = ROW(z, 1), ROW(z, 3), ROW(z, 4); p = V3(w * 1.02 * math.sin(t) ** .85, y + u * math.cos(t) ** .8, z); p = S.snap([p], .3)[0]; n = unit(V3(math.sin(t) / w, math.cos(t) / u, 0)); return p - n * sink, n, -math.degrees(math.atan2(n[0], n[1]))
    O = [(o, *place(*o[1:3], o[3] * .10)[:2], unit(place(o[1], o[2] + o[3], 0)[0] - place(o[1], o[2] - o[3], 0)[0])) for o in osteoderms()]
    for z in (1.50, 1.20): S.tube('ring', [(*place(a, z, .015)[0], .090, .032) for a in np.linspace(0, 86, 8)], 'body', .04, up=(1, 1, 0))      # cervical half rings: the scutes sit on a band
    for (name, a, z, s, k), p, n, t in O:                                               # oval scute: roof-shaped section, the keel rises to the back
        S.tube(name, [(*(p + t * s * 1.08 * q), s * (.88 if k < 1 else .56) * (1.02 - q * q) ** .5, s * k * h, s * .3, 1.22) for q, h in ((-1, .30), (-.86, .72), (-.6, .97), (-.25, 1.), (.15, .80), (.55, .52), (.85, .28), (1, .10))], 'body', s * .07, up=n, cap=(s * .06, s * .06))
    # club: two big side lobes with a blunt keel, two small knobs at the end, the stiff handle runs in between
    S.blob('club', (0, .865, -3.90), (.16, .115, .30), 'body', .06); S.tube('club', [(.14, .86, -3.62, .09, .08, .08), (.195, .86, -3.73, .165, .135, .125, 1.8), (.215, .86, -3.90, .195, .160, .145, 1.8), (.190, .86, -4.07, .165, .135, .125, 1.8), (.14, .86, -4.18, .11, .09, .09)], 'body', .035, cap=(.06, .07)); S.blob('club', (.095, .86, -4.24), (.115, .100, .125), 'body', .03, yaw=20)
    for x, y, z, d in ((.02, .98, -3.62, .04), (.02, .98, -3.80, .02), (.02, .98, -3.98, .02)): S.line('club_seam', [(x, y, z), (x + d, y, z - .08), (x + .02, y - .01, z - .16)], -.010, .022)

def head(S):
    with S.at(HEAD, PITCH, scale=SCALE):
        S.tube('skull', [(0, .0, -.12, .27, .135, .15, 2.4), (0, .0, .03, .365, .155, .185, 2.7), (0, .0, .17, .365, .160, .190, 2.8), (0, -.005, .32, .305, .152, .178, 2.8), (0, -.015, .46, .248, .134, .160, 2.8), (0, -.035, .56, .210, .114, .140, 2.7), (0, -.050, .625, .180, .098, .124, 2.6)], 'head', .05, cap=(.06, .060))
        S.tube('sq_horn', [(.26, .06, .08, .125, .085), (.355, .095, -.03, .110, .076), (.440, .135, -.14, .068, .052), (.500, .165, -.225, .014, .014)], 'head', .05); S.tube('qj_horn', [(.30, -.11, .12, .070, .095), (.385, -.165, .05, .056, .076), (.455, -.225, -.03, .032, .042), (.50, -.265, -.085, .010, .010)], 'head', .05)
        S.tube('supraorb', [(.335, .09, .08, .055, .040), (.335, .096, .19, .060, .038), (.300, .092, .30, .050, .030), (.25, .08, .40, .03, .015)], 'head', .06); S.blob('cheekb', (.300, -.09, .22), (.050, .055, .12), 'head', .06, yaw=-20)
        with S.at(JAW, OPEN): S.tube('jaw', [(0, -.045, -.05, .20, .055, .075, 2.4), (0, -.055, .10, .275, .060, .090, 2.6), (0, -.055, .26, .240, .055, .085, 2.6), (0, -.050, .40, .186, .050, .075, 2.5), (0, -.045, .51, .145, .043, .062, 2.4), (0, -.043, .55, .130, .040, .057, 2.3)], 'jaw', .02, cap=(.04, .085))
        S.muscle('adductor', [(.26, -.05, .06), (.265, -.16, .09), (.19, -.26, .08)], .080, 'head', .05, flat=.6, tendon=.6)
        S.tube('mouth', [(0, -.200, .18, .145, .035, .05, 2.6), (0, -.205, .33, .140, .060, .055, 2.8), (0, -.210, .47, .108, .060, .055, 2.8), (0, -.215, .58, .078, .050, .055, 2.6), (0, -.218, .635, .050, .038, .05, 2.4)], None, .010, 'sub', cap=(.04, .04))
        with S.at(JAW, OPEN): S.tube('mouth', [(0, .008, .14, .150, .04, .045, 2.6), (0, .008, .28, .132, .042, .048, 2.8), (0, .010, .42, .098, .042, .045, 2.8), (0, .012, .52, .070, .038, .038, 2.6), (0, .014, .57, .045, .03, .032, 2.4)], None, .010, 'sub', cap=(.04, .04)); S.tube('tongue', [(0, -.030, .14, .08, .025, .03), (0, -.026, .32, .068, .022, .025), (0, -.022, .48, .030, .012, .02)], 'jaw', .014)
        eye(S, (.300, .018, .255), .041, (.90, .06, .42), brow=0, open_=(.27, .28)); S.blob('nostril', (.178, -.030, .560), (.040, .022, .034), None, .014, 'sub', yaw=35, pitch=-20); S.line('nostril_rim', [(.215, -.06, .50), (.205, .005, .51), (.175, .015, .57), (.14, -.005, .62)], .008, .014); S.line('beak_edge', [(.10, .02, .67), (.17, -.04, .635), (.20, -.10, .575), (.205, -.15, .53), (.20, -.18, .50)], -.006, .014)

def limbs(S):
    a, b, c, d = F
    S.tube('uparm', [(.64, 1.06, .92, .20, .23, .25), (*a, .20, .23, .25), (.76, .77, .80, .180, .195, .20), (*b, .150, .160, .168)], 'arm', .14, up=UP, cap=(.15, .08)); S.muscle('deltoid', [(.76, 1.10, 1.02), (.88, .84, .92), (.84, .60, .80)], .125, 'arm', .15, flat=.65, tendon=.45); S.muscle('triceps', [(.74, 1.04, .64), (.87, .80, .55), (.85, .56, .58)], .14, 'arm', .08, flat=.65, tendon=.45)
    S.blob('olecranon', (.85, .59, .58), (.065, .075, .055), 'arm', .06); S.tube('forearm', [(*b, .146, .150, .158), (.805, .40, .79, .136, .138, .146), (*c, .128, .126, .132)], 'arm', .06, up=UP); S.muscle('extensor', [(.87, .57, .79), (.835, .41, .87), (.79, .27, .93)], .07, 'arm', .05, flat=.8, tendon=.5)
    foot(S, 'arm', c, d, .165, .170, .17, [(-48, .85), (-16, 1.05), (16, 1.05), (48, .85), (76, .65)], .052, claw=.34)
    a, b, c, d = H
    S.tube('thigh', [(.54, 1.20, -.94, .24, .34, .36, 2.1), (.64, .98, -.86, .26, .33, .35, 2.1), (.71, .78, -.77, .22, .26, .28, 2.1), (*b, .168, .180, .195)], 'leg', .15, up=UP, cap=(.15, .08)); S.muscle('quad', [(.62, 1.18, -.60), (.78, .90, -.56), (.77, .62, -.58)], .16, 'leg', .09, flat=.7, tendon=.5); S.muscle('hamstring', [(.58, 1.08, -1.26), (.72, .84, -1.08), (.74, .57, -.86)], .16, 'leg', .1, flat=.68, tendon=.45)
    S.tube('shin', [(*b, .160, .165, .180), (.725, .43, -.78, .146, .146, .164), (*c, .136, .134, .142)], 'leg', .06, up=UP); S.muscle('gastroc', [(.74, .60, -.80), (.725, .43, -.89), (.71, .28, -.95)], .11, 'leg', .06, flat=.85, tendon=.4, belly=.35)
    foot(S, 'leg', c, d, .180, .20, .20, [(-34, 1.05), (0, 1.1), (34, 1.0)], .062, claw=.36)
    r = np.random.default_rng(8)
    for (x, y, z), w, n, J in ((F[1], .145, 5, F), (F[2], .118, 4, F), (H[1], .16, 5, H), (H[2], .125, 4, H)):
        for i in range(n): yy = y + (i - n / 2) * .042; zz = np.interp(yy, [J[2][1], J[1][1], J[0][1]], [J[2][2], J[1][2], J[0][2]]); S.line('fold', [(x + w * math.sin(q), yy + .015 * math.cos(q * 2 + i), zz + w * math.cos(q)) for q in np.linspace(-.1, 2.7, 7)], -.007 * r.uniform(.5, 1.5), .016)

def rig(K):
    J = V3(*HEAD) + rot(PITCH) @ V3(*JAW) * SCALE
    rig_quad(K, (1.14, -.90), SP, NK, HEAD, (J, J + rot(PITCH + OPEN) @ V3(0, 0, .8)), TL, BODY[0][:3], F, H, TIPS, None, soft=.07, head_soft=.03)
    K.bone('ribs', 'spine2', (.45, .95, -.1)); K.soft('ribs', (.45, .85, -.1), (.65, .55, .85), .7, ['spine1', 'spine2', 'spine3'])
TRIS = (30000, 5800); KEEP_DENSE = True
DENSE = [((0, 1.0, 2.30), (.62, .42, .65), .9), ((.35, 1.10, 2.20), (.09, .09, .09), 1), ((.18, .87, -3.92), (.36, .2, .45), .5), ((.55, 1.35, -.3), (.75, .35, 1.7), .5)]
UV = quad_uv(5, 3, 2, F, H, head=1.5)

def paint(T):
    z, y = T.P[:, 2], T.P[:, 1]; up = T.up; body = 1 - T.region('head', 'jaw'); n = T.noise(1.1, 4)
    # red-brown hide with dark cross bands on the back, sandy underside, bone-coloured keratin on every scute
    band = step(.05, .6, np.sin(2 * math.pi * (z * 1.0 + .35 * T.noise(.8, 3, seed=1))) + .9 * T.noise(2.0, 4, seed=2)) * step(-.3, .3, up + .3 * n) * body
    d = skin(T, '#594232', '#836044', '#c2a57f', band * .55, '#3a2b23', scale=.024, wrinkle=.9, feature=.8, mud='#6b553e', mud_height=.30, crack=.25, claw=('#3a3128', '#94836a'), iris=('#b57d30', '#4a270c'), pupil=.30, rough=.68); c = d['color']
    L = local(T, HEAD, PITCH, SCALE); h = np.clip((T.region('head') + T.region('jaw')) * T.skin, 0, 1) * (1 - T.mouth)
    o = np.maximum.reduce([step(.014, -.008, T.dist(k, False)) * w for k, w in (('osteo', 1.), ('stud', .8), ('sq_horn', .95), ('qj_horn', .95), ('supraorb', .7), ('ring', .6))]) * T.skin; f = T.noise(14, 4); pit = T.noise(34, 3, ridged=True); ridge = step(.05, .5, T.c2)
    k = mix(mix(np.tile(rgb('#5e5342'), (len(z), 1)), rgb('#8d7e62'), step(-.2, .5, f + .5 * T.noise(4, 3, seed=4))), rgb('#b9a884'), ridge * .45); c[:] = mix(c, k * (1 + .20 * f - .14 * step(.3, .8, pit))[:, None] * (.62 + .45 * np.clip(T.ao, 0, 1))[:, None], o * .82); d['rough'] = mix(d['rough'], .50 + .22 * np.abs(f) + .1 * step(.3, .8, pit), o * .9); d['height'] = mix(d['height'], .0035 * f - .0030 * step(.25, .8, pit), o * .85)
    cl = step(.03, -.01, T.dist('club', False)) * T.skin * step(-3.50, -3.62, z); c[:] = mix(c, mix(rgb('#6f5b40')[None], rgb('#a88f68')[None], step(-.3, .4, f + .4 * T.noise(3, 3))[:, None]) * (1 + .22 * f - .18 * step(.2, .8, pit))[:, None], cl * .88); d['rough'] = mix(d['rough'], .55 + .2 * np.abs(f), cl); d['height'] = mix(d['height'], .006 * f - .006 * step(.2, .8, pit), cl)
    # skull roof: a mosaic of flat horny tiles
    _, e, i = T.cells(.095, .75); m = h * step(.05, .35, up) * step(.68, .62, L[:, 2]) * step(-.02, .04, T.dist('almond', False)); c[:] = mix(c, mix(rgb('#5e5140')[None], rgb('#8b7a5c')[None], i[:, None]) * (1 + .2 * f)[:, None] * (1 - .45 * step(.10, .0, e))[:, None], m * .75); d['height'] += m * .009 * step(0, .16, e)
    beak = step(.500, .525, L[:, 2] + .01 * T.noise(20, 2) - .125 * step(-.18, -.03, L[:, 1]) * T.region('head') - .05 * step(-.18, -.26, L[:, 1])) * h; g = T.noise(9, 4, stretch=(4, 1, 4)); c[:] = mix(c, rgb('#66563f') * (1 + .35 * g)[:, None], beak * .9); d['rough'] = mix(d['rough'], .42 + .2 * np.abs(g), beak); d['height'] = mix(d['height'], .002 * g, beak)
    r = np.linalg.norm((L - F32([.300, .018, .255])) / F32([.07, .05, .10]), axis=1) + .4 * T.noise(16, 3); c[:] = mix(c, c * .55, step(1.25, .5, r) * h * .7); c[:] = mix(c, c * .06, step(.007, -.007, T.dist('nostril', False)) * T.skin); d['height'] *= step(-.008, .02, T.dist('almond', False)) * .999 + .001
    lipline(T, d, .014); lids(T, d, .046); return d
def DETAIL_AT(V): L = (V - F32(HEAD)) @ F32(rot(PITCH)) / SCALE; return 1 - .90 * step(.52, .60, L[:, 2])

def base(p): p.rot('jaw', -OPEN - 1.5)
def clips(A):
    def call(p, t, spine, neck, tail):
        base(p); up = pulse(t, .02, .18, .24, .36); out = pulse(t, .22, .36, .74, .97); sh = math.sin(2 * math.pi * 9 * t) * pulse(t, .34, .42, .64, .78); s = math.sin(2 * math.pi * 1.6 * (t - .30)) * pulse(t, .26, .40, .72, .95)
        p.move('hips', .04 * s, -.02 - .03 * out, -.04 * up); p.rot('hips', 0, 8 * s, -2 * s); p.spread(spine, 1 * up - 1 * out, -9 * s, 2 * s); p.spread(neck, 8 * up - 12 * out, 1.5 * sh - 6 * s); p.rot('head', 5 * up - 14 * out, 1.5 * sh, 3 * sh); p.rot('jaw', 22 * out + 2 * sh); p.scale('ribs', 1 + .05 * up - .02 * out, 1 + .04 * up, 1)
        for i, b in enumerate(tail): p.rot(b, -5 * out if i < 2 else 0, 17 * math.sin(2 * math.pi * 1.6 * (t - .30) - .22 * i) * pulse(t, .26, .40, .72, .95))     # the club swings as one stiff lever
        A.stand(p)
    return quad_clips(A, F, H, TIPS, 3, 2, 5, base,
        walk=dict(T=1.30, duty=.67, L=.74, lift=.09, phases=dict(leg_l=0, arm_l=.25, leg_r=.5, arm_r=.75), bob=.010, sway=.05, roll=2.6, yaw=4, nod=2.4, drop=.035, narrow=.08, tail_yaw=26, scap=.09, jaw=.3),
        run=dict(T=.56, duty=.48, L=.90, lift=.13, phases=dict(leg_l=0, arm_l=.44, leg_r=.5, arm_r=.94), bob=-.018, sway=.035, roll=2.6, yaw=4.5, nod=2.5, drop=.06, narrow=.10, tail_yaw=22, tail_up=10, scap=.11, jaw=2.5),
        idle=dict(sway=.035, look=20, graze=12, tail=40), call=call)
