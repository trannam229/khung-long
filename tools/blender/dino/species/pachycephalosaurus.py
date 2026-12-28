"""Pachycephalosaurus wyomingensis, 4.5 m, latest Cretaceous of North America: bone dome with a ring of knobs behind it, spiked snout, narrow beak, wide gut and hips, stiff level tail.
Sculpted near T. rex size and shrunk (SCALE): lengths below are in units of 0.45 m."""
from lib import *
from _quad import eye, lids, lipline

SCALE, DETAIL = .45, .22
META = dict(length=4.5, height=1.85, gait='biped', headSize=.52)
VOXEL, VOXEL1 = .0105, .018
FACE = ((0, 3.66, 3.10), .84)
HEAD, PITCH, OPEN, JAW, JAW_SHUT = (0, 3.64, 2.62), 20, 20, (0, -.20, .02), -21.5
HIP, KNEE, ANKLE, BALL = (.34, 2.64, -.08), (.49, 1.60, .54), (.43, .68, -.14), (.43, .17, .12)
TOES = dict(toe2=[(.36, .15, .15), (.285, .11, .36), (.255, .10, .47)], toe3=[(.43, .16, .18), (.438, .12, .43), (.442, .105, .60)], toe4=[(.50, .15, .14), (.60, .11, .33), (.65, .10, .43)])
SH, EL, WR = (.34, 2.30, 1.74), (.46, 1.92, 1.44), (.47, 1.72, 1.76)
BODY = [  # x y z  w up down n taper
    (0, 2.86, -6.35, .014, .014, .014), (0, 2.84, -5.4, .055, .055, .06), (0, 2.80, -4.2, .110, .110, .125), (0, 2.75, -3.05, .190, .185, .225), (0, 2.70, -2.05, .32, .28, .37, 2.1), (0, 2.68, -1.2, .50, .40, .56, 2.2, .06),
    (0, 2.68, -.45, .64, .48, .76, 2.2, .10), (0, 2.67, .20, .73, .53, .90, 2.15, .14), (0, 2.63, .80, .72, .54, .88, 2.1, .14), (0, 2.60, 1.35, .57, .50, .70, 2.1, .1), (0, 2.68, 1.78, .43, .43, .55, 2.1), (0, 2.90, 2.08, .33, .35, .42),
    (0, 3.18, 2.28, .275, .295, .33), (0, 3.42, 2.45, .240, .245, .28), (0, 3.57, 2.60, .205, .20, .25)]
AZ, AY, AW, AU, AD = ([b[i] for b in BODY] for i in (2, 1, 3, 4, 5))

