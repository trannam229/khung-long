"""Tyrannosaurus rex, adult, 12.4 m. Reference sizes (FMNH PR 2081): skull 1.40, femur 1.32, tibia 1.14, metatarsal III 0.67, top of the hips ~3.6 m."""
from lib import *

META = dict(length=12.4, height=4.6, gait='biped')
VOXEL, VOXEL1 = .012, .018
JAW_SHUT = -19.5                                       # jaw rotation that brings the lips together
FACE = ((0, 3.98, 3.95), .92)
HEAD, PITCH, OPEN = (0, 4.27, 3.36), 12, 24          # occipital joint, nose-down angle, jaw opening of the rest pose
SCALE, JAW = 1.05, (0, -.27, .03)
HIP, KNEE, ANKLE, BALL = (.42, 2.98, -.15), (.60, 1.93, .60), (.52, .92, -.10), (.53, .20, .20)
TOES = dict(toe2=[(.46, .18, .24), (.37, .13, .52), (.33, .11, .68)], toe3=[(.53, .19, .27), (.545, .14, .62), (.55, .115, .84)], toe4=[(.60, .18, .23), (.73, .13, .48), (.80, .11, .62)])
SH, EL, WR = (.52, 2.50, 2.22), (.64, 2.17, 2.00), (.58, 2.00, 2.24)
BODY = [  # x y z  w up down n taper
    (0, 3.47, -7.25, .012, .012, .012), (0, 3.41, -6.5, .062, .066, .072), (0, 3.29, -5.4, .125, .135, .15, 2, .1), (0, 3.16, -4.3, .20, .21, .25, 2, .12), (0, 3.07, -3.2, .30, .30, .40, 2.1, .15),
    (0, 3.02, -2.2, .42, .40, .58, 2.2, .15), (0, 3.00, -1.3, .52, .52, .74, 2.2, .12), (0, 3.02, -.55, .53, .62, .84, 2.2, .1), (0, 3.02, .15, .56, .65, .94, 2.2, .12), (0, 2.98, .8, .76, .69, 1.05, 2.15, .12),
    (0, 2.97, 1.45, .88, .71, 1.12, 2.1, .12), (0, 3.06, 1.95, .79, .68, 1.00, 2.1, .1), (0, 3.30, 2.40, .55, .55, .78, 2.1, .06), (0, 3.66, 2.74, .39, .43, .54, 2.1), (0, 3.98, 2.99, .32, .36, .43, 2.1), (0, 4.20, 3.28, .29, .30, .36, 2.1)]

