"""Carnotaurus sastrei, 8 m, Late Cretaceous of Argentina: short deep skull with two blunt brow horns, thick neck, stub arms, long legs, very thick tail base.
Reference sizes (MACN-CH 894): skull 0.60, femur 1.03, tibia ~1.0. Sculpted at T. rex size and shrunk (SCALE): lengths below are in units of 0.65 m."""
from lib import *
from _quad import eye, lids, horn, keratin, lipline, HORN

SCALE = .65
META = dict(length=8.0, height=3.5, gait='biped', headSize=.70)
VOXEL, VOXEL1 = .0115, .018
FACE = ((0, 4.76, 3.86), .84)
HEAD, PITCH, OPEN, JAW, JAW_SHUT = (0, 4.86, 3.36), 9, 24, (0, -.24, .0), -23.3
HS = 1.07                                             # size of the head
HIP, KNEE, ANKLE, BALL = (.36, 3.46, -.12), (.50, 2.24, .78), (.44, 1.04, -.14), (.45, .21, .20)
TOES = dict(toe2=[(.385, .18, .24), (.30, .13, .49), (.265, .11, .64)], toe3=[(.45, .19, .27), (.462, .14, .60), (.467, .115, .81)], toe4=[(.515, .18, .23), (.63, .13, .45), (.69, .11, .58)])
SH, EL, WR = (.42, 3.00, 2.24), (.55, 2.66, 2.04), (.575, 2.49, 2.06)
BODY = [  # x y z  w up down n taper
    (0, 3.74, -7.95, .012, .012, .012), (0, 3.63, -7.0, .058, .060, .066), (0, 3.50, -5.8, .120, .125, .145), (0, 3.41, -4.6, .20, .20, .245), (0, 3.38, -3.4, .32, .30, .39), (0, 3.41, -2.25, .46, .42, .56, 2.2),
    (0, 3.47, -1.25, .53, .52, .70, 2.2), (0, 3.51, -.45, .50, .60, .75, 2.2, .06), (0, 3.52, .20, .47, .61, .78, 2.2, .1), (0, 3.49, .85, .55, .62, .86, 2.15, .12), (0, 3.49, 1.50, .63, .65, .96, 2.1, .12),
    (0, 3.57, 2.05, .57, .62, .92, 2.1, .1), (0, 3.80, 2.48, .44, .50, .72, 2.1, .06), (0, 4.13, 2.78, .35, .40, .50, 2.1), (0, 4.48, 3.00, .29, .34, .40, 2.1), (0, 4.76, 3.26, .26, .29, .33, 2.1)]
AZ, AY, AW, AU = ([b[2] for b in BODY], [b[1] for b in BODY], [b[3] for b in BODY], [b[4] for b in BODY])