def sculpt(S):
    S.tube('body', BODY, 'body')
    S.blob('ilium', (.34, 2.92, -.12), (.17, .18, .62), 'body', .2, yaw=3); S.blob('gut', (0, 2.12, .34), (.60, .40, .80), 'body', .28); S.blob('pectoral', (.08, 2.14, 1.56), (.30, .24, .32), 'body', .20, pitch=22)
    S.tube('epaxial', [(.02, 2.80, -3.8, .03), (.08, 2.88, -2.5, .07), (.15, 3.02, -1.1, .11), (.17, 3.08, .1, .12), (.16, 3.05, 1.0, .12), (.14, 3.06, 1.55, .11), (.11, 3.24, 1.92, .095), (.09, 3.50, 2.17, .085), (.08, 3.72, 2.40, .075)], 'body', .10)
    S.tube('nuchal_ridge', [(0, 2.84, -3.2, .05), (0, 2.96, -1.6, .08), (0, 3.06, -.1, .10), (0, 3.04, 1.0, .10), (0, 3.10, 1.54, .115), (0, 3.34, 1.89, .125), (0, 3.62, 2.13, .125), (0, 3.86, 2.35, .115), (0, 3.97, 2.50, .09)], 'body', .13)      # no groove between the muscles, seen from behind
    S.muscle('scapula', [(.35, 2.34, 1.80), (.46, 2.60, 1.52), (.44, 2.86, .92)], .09, 'body', .12, flat=.55, tendon=.45)
    S.muscle('cfl', [(.02, 2.70, -3.2), (.18, 2.60, -1.9), (.36, 2.48, -.95), (.40, 2.34, -.25)], .27, 'body', .18, flat=.72, belly=.74, tendon=.08); S.muscle('ischium', [(.12, 2.36, -.20), (.10, 2.20, -.66)], .13, 'body', .2, flat=.8)
    S.muscle('neck_side', [(.28, 2.44, 1.86), (.25, 2.84, 2.12), (.205, 3.20, 2.36), (.17, 3.52, 2.62)], .13, 'body', .12, flat=.75, belly=.45, tendon=.6); S.muscle('nuchal', [(.08, 3.24, 1.88), (.10, 3.54, 2.14), (.10, 3.80, 2.36), (.09, 3.94, 2.52)], .12, 'body', .13, flat=.9, tendon=.55)
    S.muscle('throat', [(.03, 2.24, 1.98), (.05, 2.64, 2.26), (.05, 3.02, 2.52), (.04, 3.30, 2.74)], .10, 'body', .10, tendon=.6)
    head(S); theropod_leg(S, HIP, KNEE, ANKLE, BALL, .85, TOES, tw=.080, claw=0, pad=.050); S.tube('instep', [(.43, .62, -.12, .105, .11), (.432, .42, .0, .108, .108), (.432, .26, .09, .128, .115)], 'leg', .07, up=(0, 0, 1))
    for n, q in TOES.items(): c, d = np.array(q[2]), unit(np.array(q[2]) - q[0]); k = 1.12 if n == 'toe3' else .96; S.horn([(*(c - d * .035), .062 * k, .046, .042), (*(c + d * .045 * k + (0, -.004, 0)), .058 * k, .042, .040), (*(c + d * .100 * k + (0, -.026, 0)), .046 * k, .028, .028), (*(c + d * .132 * k + (0, -.048, 0)), .029 * k, .014, .016), (*(c + d * .142 * k + (0, -.058, 0)), .003, .003, .003)], CLAW, n + 'b_l', seg=10, rings=7)     # blunt hoof-claws
    S.blob('toe_root', (.43, .195, .205), (.160, .085, .115), 'leg', .06)
    S.tube('hallux', [(.345, .40, .0, .040), (.295, .29, -.02, .034), (.285, .24, .02, .027)], 'leg', .035); S.horn([(.286, .25, .012, .023), (.28, .21, .05, .016), (.278, .17, .066, .002)], CLAW, 'foot_l', seg=6)
    arm(S)
    for y, z, q, w in ((2.76, 2.04, .40, .038), (2.92, 2.16, .355, .028), (3.07, 2.26, .325, .034), (3.21, 2.35, .30, .026), (3.34, 2.44, .285, .028)): S.line('fold', [(q * math.sin(a) * .92, y - q * math.cos(a) * .72, z + q * math.cos(a) * .95) for a in np.linspace(-.3, 1.5, 7)], -.18 * w, 1.15 * w)
    for z, w in ((.42, .045), (.62, .055), (.80, .045), (.98, .055), (1.16, .045), (1.32, .05)): S.line('rib', [(.46, 2.98, z + .06), (.66, 2.68, z - .02), (.62, 2.32, z + .02), (.40, 2.00, z + .10)], .07 * w, w)