def sculpt(S):
    S.tube('body', BODY, 'body')
    # trunk: ilium blade, epaxials along the spine, scapula, coracoid / pectoral mass, gastralia belly, pubic boot, ischium
    S.blob('ilium', (.26, 3.33, -.05), (.19, .28, .80), 'body', .22, yaw=2)
    S.tube('epaxial', [(.02, 3.11, -4.8, .03), (.09, 3.23, -3.2, .09), (.15, 3.43, -1.6, .13), (.19, 3.56, .2, .15), (.21, 3.57, 1.3, .16), (.20, 3.70, 1.95, .16), (.17, 3.98, 2.42, .12), (.13, 4.26, 2.78, .10), (.11, 4.36, 3.1, .09)], 'body', .10)
    S.muscle('scapula', [(.55, 2.62, 2.28), (.67, 3.0, 1.95), (.64, 3.30, 1.35)], .13, 'body', .14, flat=.6, tendon=.5)
    S.blob('pectoral', (.16, 2.44, 2.10), (.42, .30, .42), 'body', .28, pitch=24)
    S.blob('pubis', (.10, 2.06, .42), (.12, .15, .34), 'body', .26, pitch=-8)
    S.blob('gut', (0, 2.30, 1.20), (.58, .42, .85), 'body', .3)
    S.muscle('ischium', [(.12, 2.72, -.25), (.10, 2.36, -.90)], .17, 'body', .2, flat=.7)
    S.muscle('cfl', [(.03, 3.02, -4.6), (.20, 2.86, -2.4), (.38, 2.76, -1.1), (.46, 2.56, -.30)], .31, 'body', .22, flat=.70, belly=.74, tendon=.10)
    # neck: S curve muscles and dewlap
    S.muscle('neck_side', [(.44, 2.95, 2.12), (.40, 3.50, 2.52), (.32, 4.02, 2.98), (.27, 4.22, 3.34)], .20, 'body', .12, flat=.7, belly=.5, tendon=.6)
    S.muscle('nuchal', [(.13, 3.78, 2.45), (.13, 4.10, 2.85), (.13, 4.29, 3.18), (.11, 4.33, 3.46)], .14, 'body', .16, flat=.9, tendon=.55)   # from the skull roof to the shoulders: no step behind the head
    S.tube('nuchal_ridge', [(0, 3.74, 1.9, .10), (0, 3.98, 2.4, .12), (0, 4.20, 2.8, .12), (0, 4.36, 3.15, .11), (0, 4.38, 3.45, .08)], 'body', .16)      # fills the groove the rider would look into
    S.muscle('throat', [(.05, 2.66, 2.42), (.07, 3.08, 2.86), (.06, 3.62, 3.28), (.05, 3.84, 3.52)], .15, 'body', .14, tendon=.6)
    head(S); leg(S); arm(S)
    # skin folds and bone landmarks
    for i, (y, z, r, w) in enumerate([(3.12, 2.40, .56, .05), (3.36, 2.60, .49, .036), (3.58, 2.76, .44, .042), (3.74, 2.86, .41, .03), (3.93, 3.02, .38, .038)]):
        S.line('fold', [(r * math.sin(a) * .96, y - r * math.cos(a) * .72, z + r * math.cos(a) * .95) for a in np.linspace(-.3, 1.5, 7)], -.24 * w, w)
    for i, (z, w) in enumerate([(.72, .05), (.93, .07), (1.12, .05), (1.33, .075), (1.55, .06), (1.72, .07)]): S.line('rib', [(.56, 3.42, z + .10), (.76, 3.02, z - .02), (.72, 2.62, z + .02), (.46, 2.26, z + .16)], .11 * w, w)
    r = np.random.default_rng(4)
    for z in np.arange(-5.8, 2.3, .23):
        y = np.interp(z, [b[2] for b in BODY], [b[1] + b[4] for b in BODY]); S.blob('spine', (0, y - .025 + r.uniform(-.012, .012), z + r.uniform(-.04, .04)), (.045, .045, .085), 'body', .09)