def sculpt(S):
    S.tube('body', BODY, 'body')
    S.blob('ilium', (.24, 3.83, -.02), (.17, .27, .74), 'body', .22, yaw=2)
    S.tube('epaxial', [(.02, 3.50, -5.2, .03), (.10, 3.60, -3.6, .09), (.16, 3.76, -1.9, .13), (.18, 3.99, -.3, .14), (.18, 4.01, .9, .14), (.17, 4.09, 1.65, .14), (.15, 4.30, 2.15, .12), (.12, 4.56, 2.52, .10), (.10, 4.86, 2.86, .09)], 'body', .10)
    # tail base: raised caudal ribs carry a broad flat top, the caudofemoralis fills the sides
    S.muscle('caudal', [(.05, 3.52, -5.0), (.26, 3.66, -2.7), (.36, 3.78, -1.3), (.30, 3.86, -.4)], .20, 'body', .18, flat=.95, belly=.7, tendon=.15)
    S.muscle('cfl', [(.03, 3.40, -5.0), (.24, 3.26, -2.7), (.40, 3.18, -1.25), (.42, 3.02, -.32)], .35, 'body', .22, flat=.72, belly=.74, tendon=.10)
    S.muscle('scapula', [(.45, 3.12, 2.26), (.55, 3.50, 1.95), (.50, 3.80, 1.30)], .12, 'body', .14, flat=.6, tendon=.5)
    S.blob('pectoral', (.14, 2.88, 2.12), (.34, .28, .38), 'body', .26, pitch=26); S.blob('pubis', (.08, 2.62, .52), (.10, .15, .30), 'body', .26, pitch=-8); S.muscle('ischium', [(.10, 3.20, -.22), (.08, 2.94, -.86)], .15, 'body', .24, flat=.7)
    # neck: heavy S curve, broad across the epipophyses
    S.muscle('neck_side', [(.36, 3.42, 2.20), (.34, 3.98, 2.58), (.27, 4.46, 2.96), (.24, 4.78, 3.32)], .18, 'body', .12, flat=.75, belly=.5, tendon=.6)
    S.muscle('nuchal', [(.13, 4.16, 2.20), (.15, 4.52, 2.55), (.14, 4.84, 2.90), (.12, 5.00, 3.22), (.11, 5.05, 3.44)], .15, 'body', .15, flat=.9, tendon=.55)
    S.tube('nuchal_ridge', [(0, 4.10, 1.9, .10), (0, 4.34, 2.3, .12), (0, 4.66, 2.66, .12), (0, 4.95, 3.02, .11), (0, 5.05, 3.36, .08)], 'body', .16)
    S.muscle('throat', [(.05, 3.06, 2.46), (.07, 3.50, 2.86), (.06, 4.02, 3.22), (.05, 4.40, 3.48)], .13, 'body', .13, tendon=.6)
    head(S); theropod_leg(S, HIP, KNEE, ANKLE, BALL, .90, TOES, tw=.080, claw=1.05, pad=.055)
    S.tube('instep', [(.442, .98, -.12, .115, .125), (.445, .66, .03, .118, .118), (.45, .36, .14, .140, .125)], 'leg', .08, up=(0, 0, 1))
    S.blob('toe_root', (.45, .225, .275), (.175, .095, .125), 'leg', .07)
    S.tube('hallux', [(.35, .52, .0, .045), (.30, .37, -.03, .040), (.285, .31, .0, .032)], 'leg', .04); S.horn([(.286, .32, -.01, .028), (.277, .27, .04, .020), (.275, .22, .06, .002)], CLAW, 'foot_l', seg=7)
    arm(S)
    for y, z, r, w in ((3.62, 2.44, .52, .05), (3.86, 2.62, .46, .036), (4.08, 2.78, .41, .042), (4.26, 2.88, .375, .03), (4.44, 3.00, .35, .036)): S.line('fold', [(r * math.sin(a) * .94, y - r * math.cos(a) * .72, z + r * math.cos(a) * .95) for a in np.linspace(-.3, 1.5, 7)], -.22 * w, w)
    for z, w in ((.78, .05), (.98, .065), (1.17, .05), (1.37, .07), (1.58, .055), (1.75, .065)): S.line('rib', [(.40, 3.92, z + .10), (.58, 3.55, z - .02), (.55, 3.12, z + .02), (.34, 2.74, z + .16)], .10 * w, w)
    bumps(S)

def bumps(S):
    """Low cone-shaped feature scales in rows along back, flank and neck."""
    r = np.random.default_rng(3); T = Sculpt(); T.__dict__.update({**S.__dict__}); T.done(); Q, R = [], []
    for a, gap, s, z0, z1 in ((14, .25, .060, -6.6, 3.0), (40, .30, .074, -5.6, 2.85), (66, .36, .068, -4.4, 2.7), (94, .42, .058, -2.6, 2.3)):
        for z in np.arange(z0, z1, gap):
            z += r.uniform(-.09, .09); q = math.radians(a + r.uniform(-7, 7)); w, u = np.interp(z, AZ, AW), np.interp(z, AZ, AU); k = float(np.interp(z, [-6.6, -3, 2, 3], [.55, 1, 1, .75])); b = float(np.interp(z, [1.9, 2.9], [0, .30]))
            Q.append((math.sin(q) * w * 1.1, np.interp(z, AZ, AY) + math.cos(q) * u * 1.05 + b * .2 * math.cos(q), z - b * math.cos(q))); R.append(s * k * r.uniform(.62, 1.25))
    P, N = T.project(np.array(Q), .5, .004, 10); R = np.array(R)
    for p, n, s in zip(P, N, R): S.blob('bump', p.astype(float) - n.astype(float) * s * .78, s * V3(1, 1, 1.12), 'body', s * .8)