def head(S):
    with S.at(HEAD, PITCH):
        S.tube('skull', [(0, .0, -.12, .16, .15, .19, 2.3), (0, .0, .02, .255, .215, .285, 2.4), (0, .0, .18, .290, .235, .310, 2.4, .04), (0, -.005, .34, .262, .205, .305, 2.5, .12), (0, -.020, .50, .200, .165, .275, 2.5, .18),
                         (0, -.040, .66, .155, .140, .235, 2.5, .16), (0, -.060, .81, .128, .120, .200, 2.5, .12), (0, -.080, .93, .104, .100, .168, 2.4, .10), (0, -.098, 1.01, .078, .074, .135, 2.3), (0, -.110, 1.055, .055, .052, .105, 2.2)], 'head', .07, cap=(.08, .035))
        # dome: one smooth vault from the brow to the back shelf
        S.blob('dome', (0, .190, .115), (.268, .318, .405), 'head', .06, pitch=-16); S.blob('dome', (0, .125, .360), (.185, .215, .290), 'head', .14, pitch=30)
        S.tube('shelf', [(.292, .110, .245, .044, .040), (.312, .125, .10, .052, .046), (.292, .130, -.055, .056, .050), (.205, .130, -.185, .058, .052), (.10, .130, -.245, .056, .050), (.0, .130, -.262, .054, .048)], 'head', .05)
        S.muscle('adductor', [(.235, -.01, .03), (.250, -.21, .10), (.20, -.41, .12)], .085, 'head', .08, flat=.62, tendon=.6); S.muscle('pterygoid', [(.13, -.42, .16), (.16, -.31, .0), (.14, -.16, -.12)], .095, 'jaw', .08, tendon=.6); S.muscle('cheek', [(.232, -.20, .14), (.196, -.215, .34), (.140, -.22, .54)], .060, 'head', .06, flat=.7, tendon=.5)
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.045, -.10, .145, .07, .08, 2.3), (0, -.070, .05, .200, .075, .135, 2.4, -.05), (0, -.065, .24, .176, .070, .125, 2.5), (0, -.055, .44, .134, .060, .100, 2.5), (0, -.050, .62, .103, .050, .082, 2.4), (0, -.046, .79, .084, .044, .070, 2.4), (0, -.042, .915, .062, .036, .054, 2.3), (0, -.036, .985, .042, .026, .038, 2.2)], 'jaw', .025, cap=(.05, .025))
        S.blob('jugal', (.246, -.120, .26), (.040, .050, .13), 'head', .09, yaw=-14); S.tube('supraorb', [(.275, .150, .17, .046, .040), (.264, .150, .29, .040, .036), (.215, .125, .41, .030, .028), (.140, .070, .53, .016, .014)], 'head', .07)
        knobs(S)
        S.tube('mouth', [(0, -.300, .16, .150, .05, .08, 2.6), (0, -.312, .34, .142, .09, .09, 3), (0, -.312, .52, .108, .09, .08, 3), (0, -.300, .70, .080, .075, .07, 3), (0, -.285, .86, .062, .06, .055, 2.8), (0, -.276, .95, .044, .045, .045, 2.6)], None, .010, 'sub', cap=(.06, .03))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, .012, .12, .138, .06, .055, 2.6), (0, .012, .28, .126, .06, .085, 3), (0, .008, .46, .090, .06, .075, 3), (0, .002, .64, .064, .055, .058, 2.8), (0, -.002, .81, .046, .05, .046, 2.6), (0, -.004, .915, .032, .04, .036, 2.4)], None, .010, 'sub', cap=(.05, .025))
            S.tube('tongue', [(0, -.052, .14, .070, .03, .03), (0, -.048, .36, .068, .028, .03), (0, -.044, .56, .046, .02, .025), (0, -.040, .70, .024, .012, .02)], 'jaw', .014)
        eye(S, (.215, .045, .260), .074, (.90, .06, .42), brow=.55, open_=(.52, .44))
        S.blob('nostril', (.106, -.030, .855), (.022, .016, .036), None, .014, 'sub', pitch=24, yaw=-12); S.line('nostril_rim', [(.125, -.065, .81), (.122, -.010, .815), (.112, .010, .86), (.096, -.020, .905)], .006, .012)
        S.line('lip', [(.200, -.300, .20), (.180, -.305, .34), (.138, -.305, .52), (.106, -.290, .70), (.088, -.272, .84), (.062, -.258, .96), (.025, -.246, 1.055), (0, -.244, 1.072)], .008, .016, False); S.line('beak_edge', [(.150, .02, .72), (.142, -.09, .76), (.128, -.19, .775), (.104, -.27, .765)], .006, .016)
        with S.at(JAW, OPEN): S.line('lip', [(.172, .0, .16), (.155, .0, .30), (.116, -.002, .48), (.088, -.005, .66), (.066, -.006, .84), (.036, -.008, .975), (0, -.010, 1.012)], .007, .014, False); S.line('jaw_groove', [(.196, -.055, .10), (.164, -.055, .30), (.122, -.045, .50)], -.005, .014)