def head(S):
    with S.at(HEAD, PITCH, scale=SCALE):
        S.tube('skull', [(0, .0, -.10, .23, .20, .28, 2.4), (0, .0, .08, .375, .28, .37, 2.5, .05), (0, .0, .25, .395, .30, .375, 2.6, .10), (0, .0, .42, .335, .30, .365, 2.7, .16), (0, .0, .58, .258, .285, .355, 2.8, .20), (0, -.01, .80, .222, .27, .345, 2.8, .18),
                         (0, -.02, 1.00, .202, .262, .330, 2.8, .16), (0, -.03, 1.16, .176, .246, .312, 2.8, .12), (0, -.035, 1.26, .156, .232, .296, 2.7, .10)], 'head', .10, cap=(.1, .125))
        S.blob('crown', (0, .17, .02), (.20, .065, .22), 'head', .12, pitch=10)
        S.muscle('temporal', [(.22, .16, -.10), (.33, .08, .08), (.34, -.12, .22)], .13, 'head', .10, flat=.7)
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.07, -.12, .22, .10, .12, 2.4), (0, -.10, .08, .300, .11, .245, 2.5, -.08), (0, -.11, .32, .286, .10, .255, 2.6, -.05), (0, -.09, .60, .228, .09, .220, 2.6), (0, -.065, .90, .192, .085, .190, 2.7), (0, -.05, 1.08, .164, .08, .180, 2.6), (0, -.045, 1.20, .146, .078, .165, 2.5)], 'jaw', .03, cap=(.06, .135))
        S.muscle('adductor', [(.33, .02, .08), (.345, -.25, .15), (.28, -.54, .18)], .13, 'head', .10, flat=.62, tendon=.6)
        S.muscle('pterygoid', [(.19, -.58, .24), (.24, -.44, .02), (.20, -.22, -.14)], .14, 'jaw', .10, tendon=.6)
        # brow, cheek and snout masses
        S.tube('postorbital', [(.300, .16, .22, .07, .05), (.318, .215, .33, .070, .062), (.300, .215, .43, .055, .050), (.27, .19, .50, .04, .03)], 'head', .07)       # rough brow shelf: overhangs the eye, falls off to the snout
        S.tube('lacrimal', [(.285, .20, .44, .05, .045), (.245, .238, .56, .045, .050), (.205, .235, .70, .04, .036), (.17, .215, .90, .03, .02)], 'head', .07)
        S.blob('jugal', (.325, -.13, .36), (.06, .06, .20), 'head', .14, pitch=-12, yaw=-14)
        S.blob('fossa', (.33, .02, .72), (.10, .09, .15), None, .10, 'sub', yaw=-8, pitch=8); S.blob('fossa2', (.475, .02, .20), (.09, .12, .09), None, .12, 'sub')
        r = np.random.default_rng(7)
        for i in range(16): z = .50 + .044 * i + r.uniform(-.02, .02); S.blob('nasal', (r.uniform(-.01, .08), np.interp(z, [.5, .8, 1.02, 1.2], [.29, .265, .235, .19]) - .006, z), r.uniform(.6, 1.15) * V3(.044, .020, .046), 'head', .06, pitch=12, yaw=r.uniform(-40, 40))
        S.line('maxilla', [(.265, .02, .50), (.250, .10, .72), (.215, .09, .95), (.185, .02, 1.14)], .012, .04)
        # mouth cavity: palate half in the skull frame, floor half in the jaw frame
        S.tube('mouth', [(0, -.36, .22, .24, .07, .12, 2.6), (0, -.38, .45, .262, .18, .13, 3), (0, -.385, .75, .192, .20, .12, 3), (0, -.375, 1.02, .168, .185, .11, 3), (0, -.355, 1.18, .127, .165, .10, 2.8), (0, -.345, 1.24, .108, .15, .09, 2.6)], None, .014, 'sub', cap=(.08, .095))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, .02, .16, .20, .10, .08, 2.6), (0, .02, .40, .236, .10, .15, 3), (0, .02, .66, .186, .10, .145, 3), (0, .025, .92, .157, .10, .135, 2.8), (0, .03, 1.08, .121, .09, .12, 2.6), (0, .03, 1.15, .104, .08, .11, 2.4)], None, .014, 'sub', cap=(.06, .12))
            S.tube('gum', [(.190, -.065, .22, .030), (.186, -.075, .40, .034), (.142, -.070, .66, .034), (.116, -.062, .92, .032), (.084, -.055, 1.12, .032), (.03, -.052, 1.20, .030)], 'jaw', .02)
            S.tube('tongue', [(0, -.075, .18, .11, .05, .05), (0, -.065, .45, .115, .045, .05), (0, -.06, .75, .09, .035, .04), (0, -.055, .98, .05, .02, .03)], 'jaw', .02)
        S.tube('gum', [(.225, -.235, .34, .030), (.212, -.240, .50, .035), (.165, -.245, .72, .036), (.142, -.238, .95, .036), (.116, -.222, 1.12, .035), (.076, -.208, 1.235, .034), (.03, -.205, 1.28, .032)], 'head', .03)
        eye(S)
        S.blob('nostril', (.136, .062, 1.225), (.046, .025, .044), None, .025, 'sub', pitch=30, yaw=-25); S.line('nostril_rim', [(.18, .02, 1.17), (.175, .09, 1.18), (.15, .115, 1.225), (.13, .085, 1.28)], .010, .018)
        # lips: soft roll above the tooth row, lower lip roll
        S.line('lip', [(.30, -.345, .30), (.262, -.355, .48), (.220, -.355, .70), (.202, -.350, .92), (.182, -.330, 1.10), (.148, -.305, 1.26), (.09, -.27, 1.35), (.03, -.25, 1.40), (0, -.25, 1.405)], .012, .024, False)
        S.line('lip_groove', [(.33, -.26, .30), (.30, -.28, .48), (.245, -.29, .70), (.225, -.285, .92), (.200, -.26, 1.10), (.16, -.23, 1.27), (.09, -.21, 1.37), (.03, -.19, 1.41), (0, -.19, 1.415)], -.006, .018, False)
        with S.at(JAW, OPEN):
            S.line('lip', [(.262, .0, .24), (.248, .0, .40), (.198, .0, .64), (.168, .005, .90), (.135, .01, 1.10), (.08, .01, 1.26), (.03, .01, 1.305), (0, .01, 1.315)], .011, .022, False)
            S.line('jaw_groove', [(.292, -.085, .15), (.262, -.085, .42), (.205, -.07, .68), (.172, -.06, .94), (.13, -.05, 1.12)], -.007, .02)
            S.line('chin_ridge', [(.21, -.30, .12), (.18, -.29, .40), (.135, -.25, .68), (.10, -.205, .95)], .014, .04)
        S.line('scar', [(.24, .02, .66), (.25, -.14, .74), (.235, -.22, .84)], -.003, .008)
        teeth(S)