def head(S):
    with S.at(HEAD, PITCH, scale=HS):
        S.tube('skull', [(0, .0, -.10, .20, .19, .25, 2.3), (0, .0, .06, .290, .265, .33, 2.4, .04), (0, .0, .22, .312, .300, .345, 2.5, .06), (0, .0, .38, .278, .305, .345, 2.6, .08), (0, -.005, .54, .224, .298, .340, 2.7, .10),
                         (0, -.015, .69, .194, .286, .328, 2.7, .10), (0, -.025, .81, .176, .268, .314, 2.7, .08), (0, -.033, .895, .155, .238, .292, 2.5, .06)], 'head', .10, cap=(.1, .130))
        S.muscle('temporal', [(.17, .17, -.10), (.265, .10, .06), (.275, -.10, .18)], .11, 'head', .10, flat=.7)
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.06, -.10, .175, .085, .10, 2.4), (0, -.08, .06, .238, .09, .180, 2.5, -.06), (0, -.085, .24, .228, .085, .175, 2.6, -.04), (0, -.075, .44, .192, .080, .150, 2.6), (0, -.060, .64, .163, .075, .132, 2.7), (0, -.050, .785, .142, .070, .122, 2.6), (0, -.045, .880, .124, .066, .108, 2.5)], 'jaw', .03, cap=(.05, .10))
        S.muscle('adductor', [(.265, .02, .05), (.275, -.22, .11), (.22, -.47, .13)], .105, 'head', .09, flat=.62, tendon=.6); S.muscle('pterygoid', [(.15, -.50, .18), (.19, -.38, .0), (.16, -.20, -.13)], .115, 'jaw', .09, tendon=.6)
        # bony roof: horn bosses joined across the brow, thick lacrimal, rough nasal ridge
        S.tube('boss', [(.09, .255, .275, .080), (.180, .275, .275, .112), (.262, .305, .270, .116), (.305, .325, .268, .104)], 'head', .09, cap=(.05, .03))
        S.tube('lacrimal', [(.262, .205, .36, .050, .050), (.225, .215, .47, .044, .050), (.172, .215, .60, .030, .030), (.110, .195, .72, .020, .016)], 'head', .07); S.tube('postorbital', [(.285, .225, .20, .050, .055), (.290, .120, .11, .045, .060), (.285, -.03, .10, .040, .055)], 'head', .09)
        S.blob('jugal', (.262, -.135, .30), (.050, .055, .17), 'head', .12, pitch=-10, yaw=-14); S.blob('fossa', (.268, -.010, .57), (.070, .070, .135), None, .10, 'sub', yaw=-10, pitch=10); S.blob('fossa2', (.392, .02, .135), (.07, .10, .070), None, .11, 'sub')
        r = np.random.default_rng(7)
        for i in range(15): z = .44 + .037 * i + r.uniform(-.015, .015); S.blob('nasal', (r.uniform(-.01, .075), np.interp(z, [.44, .60, .78, .96], [.292, .272, .246, .190]) - .004, z), r.uniform(.6, 1.15) * V3(.038, .018, .038), 'head', .05, pitch=12, yaw=r.uniform(-40, 40))
        S.blob('premax', (.075, -.11, .905), (.080, .15, .100), 'head', .10, yaw=24)
        S.line('maxilla', [(.215, .03, .42), (.205, .09, .58), (.175, .08, .74), (.155, .02, .88)], .010, .034)
        horn(S, [(.240, .296, .270, .114, .108, .108), (.325, .333, .268, .107, .102, .102), (.420, .378, .266, .093, .089, .089), (.505, .426, .262, .072, .069, .069), (.560, .464, .259, .047, .045, .045), (.584, .482, .257, .022, .021, .021), (.590, .487, .257, .003, .003, .003)], HORN, 'head', 16, 14, up=(0, 0, 1), boost=1.5)
        # mouth cavity: palate half in the skull frame, floor half in the jaw frame
        S.tube('mouth', [(0, -.340, .14, .190, .06, .10, 2.6), (0, -.352, .32, .228, .13, .11, 3), (0, -.355, .52, .178, .15, .11, 3), (0, -.350, .72, .146, .145, .10, 3), (0, -.338, .83, .122, .125, .09, 2.8), (0, -.330, .888, .104, .11, .08, 2.6)], None, .012, 'sub', cap=(.07, .080))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, .015, .11, .165, .08, .065, 2.6), (0, .015, .28, .182, .08, .115, 3), (0, .015, .48, .146, .08, .110, 3), (0, .020, .68, .118, .08, .100, 2.8), (0, .025, .785, .096, .07, .09, 2.6), (0, .025, .860, .082, .06, .08, 2.4)], None, .012, 'sub', cap=(.05, .085))
            S.tube('gum', [(.150, -.055, .16, .024), (.146, -.060, .30, .027), (.112, -.055, .50, .027), (.090, -.048, .68, .026), (.066, -.042, .825, .026), (.025, -.040, .900, .025)], 'jaw', .016); S.tube('tongue', [(0, -.060, .14, .085, .04, .04), (0, -.052, .34, .090, .036, .04), (0, -.048, .56, .070, .028, .03), (0, -.044, .74, .04, .016, .025)], 'jaw', .016)
        S.tube('gum', [(.185, -.258, .24, .025), (.176, -.264, .38, .029), (.138, -.266, .56, .030), (.114, -.260, .73, .029), (.092, -.246, .83, .028), (.060, -.234, .910, .027), (.02, -.230, .942, .026)], 'head', .024)
        eye(S, (.234, .105, .316), .050, (.86, .04, .50), brow=.75, open_=(.42, .40), tilt=-12)
        S.blob('nostril', (.140, .050, .905), (.034, .017, .036), None, .016, 'sub', pitch=34, yaw=-25); S.line('nostril_rim', [(.170, .015, .865), (.165, .070, .865), (.148, .090, .905), (.128, .062, .945)], .008, .015)
        S.line('lip', [(.245, -.330, .24), (.218, -.340, .38), (.186, -.340, .56), (.170, -.335, .72), (.152, -.320, .84), (.120, -.296, .95), (.07, -.268, 1.010), (.025, -.252, 1.036), (0, -.252, 1.04)], .010, .020, False)
        S.line('lip_groove', [(.27, -.255, .24), (.245, -.270, .38), (.205, -.275, .56), (.185, -.270, .72), (.167, -.252, .84), (.13, -.226, .955), (.07, -.204, 1.020), (.025, -.190, 1.046), (0, -.190, 1.05)], -.005, .015, False)
        with S.at(JAW, OPEN):
            S.line('lip', [(.205, .0, .18), (.194, .0, .32), (.162, .0, .50), (.142, .003, .68), (.118, .008, .82), (.07, .008, .935), (.025, .008, .975), (0, .008, .980)], .009, .018, False); S.line('jaw_groove', [(.232, -.070, .12), (.212, -.070, .32), (.176, -.060, .52), (.150, -.050, .70)], -.006, .016)
            S.line('chin_ridge', [(.165, -.225, .10), (.145, -.225, .32), (.112, -.200, .54), (.085, -.170, .74)], .010, .032)
        teeth(S)