def knobs(S):
    """Ring of rounded nodes on the back shelf, a few cheek nodes, short spikes that grow towards the tip of the snout."""
    r = np.random.default_rng(5); ring = pchip(np.arange(6.), np.array([(.300, .125, .225), (.332, .135, .085), (.312, .140, -.080), (.222, .142, -.215), (.110, .142, -.275), (.0, .142, -.290)]), np.linspace(.25, 4.80, 7)); o = lambda c: unit(V3(c[0], .02, c[2] - .05))
    for i, c in enumerate(ring): k = .066 + .010 * math.sin(i * 2.1); d = o(c); S.blob('knob', c - d * (.004 + .008 * r.uniform(-1, 1)), (k, k * .92, k), 'head', .024)
    for i, c in enumerate(ring[:6]):
        c = mix(c, ring[i + 1], .5)
        for dy, k, a in ((-.088, .042, .034), (.066, .036, .064)): S.blob('knob', c + (0, dy + r.uniform(-.012, .012), 0) - o(c) * a, k * r.uniform(.8, 1.15), 'head', .030)
    for x, y, z, k in ((.256, -.115, .36, .026), (.228, -.150, .44, .022), (.266, -.170, .27, .022)): S.blob('knob', (x, y, z), k, 'head', .024)
    # snout nodes: blunt field cones, so the skin runs up into them
    for x, y, z, l, k in ((.128, .098, .600, .036, .034), (.056, .142, .625, .038, .034), (.118, .068, .705, .048, .036), (.050, .105, .725, .055, .038), (.108, .034, .800, .058, .036), (.044, .070, .815, .066, .038), (.080, .010, .885, .052, .032), (.150, .030, .665, .028, .028), (.140, -.005, .755, .034, .028)):
        c = V3(x, y, z); d = unit(V3(x * 3.2, .30, .06)); S.tube('spike', [(*(c - d * .030), k * 1.45), (*(c + d * l * .40), k * .88), (*(c + d * l), k * .36)], 'head', .030, cap=(.01, .006))

def arm(S):
    S.tube('uparm', [(*SH, .085, .125, .125), (.40, 2.12, 1.60, .080, .098, .10), (*EL, .056, .066, .070)], 'arm', .09, up=(0, 0, 1)); S.muscle('deltoid', [(.355, 2.40, 1.80), (.425, 2.18, 1.70), (.465, 1.98, 1.52)], .070, 'arm', .05, flat=.7)
    S.tube('forearm', [(*EL, .055, .062, .066), (.468, 1.83, 1.59, .054, .058, .056), (*WR, .040, .042, .044)], 'arm', .04, up=(0, 1, 0)); S.tube('palm', [(*WR, .040, .044, .048), (.470, 1.67, 1.85, .052, .038, .042)], 'arm', .03, up=(0, 1, 0))
    for i, (x, dx, l) in enumerate(((.428, -.10, .105), (.450, -.03, .150), (.472, .02, .165), (.492, .08, .135), (.506, .16, .085))):
        a, d = V3(x, 1.655, 1.875 - .018 * abs(i - 2)), unit(V3(dx, -.62, .78)); e = unit(V3(dx, -1.0, .30)); m = a + d * l * .55; c = m + e * l * .5; S.tube(f'fing{i}', [(*a, .0215), (*m, .0195), (*c, .0155)], 'arm', .016); S.horn([(*(c - e * .012), .0135), (*(c + e * .026), .0095), (*(c + e * .050 + (0, 0, -.006)), .001)], CLAW, 'hand_l', seg=6, rings=4)