def eye(S):
    """Lids are a shell around the ball, opened by an almond cut; the brow overhangs."""
    E, e = V3(.288, .100, .425), .056; L = unit(V3(.84, .06, .54)); yaw = math.degrees(math.atan2(L[0], L[2])); f = lambda d, r: E + unit(np.array(d)) * r
    S.blob('orbit', E + L * .055, (.085, .080, .05), None, .05, 'sub', yaw=yaw)
    S.blob('lids', E, e * 1.13, 'head', .035); x = unit(np.cross((0, 1, 0), L)); y = np.cross(L, x); g = lambda a, u, v: E + unit(L + x * a * u + y * v) * e
    for q, n, amp in ((.95, .012, -.006), (1.25, .014, -.006)):
        S.line('lid_fold', [g(a, q, -.55 * q * math.sqrt(max(0, 1 - a * a)) - .05) for a in np.linspace(-1, 1, 7)], amp, n)
    S.blob('brow', E + (-.012, .064, .012), (.052, .024, .095), 'head', .035, yaw=yaw - 90, pitch=0, roll=6)
    S.blob('almond', E + L * e * 1.15, (e * .84, e * .46, e * .75), None, .006, 'sub', yaw=yaw, roll=-8); S.blob('almond', E, e * 1.015, None, .003, 'sub'); S.ball(E, e, L, 'head', bulge=.06)

def teeth(S):
    """Upper: 4 premaxillary + 11 maxillary; lower: 13. Largest fourth in the maxilla, all partly sheathed by gum and lips."""
    up = [(.036, -.222, 1.278, .075), (.066, -.224, 1.258, .08), (.088, -.228, 1.230, .085), (.101, -.234, 1.200, .095)] + [(np.interp(z, [.38, .5, .72, .95, 1.16], [.225, .212, .165, .144, .114]), np.interp(z, [.38, .7, 1.0, 1.17], [-.255, -.262, -.255, -.240]), z, l) for z, l in zip(np.linspace(1.14, .42, 11), [.125, .15, .165, .16, .15, .135, .12, .10, .085, .07, .055])]
    for i, (x, y, z, l) in enumerate(up):
        l *= 1.02 + .16 * math.sin(i * 2.4); r = .012 + .095 * l; x -= .010; S.horn([(x, y + .01, z + .004, r * .85, r), (x * 1.01, y - l * .45, z - .002, r * .72, r * .85), (x * 1.0, y - l * .82, z - .02 - l * .05, r * .42, r * .5), (x * .99, y - l, z - .03 - l * .10, .002, .002)], TOOTH, 'head', up=(0, 0, 1), seg=6, rings=4)
    with S.at(JAW, OPEN):
        lo = [(.028, -.045, 1.200, .07), (.060, -.045, 1.165, .085)] + [(np.interp(z, [.30, .40, .66, .92, 1.12], [.188, .186, .142, .116, .086]), -.055, z, l) for z, l in zip(np.linspace(1.105, .34, 11), [.10, .11, .11, .105, .10, .095, .085, .075, .065, .055, .045])]
        for i, (x, y, z, l) in enumerate(lo):
            l *= 1 + .15 * math.sin(i * 3.1); r = .010 + .085 * l; S.horn([(x, y - .01, z, r * .85, r), (x * .99, y + l * .5, z, r * .7, r * .8), (x * .97, y + l * .85, z - .012, r * .4, r * .45), (x * .95, y + l, z - .025, .002, .002)], TOOTH, 'jaw', up=(0, 0, 1), seg=6, rings=4)