def teeth(S):
    """Short stout teeth: 4 premaxillary + 11 maxillary, 12 below; roots in the gum, tips just past the lips."""
    up = [(.028, -.236, .930, .046), (.052, -.238, .916, .053), (.071, -.243, .895, .060), (.084, -.248, .868, .068)] + [(np.interp(z, [.28, .38, .56, .73, .84], [.182, .174, .136, .112, .088]), np.interp(z, [.28, .56, .87], [-.268, -.274, -.254]), z, l) for z, l in zip(np.linspace(.835, .30, 11), [.086, .098, .104, .100, .094, .087, .080, .072, .064, .056, .048])]
    for i, (x, y, z, l) in enumerate(up): l *= 1.02 + .14 * math.sin(i * 2.4); r = .0095 + .095 * l; S.horn([(x, y + .012, z + .003, r * .85, r), (x * 1.01, y - l * .45, z - .002, r * .72, r * .85), (x, y - l * .82, z - .014 - l * .05, r * .42, r * .5), (x * .99, y - l, z - .022 - l * .10, .002, .002)], TOOTH, 'head', up=(0, 0, 1), seg=6, rings=4)
    with S.at(JAW, OPEN):
        lo = [(.024, -.036, .896, .050), (.050, -.036, .868, .056)] + [(np.interp(z, [.22, .30, .50, .68, .84], [.146, .144, .110, .088, .064]), -.042, z, l) for z, l in zip(np.linspace(.825, .25, 11), [.072, .078, .080, .076, .072, .068, .062, .056, .050, .044, .038])]
        for i, (x, y, z, l) in enumerate(lo): l *= 1 + .14 * math.sin(i * 3.1); r = .008 + .085 * l; S.horn([(x, y - .010, z, r * .85, r), (x * .99, y + l * .5, z, r * .7, r * .8), (x * .97, y + l * .85, z - .009, r * .4, r * .45), (x * .95, y + l, z - .018, .002, .002)], TOOTH, 'jaw', up=(0, 0, 1), seg=6, rings=4)