TZ = [-.90, -1.5, -2.1, -2.75, -3.4, -4.05, -4.7, -5.35]
def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, 2.68, -.12)); p = 'hips'
    for i, (y, z) in enumerate([(2.68, .32), (2.65, .78), (2.64, 1.22)], 1): b(f'spine{i}', p, (0, y, z)); p = f'spine{i}'
    chest = p; b('ribs', chest, (0, 2.40, .70))
    for i, (y, z) in enumerate([(2.72, 1.76), (2.98, 2.10), (3.24, 2.28), (3.46, 2.44)], 1): b(f'neck{i}', p, (0, y, z)); p = f'neck{i}'
    b('head', p, HEAD); b('jaw', 'head', np.array(HEAD) + rot(PITCH) @ np.array(JAW)); b('throat', 'neck3', (0, 3.06, 2.46)); p = 'hips'
    for i, z in enumerate(TZ, 1): b(f'tail{i}', p, (0, float(np.interp(z, AZ, AY)), z)); p = f'tail{i}'
    b('thigh_l', 'hips', HIP); b('shin_l', 'thigh_l', KNEE); b('foot_l', 'shin_l', ANKLE)
    for n, q in TOES.items(): b(n + '_l', 'foot_l', q[0]); b(n + 'b_l', n + '_l', mix(np.array(q[0]), np.array(q[1]), .75)); K.chain(n, [n + '_l', n + 'b_l'], q[0], q[2], .02)
    b('uparm_l', chest, SH); b('forearm_l', 'uparm_l', EL); b('hand_l', 'forearm_l', WR)
    K.chain('body', [f'tail{i}' for i in range(8, 0, -1)] + ['hips', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'neck3', 'neck4'], BODY[0][:3], HEAD, .08, .5)
    K.chain('head', ['head'], HEAD, (0, 3.3, 3.7), .045); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, 2.9, 3.4), .022)
    K.chain('leg', ['thigh_l', 'shin_l', 'foot_l'], HIP, BALL, .08, .28); K.chain('arm', ['uparm_l', 'forearm_l', 'hand_l'], SH, (.47, 1.50, 1.98), .045, .3)
    K.soft('ribs', (.36, 2.26, .60), (.62, .62, .85), .7, ['hips', 'spine1', 'spine2', 'spine3']); K.soft('throat', (0, 3.02, 2.48), (.24, .32, .32), .7, ['neck2', 'neck3', 'neck4', 'neck1'])

TRIS = (25000, 5200)
KEEP_DENSE = True
DENSE = [((0, 3.72, 3.05), (.42, .62, .72), .85), ((.23, 3.62, 2.88), (.12, .12, .12), 1), ((.06, 3.40, 3.36), (.16, .18, .24), 1), ((.45, .1, .30), (.34, .3, .42), .42), ((.47, 1.64, 1.88), (.12, .22, .18), .55)]
UV = [('tail', [f'tail{i}' for i in range(1, 9)], None), ('trunk', ['hips', 'spine1', 'spine2', 'spine3', 'ribs'], None), ('neck', ['neck1', 'neck2', 'neck3', 'neck4', 'throat'], None), ('head', ['head'], None, 1.7), ('jaw', ['jaw'], None, 1.4),
      ('leg', ['thigh_l', 'shin_l', 'foot_l'], (-1, 0, 0), 1., [HIP, KNEE, ANKLE, BALL]), ('arm', ['uparm_l', 'forearm_l', 'hand_l'], (-1, 0, 0), 1., [SH, EL, WR])] + [(n, [n + '_l', n + 'b_l'], (0, -1, 0), 1., q) for n, q in TOES.items()]