def leg(S):
    f = (0, 0, 1); h, k, a, b = map(np.array, (HIP, KNEE, ANKLE, BALL))
    S.tube('thigh', [(.42, 3.12, -.12, .26, .54, .58, 2.1), (.48, 2.75, .02, .29, .51, .60, 2.1), (.55, 2.36, .24, .25, .38, .47, 2.1), (.59, 2.05, .47, .19, .25, .30), (*KNEE, .155, .18, .20)], 'leg', .18, up=f, cap=(.25, .1))
    S.muscle('quad', [(.44, 3.10, .42), (.55, 2.62, .62), (.61, 2.08, .71)], .25, 'leg', .10, flat=.72, tendon=.45, belly=.4)
    S.muscle('iliotib', [(.48, 3.15, -.15), (.66, 2.70, .10), (.67, 2.10, .52)], .24, 'leg', .10, flat=.55, tendon=.4, belly=.45)
    S.muscle('hamstring', [(.42, 2.92, -.66), (.56, 2.45, -.32), (.59, 1.86, .24)], .26, 'leg', .11, flat=.65, tendon=.35, belly=.42)
    S.blob('patella', (.605, 1.97, .73), (.085, .11, .06), 'leg', .09)
    S.tube('shin', [(*KNEE, .15, .17, .20), (.59, 1.62, .39, .185, .175, .25), (.55, 1.25, .13, .145, .15, .18), (*ANKLE, .130, .135, .145)], 'leg', .08, up=f)
    S.muscle('gastroc', [(.59, 1.92, .42), (.58, 1.56, .10), (.54, 1.18, -.11), (.52, .93, -.23)], .30, 'leg', .08, flat=.80, tendon=.24, belly=.33)
    S.muscle('tibialis', [(.62, 1.84, .66), (.61, 1.52, .47), (.56, 1.12, .15)], .15, 'leg', .07, flat=.85, tendon=.35, belly=.35)
    S.muscle('peroneal', [(.70, 1.80, .48), (.69, 1.45, .24), (.62, 1.02, -.03)], .105, 'leg', .06, flat=.7, tendon=.3)
    S.tube('achilles', [(.53, 1.25, -.14, .045), (.52, 1.0, -.25, .042), (.52, .84, -.24, .055), (.52, .55, -.10, .045)], 'leg', .07)
    S.blob('malleolus', (.61, .93, -.08), (.05, .08, .08), 'leg', .06); S.blob('malleolus_in', (.42, .93, -.08), (.045, .08, .08), 'leg', .06)
    S.tube('metatarsus', [(*ANKLE, .134, .138, .150), (.52, .68, .02, .134, .122, .125), (.525, .42, .115, .150, .118, .128), (*BALL, .178, .125, .15)], 'leg', .07, up=f)
    for x in (.47, .53, .59): S.tube('ext_tendon', [(.525 + (x - .53) * .5, .82, .055, .016), (x, .48, .20, .018), (x + (x - .53) * .5, .27, .325, .018)], 'leg', .045)
    S.blob('heel', (.53, .11, .15), (.17, .11, .19), 'leg', .08)
    for n, p in TOES.items():
        p = np.array(p); w = .090 if n == 'toe3' else .080; q = [(*p[0], w * 1.1, .085, .10), (*mix(p[0], p[1], .5), w * .95, .075, .09), (*p[1], w * .95, .065, .085), (*mix(p[1], p[2], .6), w * .82, .055, .07), (*p[2], w * .70, .055, .06)]
        S.tube(n, q, n, .035); d = unit(p[2] - p[0])
        for t in (.30, .62, .95): c = mix(p[0], p[2], t); S.blob('pad', (c[0], .055, c[2]), (w * .92, .056, .085), n, .03, yaw=math.degrees(math.atan2(d[0], d[2])))
        for t in (.42, .74): c = mix(p[0], p[2], t); g = np.cross(d, (0, 1, 0)); S.line('knuckle', [c + g * w * s + (0, .075 - .03 * abs(s), 0) for s in (-.9, 0, .9)], -.010, .014)
        c = p[2]; S.horn([(*(c - d * .03 + (0, .004, 0)), .042, .040, .034), (*(c + d * .07 + (0, .006, 0)), .036, .034, .026), (*(c + d * .14 + (0, -.025, 0)), .022, .022, .014), (*(c + d * .195 + (0, -.078, 0)), .003, .003, .003)], CLAW, n + 'b_l', seg=10, rings=7)
    S.tube('hallux', [(.42, .50, .0, .05), (.36, .34, -.03, .045), (.34, .28, .0, .035)], 'leg', .04); S.horn([(.342, .29, -.01, .03), (.332, .24, .04, .022), (.33, .18, .06, .002)], CLAW, 'foot_l', seg=7)