def arm(S):
    """Vestigial arm: thick upper arm, almost no forearm, four stub fingers that point back and down."""
    S.tube('uparm', [(*SH, .115, .16, .16), (.505, 2.84, 2.13, .100, .115, .120), (*EL, .074, .082, .085)], 'arm', .12, up=(0, 0, 1)); S.muscle('deltoid', [(.44, 3.14, 2.28), (.535, 2.90, 2.21), (.56, 2.72, 2.10)], .085, 'arm', .06, flat=.7)
    S.tube('forearm', [(*EL, .073, .080, .082), (.565, 2.57, 2.045, .064, .066, .066), (*WR, .052, .054, .054)], 'arm', .045, up=(0, 0, 1)); S.blob('palm', (.578, 2.445, 2.065), (.040, .058, .062), 'arm', .035)
    for i, (x, z, l) in enumerate(((.560, 2.120, .070), (.580, 2.085, .098), (.588, 2.045, .092), (.580, 2.005, .064))):
        a, b, c = V3(x, 2.420, z), V3(x + .006, 2.420 - l * .6, z - .004), V3(x + .004, 2.420 - l * 1.1, z - .010); S.tube(f'fing{i}', [(*a, .026), (*b, .023), (*c, .019)], 'arm', .020); S.horn([(*mix(b, c, .8), .016), (*(c + (0, -.022, .006)), .011), (*(c + (0, -.046, .004)), .001)], CLAW, 'hand_l', seg=6, rings=4)