def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up = T.up; w0 = T.skin; n, n2 = T.noise(.9, 4), T.noise(3.0, 4, seed=2); g = T.noise(8, 4, seed=8)
    head, jaw = T.region('head'), T.region('jaw'); body = 1 - T.region('head', 'jaw', 'foot', 'toe*', 'hand'); ax = np.interp(z, AZ, AY); v = (y - ax) / np.interp(z, AZ, AU)
    # olive back with soft broken saddles, dappled flank, plain pale belly
    sad = step(-.1, .7, np.cos(2 * math.pi * (z * .92 + .55 * T.noise(.7, 3, seed=1))) + .7 * n2) * step(-.15, .75, v + .3 * n) * body
    d = skin(T, '#5c543f', '#837757', '#cbbb96', sad * .60, '#40392a', scale=.022, wrinkle=.75, feature=.3, mud='#6f624a', mud_height=.26, grain=.30, crack=.2, claw=('#2b2620', '#6f6450'), iris=('#c08a34', '#5a3210'), pupil=.32, slit=.2, rough=.66); c = d['color']; w = (1 - T.mouth) * w0
    q0, _, qi = T.cells(.17, .9, .8); dap = step(.40, .95, q0) * step(.30, .7, qi) * step(-.45, -.05, v + .2 * n) * step(.75, .35, v) * step(-4.2, -2.4, z) * step(2.1, 1.4, z) * body; c[:] = mix(c, rgb('#aea077') * (1 + .2 * g)[:, None], dap * .34 * w0)
    thr = T.region('throat', 'neck2', 'neck3', 'neck4') * step(.1, -.55, up); c[:] = mix(c, rgb('#d2c39a') * (1 + .25 * g)[:, None], thr * .5 * w0)
    q = (P - F32(HEAD)) @ F32(rot(PITCH)); q[:, 0] = np.abs(q[:, 0]); hx, hy, hz = q[:, 0], q[:, 1], q[:, 2]
    # face: dark stripe through the eye, pale cheek and jaw, horn-coloured beak
    ch = np.clip(jaw + head * step(.0, -.16, hy + .03 * n2), 0, 1) * step(.86, .70, hz); c[:] = mix(c, rgb('#cbbd94') * (1 + .28 * g)[:, None], ch * .62 * w); e = np.linalg.norm((q - F32([.235, .045, .26])) / F32([.17, .10, .20]), axis=1) + .35 * T.noise(8, 3); c[:] = mix(c, c * F32([.50, .48, .46]), step(1.2, .5, e) * head * .75 * w0)
    # dome: dense smooth horn, soft rust on the crown, paler rim, fine scars from sparring
    do = step(.060, .015, T.dist('dome', False)) * step(.10, .19, hy + .02 * n2 + .25 * np.clip(hz - .30, 0, .3)) * step(.60, .50, hz) * head * w0; scar = T.noise(10, 3, ridged=True, seed=4, stretch=(1, 1, .35)); t = step(.10, .48, hy + .05 * n + .03 * g)
    dc = mix(mix(np.tile(rgb('#7d6748'), (len(z), 1)), rgb('#7f5a40'), step(.0, .55, t)), rgb('#6b4634'), step(.55, 1., t + .1 * n2)); dc = dc * (1 + .22 * g + .14 * T.noise(24, 3) + .16 * T.noise(2.6, 4, seed=9))[:, None]; dc = mix(dc, rgb('#a88f6a'), step(.66, .95, scar) * step(-.1, .4, n2) * .16)
    c[:] = mix(c, dc, do * .92); d['height'] = mix(d['height'], .0016 * g - .0014 * step(.6, .9, scar), do); d['rough'] = mix(d['rough'], .44 + .10 * np.abs(g) + .12 * step(.6, .9, scar), do)
    # knobs and spikes: horn sheaths, darker at the foot
    kn = np.maximum(step(.022, .002, T.dist('knob', False)), step(.018, .0, T.dist('spike', False))) * w0; ridge = step(-.05, .5, T.c2); kc = mix(np.tile(rgb('#5e5039'), (len(z), 1)), rgb('#95805a'), ridge) * (1 + .22 * g)[:, None]
    c[:] = mix(c, kc, kn * .88); d['rough'] = mix(d['rough'], .46 + .15 * np.abs(g), kn); d['height'] = mix(d['height'], .0020 * g, kn)
    fib = T.noise(11, 4, stretch=(3.2, 1.2, 1)); beak = step(.745, .80, hz + .02 * g + .10 * step(-.10, -.26, hy) * head) * np.clip(head + jaw, 0, 1) * (1 - kn); c[:] = mix(c, mix(np.tile(rgb('#5d5140'), (len(z), 1)), rgb('#968260'), step(-.35, .5, fib)) * (1 + .2 * g)[:, None], beak * .88 * w); d['rough'] = mix(d['rough'], .42 + .15 * np.abs(fib), beak * w); d['height'] = mix(d['height'], .0018 * fib, beak * w)
    c[:] = mix(c, c * .12, step(.008, -.004, T.dist('nostril', False)) * w0); d['height'] *= (1 - .3 * head) * step(-.008, .026, T.dist('almond', False)); lipline(T, d, .010, .6); lids(T, d, .074); return d
def DETAIL_AT(V): q = (V - F32(HEAD)) @ F32(rot(PITCH)); return 1 - .85 * np.maximum(step(.14, .24, q[:, 1]) * step(-.35, -.10, q[:, 2]) * step(.62, .50, q[:, 2]) * step(3.2, 3.5, V[:, 1]), step(.76, .84, q[:, 2]))      # dome and beak stay smooth