def arm(S):
    S.tube('uparm', [(*SH, .12, .16, .16), (.59, 2.34, 2.10, .12, .135, .14), (*EL, .088, .10, .105)], 'arm', .12, up=(0, 0, 1)); S.muscle('deltoid', [(.52, 2.66, 2.27), (.62, 2.40, 2.20), (.64, 2.22, 2.07)], .11, 'arm', .07, flat=.7)
    S.tube('forearm', [(*EL, .086, .092, .10), (.615, 2.09, 2.12, .078, .086, .078), (*WR, .055, .055, .055)], 'arm', .05, up=(0, 1, 0)); S.blob('palm', (.575, 1.965, 2.29), (.042, .055, .068), 'arm', .04, pitch=35)
    for n, a, b, c, d in (('fing1', (.55, 1.96, 2.33), (.525, 1.89, 2.395), (.515, 1.835, 2.42), (.51, 1.745, 2.385)), ('fing2', (.59, 1.945, 2.335), (.58, 1.855, 2.415), (.575, 1.79, 2.44), (.57, 1.69, 2.40))):
        S.tube(n, [(*a, .031), (*b, .027), (*c, .024)], 'arm', .025); e = (np.array(c) + d) / 2 + (0, 0, .022); S.horn([(*mix(np.array(b), np.array(c), .75), .022), (*e, .016), (*d, .001)], CLAW, 'hand_l', seg=7)

def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, 3.02, -.15)); p = 'hips'
    for i, (y, z) in enumerate([(3.02, .45), (2.99, 1.05), (3.02, 1.65)], 1): b(f'spine{i}', p, (0, y, z)); p = f'spine{i}'
    chest = p; b('ribs', chest, (0, 2.8, 1.4))
    for i, (y, z) in enumerate([(3.14, 2.10), (3.50, 2.58), (3.84, 2.87), (4.10, 3.08)], 1): b(f'neck{i}', p, (0, y, z)); p = f'neck{i}'
    b('head', p, HEAD); R = rot(PITCH); b('jaw', 'head', np.array(HEAD) + R @ np.array(JAW) * SCALE); b('throat', 'neck3', (0, 3.55, 3.15)); p = 'hips'
    tz = [-.95, -1.6, -2.3, -3.05, -3.85, -4.65, -5.45, -6.3]
    for i, z in enumerate(tz, 1): b(f'tail{i}', p, (0, float(np.interp(z, [r[2] for r in BODY], [r[1] for r in BODY])), z)); p = f'tail{i}'
    b('thigh_l', 'hips', HIP); b('shin_l', 'thigh_l', KNEE); b('foot_l', 'shin_l', ANKLE)
    for n, q in TOES.items(): b(n + '_l', 'foot_l', q[0]); b(n + 'b_l', n + '_l', mix(np.array(q[0]), np.array(q[1]), .75)); K.chain(n, [n + '_l', n + 'b_l'], q[0], q[2], .025)
    b('uparm_l', chest, SH); b('forearm_l', 'uparm_l', EL); b('hand_l', 'forearm_l', WR)
    K.chain('body', [f'tail{i}' for i in range(8, 0, -1)] + ['hips', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'neck3', 'neck4'], BODY[0][:3], HEAD, .10, .5)
    K.chain('head', ['head'], HEAD, (0, 4, 5), .07); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, 3.4, 4.7), .035)
    K.chain('leg', ['thigh_l', 'shin_l', 'foot_l'], HIP, BALL, .10, .28); K.chain('arm', ['uparm_l', 'forearm_l', 'hand_l'], SH, (.57, 1.85, 2.42), .05, .3)
    K.soft('ribs', (.45, 2.7, 1.45), (.75, .85, .95), .75, ['spine1', 'spine2', 'spine3']); K.soft('throat', (0, 3.50, 3.15), (.35, .42, .50), .7, ['neck2', 'neck3', 'neck4', 'neck1'])