TZ = [-.98, -1.7, -2.5, -3.35, -4.2, -5.05, -5.95, -6.85]
def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, 3.52, -.14)); p = 'hips'
    for i, (y, z) in enumerate([(3.52, .45), (3.50, 1.02), (3.54, 1.62)], 1): b(f'spine{i}', p, (0, y, z)); p = f'spine{i}'
    chest = p; b('ribs', chest, (0, 3.32, 1.35))
    for i, (y, z) in enumerate([(3.67, 2.18), (3.98, 2.64), (4.32, 2.90), (4.60, 3.10)], 1): b(f'neck{i}', p, (0, y, z)); p = f'neck{i}'
    b('head', p, HEAD); b('jaw', 'head', np.array(HEAD) + rot(PITCH) @ np.array(JAW) * HS); b('throat', 'neck3', (0, 4.02, 3.14)); p = 'hips'
    for i, z in enumerate(TZ, 1): b(f'tail{i}', p, (0, float(np.interp(z, AZ, AY)), z)); p = f'tail{i}'
    b('thigh_l', 'hips', HIP); b('shin_l', 'thigh_l', KNEE); b('foot_l', 'shin_l', ANKLE)
    for n, q in TOES.items(): b(n + '_l', 'foot_l', q[0]); b(n + 'b_l', n + '_l', mix(np.array(q[0]), np.array(q[1]), .75)); K.chain(n, [n + '_l', n + 'b_l'], q[0], q[2], .022)
    b('uparm_l', chest, SH); b('forearm_l', 'uparm_l', EL); b('hand_l', 'forearm_l', WR)
    K.chain('body', [f'tail{i}' for i in range(8, 0, -1)] + ['hips', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'neck3', 'neck4'], BODY[0][:3], HEAD, .10, .5)
    K.chain('head', ['head'], HEAD, (0, 4.7, 4.9), .06); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, 4.2, 4.5), .03)
    K.chain('leg', ['thigh_l', 'shin_l', 'foot_l'], HIP, BALL, .10, .28); K.chain('arm', ['uparm_l', 'forearm_l', 'hand_l'], SH, (.58, 2.30, 2.06), .05, .3)
    K.soft('ribs', (.35, 3.25, 1.40), (.62, .80, .90), .72, ['spine1', 'spine2', 'spine3']); K.soft('throat', (0, 3.96, 3.16), (.30, .40, .42), .7, ['neck2', 'neck3', 'neck4', 'neck1'])

TRIS = (27000, 5400)
KEEP_DENSE, DENSE_BASE = True, .28
DENSE = [((0, 4.70, 3.88), (.45, .62, .78), .85), ((.24, 4.92, 3.68), (.13, .13, .13), 1), ((.13, 4.76, 4.30), (.11, .11, .12), 1), ((.47, .1, .42), (.38, .35, .55), .45), ((.57, 2.5, 2.06), (.16, .32, .24), .5)]
UV = [('tail', [f'tail{i}' for i in range(1, 9)], None), ('trunk', ['hips', 'spine1', 'spine2', 'spine3', 'ribs'], None), ('neck', ['neck1', 'neck2', 'neck3', 'neck4', 'throat'], None), ('head', ['head'], None, 1.7), ('jaw', ['jaw'], None, 1.5),
      ('leg', ['thigh_l', 'shin_l', 'foot_l'], (-1, 0, 0), 1., [HIP, KNEE, ANKLE, BALL]), ('arm', ['uparm_l', 'forearm_l', 'hand_l'], (-1, 0, 0), 1., [SH, EL, WR])] + [(n, [n + '_l', n + 'b_l'], (0, -1, 0), 1., q) for n, q in TOES.items()]