def base(p): p.rot('jaw', JAW_SHUT); p.both('uparm', 6)

def clips(A):
    A.leg('leg', ['thigh', 'shin', 'foot'], ['toe2', 'toe3', 'toe4'], BALL, (.44, .05, .60)); tail = [f'tail{i}' for i in range(1, 9)]; neck = ['neck1', 'neck2', 'neck3', 'neck4']; spine = ['spine1', 'spine2', 'spine3']; body = dict(spine=spine, neck=neck, tail=tail, base=base)
    def stiff(p, t, a, lag=.02):
        """The tail swings from its root; ossified tendons keep the rest almost straight."""
        for i, n in enumerate(tail): p.rot(n, .3 * wave(t, .1 * i, 2), a * (.50 if i < 2 else .10) * wave(t, .12 + lag * i))
    def idle(p, t):
        """Alert plant eater: looks left and right, dips to sniff the ground cover, tilts the dome."""
        base(p); s = wave(t, .1); b = wave(t, 0, 3); look = 30 * (pulse(t, .04, .11, .24, .32) - .9 * pulse(t, .32, .40, .52, .60)); dip = pulse(t, .60, .72, .86, .97); chew = pulse(t, .72, .75, .86, .90) + pulse(t, .10, .13, .22, .26)
        p.move('hips', .05 * s, -.03 + .008 * b - .05 * dip, 0); p.rot('hips', .4 * b + 5 * dip, 1.4 * wave(t, .2), 1.5 * s); p.scale('ribs', 1 + .026 * b, 1 + .017 * b, 1); p.scale('throat', 1 + .03 * wave(t, .15, 3)); p.steady([*spine, *neck, 'head'], .8 * (1 - .6 * dip))
        p.spread(spine, 4 * dip); p.spread(neck, 34 * dip + .8 * b, look); p.rot('head', -8 * dip, look * .5, look * .30); p.rot('jaw', .5 + chew * (3 + 3 * math.sin(2 * math.pi * 14 * t))); p.both('uparm', 4 * wave(t, .2, 2) - 8 * dip); p.both('forearm', -5 * wave(t, .35, 2)); stiff(p, t, 6); A.stand(p)
    def call(p, t):
        """Sparring display: the dome goes down towards the rival, then is tossed up with the beak open."""
        base(p); dip = pulse(t, .02, .18, .28, .38); up = pulse(t, .29, .40, .62, .86); v = math.sin(2 * math.pi * 10 * t) * pulse(t, .38, .43, .58, .68)
        p.move('hips', 0, -.16 * dip - .03 * up, -.10 * dip + .10 * up); p.rot('hips', 7 * dip - 7 * up, 0, .8 * v); p.scale('ribs', 1 + .05 * dip - .02 * up, 1 + .03 * dip, 1); p.scale('throat', 1 + .14 * up + .03 * v)
        p.spread(spine, 7 * dip - 5 * up); p.spread(neck, 34 * dip - 24 * up, 1.5 * v); p.rot('head', 22 * dip - 20 * up, 0, 3 * v); p.rot('jaw', 28 * up + 2 * v); p.both('uparm', 14 * dip - 18 * up); p.both('forearm', -14 * up)
        p.rot('tail1', -5 * dip + 5 * up, 2 * v); p.rot('tail2', -3 * dip + 3 * up); A.stand(p)
    walk, A.meta['walkSpeed'] = gait(A, 1.05, .62, 1.55, .26, dict(leg_l=0, leg_r=.5), bob=.035, sway=.06, roll=2.4, yaw=4.5, pitch=.9, tail_yaw=8, tail_lag=.02, neck_nod=4.5, drop=.07, narrow=.18, **body)
    run, A.meta['runSpeed'] = gait(A, .39, .27, 2.05, .66, dict(leg_l=0, leg_r=.5), bob=-.10, sway=.04, roll=2.6, yaw=6, pitch=1.0, wag=-.7, tail_yaw=8, tail_lag=.02, neck_nod=4, drop=.24, narrow=.22, lean=7, jaw=3, heel=(-4, 44), **body)
    return dict(idle=(7.0, 84, idle), walk=(1.05, 26, walk), run=(.39, 24, run), call=(2.6, 52, call))