TRIS = (26000, 5000)
KEEP_DENSE, DENSE_BASE = True, .30
DENSE = [((0, 4.0, 3.95), (.6, .75, .95), .85), ((.3, 4.28, 3.78), (.15, .15, .15), 1), ((.16, 4.05, 4.65), (.14, .14, .16), 1), ((.56, .1, .45), (.45, .4, .65), .45), ((.58, 2.1, 2.2), (.25, .5, .4), .45)]
UV = [('tail', [f'tail{i}' for i in range(1, 9)], None), ('trunk', ['hips', 'spine1', 'spine2', 'spine3', 'ribs'], None), ('neck', ['neck1', 'neck2', 'neck3', 'neck4', 'throat'], None), ('head', ['head'], None, 1.5), ('jaw', ['jaw'], None, 1.35),
      ('leg', ['thigh_l', 'shin_l', 'foot_l'], (-1, 0, 0), 1., [HIP, KNEE, ANKLE, BALL]), ('arm', ['uparm_l', 'forearm_l', 'hand_l'], (-1, 0, 0), 1., [SH, EL, WR])] + [(n, [n + '_l', n + 'b_l'], (0, -1, 0), 1., q) for n, q in TOES.items()]

def paint(T):
    z = T.P[:, 2]; n = T.noise(.8, 4); up = T.up
    band = np.sin(2 * math.pi * (z * 1.15 + .55 * T.noise(.7, 3, seed=1) + .12 * T.P[:, 1])); body = 1 - T.region('head', 'jaw', 'foot', 'toe*', 'shin')
    stripes = step(-.05, .85, band + .5 * T.noise(1.6, 3, seed=2)) * step(-.25, .55, up + .25 * n) * body * .62
    d = skin(T, '#54432f', '#94714a', '#d8c29a', stripes, '#2b221a', scale=.030, wrinkle=.8, feature=.6, mud_height=.42)
    c = d['color']; head = T.region('head'); jaw = T.region('jaw'); w = 1 - T.mouth
    # face: darker mask through the eye, brick-red brow bosses, pale scarred muzzle and lips, cornified snout
    E = V3(*HEAD) + rot(PITCH) @ V3(.288, .10, .425) * SCALE; r = np.linalg.norm((T.P * F32([1, 1, 1]) - F32(E)) / F32([.2, .11, .24]), axis=1) + .5 * T.noise(7, 3); m = step(1.25, .5, r) * head * T.skin
    c[:] = mix(c, c * .42, m * .8); b = np.minimum(T.dist('postorbital', False), T.dist('lacrimal', False)); c[:] = mix(c, rgb('#6b4634') * (1 + .6 * T.noise(18, 3)[:, None]), step(.05, -.02, b + .05 * T.noise(12, 3)) * .38 * T.skin)
    c[:] = mix(c, c * .12, step(.012, -.006, T.dist('nostril', False)) * T.skin); d['height'] *= (1 - .3 * head) * step(-.01, .035, T.dist('almond', False))
    lip = step(.10, .02, T.dist('lip')) * np.clip(head + jaw, 0, 1) * w; c[:] = mix(c, rgb('#8d7660') * (1 + .4 * T.noise(25, 3))[:, None], lip * .45 * T.skin)
    d['rough'] = d['rough'] - .10 * lip * T.skin
    d['height'] -= .006 * step(.02, .0, T.dist('scar')) * T.skin; c[:] = mix(c, rgb('#b39a86'), step(.012, .003, T.dist('scar')) * .28 * T.skin)
    return d