def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up = T.up; w0 = T.skin; n, n2 = T.noise(.75, 4), T.noise(2.6, 4, seed=2); g = T.noise(7, 4, seed=8)
    head, jaw = T.region('head'), T.region('jaw'); body = 1 - T.region('head', 'jaw', 'foot', 'toe*', 'hand'); ax = np.interp(z, AZ, AY)
    # dark mantle on back and tail with a ragged soft edge that runs down the flank in broad tongues
    tong = np.cos(2 * math.pi * (z * .78 + .5 * T.noise(.6, 3, seed=1) + .14 * (y - ax))); v = (y - ax) / np.interp(z, [-7, -3, 0, 2.5], [.10, .36, .80, .62]); mantle = step(-.10, .85, v + .30 * tong + .30 * n + .16 * n2) * step(-.55, .25, up + .2 * n) * body
    d = skin(T, '#634a3b', '#957251', '#cfba96', mantle * .62, '#45322a', scale=.024, wrinkle=.8, feature=.5, mud='#7a5f45', mud_height=.40, grain=.32, crack=.2, claw=('#2a211c', '#75624e'), iris=('#c98a2a', '#5a2a0a'), pupil=.24, slit=.45, rough=.64); c = d['color']; w = (1 - T.mouth) * w0
    # brick wash on the upper flank, neck and thigh; pale throat
    wash = step(-.5, .35, up + .3 * n) * step(1.0, .2, mantle) * step(-.35, .4, T.noise(.55, 3, seed=6) + .2) * body; c[:] = mix(c, c * F32([1.03, .90, .83]), wash * .50 * w0)
    b = step(.040, .006, T.dist('bump', False)) * w0; c[:] = mix(c, c * (.74 + .20 * step(-.3, .4, g + .5 * n2))[:, None], b * .8)      # the shared skin already lightens every bulge: hold the bumps back or they read as white spots; d['rough'] = d['rough'] - .08 * b
    thr = T.region('throat', 'neck2', 'neck3', 'neck4') * step(.15, -.55, up); c[:] = mix(c, rgb('#dcc6a0') * (1 + .25 * g)[:, None], thr * .45 * w0)
    # head: brick-brown crown and snout ridge, darker through the eye, pale jaw and lip edge
    q = (P - F32(HEAD)) @ F32(rot(PITCH)) / HS; q[:, 0] = np.abs(q[:, 0]); hy, hz = q[:, 1], q[:, 2]
    crown = step(-.02, .20, hy - np.interp(hz, [0, .5, 1.05], [.06, .04, -.03]) + .05 * n2) * head; c[:] = mix(c, rgb('#694839') * (1 + .30 * g)[:, None], crown * .62 * w); low = np.clip(jaw + head * step(-.08, -.26, hy + .04 * n2), 0, 1); c[:] = mix(c, rgb('#cdb18a') * (1 + .28 * g)[:, None], low * .60 * w)
    r = np.linalg.norm((q - F32([.24, .10, .32])) / F32([.16, .085, .19]), axis=1) + .4 * T.noise(8, 3); c[:] = mix(c, c * F32([.52, .46, .44]), step(1.25, .5, r) * head * .75 * w0)
    streak = step(.05, .01, np.abs(hy - np.interp(hz, [-.1, .25, .8], [-.10, .03, .02])) + .02 * n2) * step(-.12, .0, hz) * step(.95, .6, hz) * head; c[:] = mix(c, c * .62, streak * .5 * w)
    bo = step(.05, -.01, np.minimum(T.dist('boss', False), T.dist('lacrimal', False)) + .02 * n2) * head; c[:] = mix(c, rgb('#7c5744') * (1 + .4 * g)[:, None], bo * .5 * w)
    lip = step(.075, .015, T.dist('lip')) * np.clip(head + jaw, 0, 1) * w; c[:] = mix(c, rgb('#93705a') * (1 + .35 * T.noise(25, 3))[:, None], lip * .45); d['rough'] = d['rough'] - .10 * lip
    c[:] = mix(c, c * .12, step(.010, -.005, T.dist('nostril', False)) * w0); d['height'] *= (1 - .3 * head) * step(-.008, .028, T.dist('almond', False))
    keratin(T, d, T.mat == HORN, '#5b4636', '#a98d68', blend=(.15, 1.), rings=7, polish=.42, ring=.09); lipline(T, d, .012, .6); lids(T, d, .050); return d

def base(p):
    p.rot('jaw', JAW_SHUT); p.both('uparm', 6)