def base(p):
    p.rot('jaw', JAW_SHUT); p.rot('hips', 1.5); p.spread(['spine1', 'spine2', 'spine3'], -2); p.both('uparm', 8)

def clips(A):
    A.leg('leg', ['thigh', 'shin', 'foot'], ['toe2', 'toe3', 'toe4'], BALL, (.55, .05, .82)); tail = [f'tail{i}' for i in range(1, 9)]; neck = ['neck1', 'neck2', 'neck3', 'neck4']; spine = ['spine1', 'spine2', 'spine3']
    body = dict(spine=spine, neck=neck, tail=tail, base=base)
    def idle(p, t):
        base(p); s = wave(t, .1); b = wave(t, 0, 2); p.move('hips', .07 * s, -.03 + .012 * b, .02 * wave(t, .3)); p.rot('hips', .5 * b, 1.2 * wave(t, .2), 1.6 * s); p.scale('ribs', 1 + .028 * b, 1 + .018 * b, 1 + .01 * b); p.scale('throat', 1 + .03 * wave(t, .15, 2))
        p.steady([*spine, *neck, 'head'], .8); look = 13 * (pulse(t, .08, .24, .40, .55) - pulse(t, .55, .70, .84, .97)); nod = 5 * pulse(t, .1, .22, .5, .62); p.spread(neck, nod * -.8, look, 0); p.rot('head', nod * .6, look * .5, look * .25)
        p.rot('jaw', 1 + 1 * wave(t, .1, 2) + 7 * pulse(t, .60, .66, .70, .78)); p.both('uparm', 3 * wave(t, .2, 2)); p.both('forearm', -5 * pulse(t, .3, .36, .4, .5))
        for i, b_ in enumerate(tail): p.rot(b_, .5 * wave(t, .08 * i, 2), 2.2 * wave(t, .1 + .07 * i) , .3 * s)
        A.stand(p)
    def call(p, t):
        base(p); up = pulse(t, .02, .22, .28, .42); out = pulse(t, .26, .40, .76, .98); shake = math.sin(2 * math.pi * 9 * t) * pulse(t, .36, .44, .66, .78); p.move('hips', 0, -.05 * up - .16 * out, -.10 * up + .22 * out); p.rot('hips', -4 * up + 6 * out)
        p.scale('ribs', 1 + .07 * up - .03 * out, 1 + .05 * up - .02 * out, 1.); p.scale('throat', 1 + .05 * up + .16 * out + .03 * shake); p.spread(spine, -5 * up - 1 * out); p.spread(neck, -22 * up + 16 * out, 2.5 * shake); p.rot('head', 14 * up - 24 * out, 1.5 * shake, 4 * shake)
        p.rot('jaw', 3 * up + 52 * out + 2 * shake); p.both('uparm', -14 * out); p.both('forearm', -12 * out)
        for i, b_ in enumerate(tail): p.rot(b_, 1.6 * out - .8 * up, 1.4 * shake * i / 8 + 1.5 * out * math.sin(i * .8 + 6 * t))
        A.stand(p)
    walk, A.meta['walkSpeed'] = gait(A, 1.75, .62, 2.0, .34, dict(leg_l=0, leg_r=.5), bob=.045, sway=.11, roll=2.6, yaw=5, pitch=.7, tail_yaw=17, tail_lag=.055, neck_nod=2.2, drop=.05, narrow=.20, **body)
    run, A.meta['runSpeed'] = gait(A, .60, .32, 2.50, .70, dict(leg_l=0, leg_r=.5), bob=-.11, sway=.07, roll=2.8, yaw=7, pitch=2.4, tail_yaw=15, tail_lag=.06, neck_nod=3, drop=.19, narrow=.28, lean=4, jaw=5, heel=(-6, 42), **body)
    return dict(idle=(6.4, 64, idle), walk=(1.75, 28, walk), run=(.60, 24, run), call=(3.0, 48, call))