def clips(A):
    A.leg('leg', ['thigh', 'shin', 'foot'], ['toe2', 'toe3', 'toe4'], BALL, (.465, .05, .80)); tail = [f'tail{i}' for i in range(1, 9)]; neck = ['neck1', 'neck2', 'neck3', 'neck4']; spine = ['spine1', 'spine2', 'spine3']; body = dict(spine=spine, neck=neck, tail=tail, base=base)
    def idle(p, t):
        """Stands its ground: breathes, shifts its weight, looks to both sides, lowers the head to sniff once."""
        base(p); s = wave(t, .1); b = wave(t, 0, 3); look = 24 * (pulse(t, .06, .16, .30, .42) - .9 * pulse(t, .42, .54, .66, .78)); sniff = pulse(t, .74, .82, .90, .99)
        p.move('hips', .085 * s, -.035 + .012 * b, .03 * wave(t, .3)); p.rot('hips', .4 * b + 1.2 * sniff, 1.8 * wave(t, .2), 1.8 * s); p.scale('ribs', 1 + .030 * b, 1 + .018 * b, 1 + .01 * b); p.scale('throat', 1 + .03 * wave(t, .15, 3)); p.steady([*spine, *neck, 'head'], .8)
        p.spread(neck, 13 * sniff + .8 * b, look, 0); p.rot('head', -4 * sniff, look * .45, look * .22 + 4 * sniff * math.sin(2 * math.pi * 3 * t)); p.rot('jaw', 1 + .8 * b + 7 * pulse(t, .34, .38, .42, .48) + 4 * sniff); p.both('uparm', 5 * wave(t, .2, 2)); p.both('forearm', -10 * pulse(t, .3, .35, .4, .5))
        for i, n in enumerate(tail): p.rot(n, .4 * wave(t, .08 * i, 2), 2.6 * wave(t, .1 + .07 * i) - look * .02, .3 * s)
        A.stand(p)
    def call(p, t):
        """Threat: a deep breath with the head high, then the whole front drops, horns forward, jaws wide."""
        base(p); up = pulse(t, .02, .18, .24, .36); out = pulse(t, .22, .36, .78, .98); shake = math.sin(2 * math.pi * 9 * t) * pulse(t, .33, .40, .68, .80); sweep = math.sin(2 * math.pi * 1.5 * (t - .36)) * pulse(t, .34, .44, .66, .84)
        p.move('hips', 0, .02 * up - .24 * out, -.12 * up + .20 * out); p.rot('hips', -5 * up + 9 * out, 0, .8 * shake); p.scale('ribs', 1 + .08 * up - .03 * out, 1 + .05 * up - .02 * out, 1); p.scale('throat', 1 + .05 * up + .17 * out + .03 * shake)
        p.spread(spine, -4 * up + 3 * out, 3 * sweep); p.spread(neck, -16 * up + 24 * out, 2.5 * shake + 8 * sweep); p.rot('head', 9 * up - 31 * out, 1.5 * shake + 3 * sweep, 4 * shake); p.rot('jaw', 3 * up + 53 * out + 2 * shake); p.both('uparm', -26 * out + 5 * shake, 0, 14 * out)
        for i, n in enumerate(tail): p.rot(n, (-2.6 if i < 3 else .6) * out - .8 * up, 1.4 * shake * i / 8 + 3 * out * math.sin(i * .7 + 7 * t))
        A.stand(p)
    walk, A.meta['walkSpeed'] = gait(A, 1.40, .62, 2.30, .40, dict(leg_l=0, leg_r=.5), bob=.05, sway=.09, roll=2.6, yaw=5, pitch=.8, tail_yaw=16, tail_lag=.055, neck_nod=2.8, drop=.09, narrow=.20, **body)
    run, A.meta['runSpeed'] = gait(A, .50, .27, 2.70, .95, dict(leg_l=0, leg_r=.5), bob=-.13, sway=.05, roll=2.8, yaw=7, pitch=2.4, tail_yaw=13, tail_lag=.05, neck_nod=3.2, drop=.27, narrow=.27, lean=5, jaw=6, heel=(-6, 44), **body)
    return dict(idle=(7.0, 84, idle), walk=(1.40, 28, walk), run=(.50, 24, run), call=(3.2, 54, call))
