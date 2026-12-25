"""Parasaurolophus walkeri, 9.6 m: tubular crest as long as the skull, broad duck bill, deep tail, walks on four legs, runs on two."""
from lib import *

META = dict(length=9.6, height=3.7, gait='quad')
VOXEL, VOXEL1, DETAIL = .011, .017, .24
FACE = ((0, 2.85, 3.85), .62)
HEAD, PITCH, OPEN, JAW, JAW_SHUT = (0, 2.96, 3.46), 24, 18, (0, -.19, .02), -18
HIP, KNEE, ANKLE, BALL = (.36, 2.28, -.08), (.50, 1.40, .42), (.43, .54, -.20), (.43, .15, .02)
TOES = dict(toe2=[(.35, .13, .05), (.29, .11, .20), (.265, .10, .29)], toe3=[(.43, .14, .08), (.435, .12, .27), (.44, .105, .38)], toe4=[(.51, .13, .04), (.575, .11, .18), (.60, .10, .27)])
SH, EL, WR, PALM = (.42, 1.66, 1.98), (.50, 1.15, 1.66), (.43, .52, 1.86), (.43, .13, 1.92)
BODY = [(0, 2.12, -5.45, .010, .03, .03), (0, 2.14, -4.9, .030, .10, .10), (0, 2.18, -4.0, .070, .19, .20), (0, 2.24, -2.9, .13, .29, .33, 2, .1), (0, 2.30, -1.8, .24, .40, .50, 2.1, .12), (0, 2.31, -.85, .42, .52, .68, 2.2, .14), (0, 2.27, -.05, .56, .63, .84, 2.2, .14),
        (0, 2.13, .75, .74, .68, .88, 2.2, .12), (0, 1.96, 1.45, .74, .65, .80, 2.15, .12), (0, 1.88, 2.02, .55, .54, .66, 2.1, .1), (0, 1.96, 2.48, .36, .41, .49), (0, 2.20, 2.86, .255, .33, .37), (0, 2.52, 3.13, .205, .275, .30), (0, 2.82, 3.34, .175, .22, .25), (0, 2.95, 3.44, .16, .17, .22)]
back_y = lambda z: np.interp(z, [r[2] for r in BODY], [r[1] + r[4] for r in BODY])

def sculpt(S):
    S.tube('body', BODY, 'body')
    S.blob('ilium', (.30, 2.62, -.10), (.17, .20, .70), 'body', .2, pitch=-6, yaw=2)
    S.tube('epaxial', [(.0, 2.16, -4.6, .02), (.05, 2.36, -3.2, .07), (.12, 2.56, -1.8, .13), (.18, 2.72, -.6, .15), (.20, 2.66, .4, .16), (.21, 2.46, 1.3, .15), (.17, 2.28, 1.95, .13), (.13, 2.34, 2.4, .11), (.09, 2.62, 2.88, .08), (.06, 2.94, 3.22, .06)], 'body', .10)
    S.muscle('scapula', [(.44, 1.70, 2.06), (.62, 2.02, 1.74), (.58, 2.34, 1.05)], .12, 'body', .12, flat=.6, tendon=.5); S.blob('pectoral', (.16, 1.50, 1.92), (.36, .30, .38), 'body', .24, pitch=20); S.blob('gut', (0, 1.62, .72), (.62, .46, .92), 'body', .3)
    S.muscle('cfl', [(.0, 2.14, -4.4), (.15, 2.12, -2.5), (.34, 2.06, -1.1), (.42, 1.92, -.35)], .27, 'body', .09, flat=.6, belly=.75, tendon=.08)
    S.muscle('neck_side', [(.36, 1.86, 2.20), (.27, 2.16, 2.70), (.20, 2.54, 3.08), (.15, 2.84, 3.40)], .15, 'body', .10, flat=.7, belly=.45, tendon=.6); S.muscle('throat', [(.05, 1.54, 2.36), (.06, 1.92, 2.90), (.05, 2.32, 3.26), (.04, 2.62, 3.50)], .11, 'body', .10, tendon=.6)
    theropod_leg(S, HIP, KNEE, ANKLE, BALL, .84, TOES, tw=.088, claw=0, pad=.055)
    for n, q in TOES.items(): hoof(S, q[2], unit(np.array(q[2]) - q[0]), .072 if n == 'toe3' else .062, n + 'b_l')
    head(S); arm(S)
    # low scalloped frill along the spine
    z = np.arange(-5.2, 2.6, .045); w = np.interp(z, [-5.2, -3, .2, 1.8, 2.6], [.0, .055, .065, .05, .015]) * (.55 + .45 * np.abs(np.sin(z * math.pi / .135))); S.plate('frill', [*zip(z, back_y(z) + w + .02), *list(zip(z, back_y(z) - np.interp(z, [-5.3, -4], [.03, .08])))[::-1]], (0, 0, 0), 'body', rim=.013, mid=.022, soft=.06, k=.05)
    for i, (y, z, r, w) in enumerate([(1.98, 2.52, .42, .04), (2.10, 2.68, .37, .03), (2.24, 2.83, .32, .036), (2.38, 2.96, .285, .026), (2.52, 3.08, .26, .032), (2.66, 3.19, .24, .026), (2.80, 3.29, .22, .028)]): S.line('fold', [(r * math.sin(a) * .94, y - r * math.cos(a) * .72, z + r * math.cos(a) * .95) for a in np.linspace(-.3, 1.5, 7)], -.22 * w, w)
    for i, (z, w) in enumerate([(.35, .05), (.56, .065), (.78, .05), (.99, .06), (1.2, .05), (1.40, .06)]): S.line('rib', [(.60, 2.42, z + .06), (.76, 2.10, z - .02), (.72, 1.72, z + .02), (.46, 1.36, z + .12)], .08 * w, w)

def hoof(S, c, d, r, bone, h=.105):
    """Blunt broad hoof: wide flat cone that ends in a rounded front edge."""
    c = np.array(c, float); d = unit(np.array(d) * (1, 0, 1)); y = h * .5; S.horn([(*(c - d * r * .55)[[0]], y + .012, (c - d * r * .55)[2], r * .98, .050, .044), (*(c + d * r * .35)[[0]], y + .002, (c + d * r * .35)[2], r * .98, .044, .044), (*(c + d * r * 1.05)[[0]], y - .012, (c + d * r * 1.05)[2], r * .80, .028, .034), (*(c + d * r * 1.42)[[0]], y - .022, (c + d * r * 1.42)[2], r * .45, .012, .02), (*(c + d * r * 1.5)[[0]], y - .026, (c + d * r * 1.5)[2], .004, .003, .003)], CLAW, bone, seg=12, rings=7)

def head(S):
    with S.at(HEAD, PITCH):
        S.tube('skull', [(0, .0, -.10, .105, .10, .16, 2.3), (0, .0, .05, .150, .145, .235, 2.4), (0, .0, .19, .158, .150, .262, 2.5, .12), (0, -.03, .34, .122, .135, .222, 2.5, .22), (0, -.07, .48, .086, .105, .170, 2.4, .2), (0, -.115, .60, .076, .078, .125, 2.4, .1), (0, -.160, .71, .098, .058, .095, 2.4), (0, -.195, .81, .120, .042, .074, 2.4), (0, -.222, .90, .112, .030, .056, 2.4), (0, -.235, .945, .085, .020, .040, 2.2)], 'head', .07, cap=(.06, .03))
        S.tube('crest', [(0, -.02, .50, .040, .05), (0, .075, .32, .056, .07), (0, .17, .10, .070, .085), (0, .265, -.16, .074, .092), (0, .355, -.45, .070, .092), (0, .42, -.74, .063, .085), (0, .440, -.98, .054, .072), (0, .425, -1.13, .040, .052)], 'head', .06, cap=(.04, .045))
        S.line('crest_ridge', [(.045, .10, .30), (.062, .19, .08), (.068, .28, -.18), (.064, .37, -.47), (.058, .43, -.76), (.05, .45, -.98)], .007, .022); S.line('crest_groove', [(.07, .10, .12), (.074, .21, -.16), (.07, .30, -.46), (.062, .37, -.76)], -.006, .02)
        S.muscle('nuchal', [(.03, .06, -.02), (.03, .17, -.20), (.02, .30, -.40), (.01, .37, -.56)], .065, 'head', .07, flat=.8, tendon=.25, belly=.3)
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.04, -.10, .085, .06, .07, 2.3), (0, -.065, .06, .122, .07, .115, 2.4, -.05), (0, -.055, .26, .098, .060, .088, 2.5), (0, -.050, .44, .072, .046, .060, 2.4), (0, -.055, .58, .076, .036, .048, 2.4), (0, -.065, .70, .098, .030, .042, 2.4), (0, -.070, .79, .094, .024, .034, 2.3), (0, -.072, .845, .068, .016, .024, 2.2)], 'jaw', .025, cap=(.05, .03))
        S.muscle('adductor', [(.135, .0, .02), (.145, -.18, .08), (.12, -.36, .10)], .07, 'head', .06, flat=.62, tendon=.6); S.muscle('pterygoid', [(.08, -.36, .14), (.10, -.28, .0), (.09, -.14, -.12)], .075, 'jaw', .06, tendon=.6); S.muscle('cheek', [(.135, -.19, .10), (.112, -.20, .28), (.080, -.21, .46)], .045, 'head', .05, flat=.7, tendon=.5)
        S.blob('postorbital', (.122, .112, .14), (.032, .018, .10), 'head', .07, pitch=8, yaw=-6); S.blob('jugal', (.140, -.12, .22), (.028, .045, .12), 'head', .07, yaw=-14)
        S.line('nasal', [(.05, .02, .44), (.052, -.03, .58), (.062, -.085, .70), (.070, -.125, .80)], .009, .028)
        S.tube('mouth', [(0, -.225, .16, .075, .03, .06, 2.6), (0, -.235, .34, .066, .05, .06, 3), (0, -.245, .52, .050, .05, .05, 3), (0, -.262, .70, .070, .045, .05, 3), (0, -.280, .82, .090, .035, .05, 2.8), (0, -.288, .89, .074, .025, .04, 2.6)], None, .010, 'sub', cap=(.05, .025))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, .015, .12, .072, .05, .045, 2.6), (0, .015, .30, .066, .05, .060, 3), (0, .010, .48, .050, .05, .050, 3), (0, .0, .66, .068, .05, .042, 2.8), (0, -.012, .78, .066, .05, .034, 2.6)], None, .010, 'sub', cap=(.04, .025)); S.tube('tongue', [(0, -.045, .16, .045, .02, .03), (0, -.045, .42, .042, .02, .03), (0, -.045, .64, .045, .016, .02), (0, -.045, .72, .03, .01, .015)], 'jaw', .012)
        eyelids(S, (.130, .030, .180), .044, (.93, .10, .30), brow=.8, slit=.56, orbit=.72)
        S.blob('nostril', (.076, -.088, .665), (.022, .018, .062), None, .016, 'sub', pitch=20, yaw=10); S.line('nostril_rim', [(.070, -.045, .58), (.082, -.055, .66), (.10, -.10, .74), (.095, -.13, .72), (.082, -.115, .64), (.074, -.08, .58)], .006, .013)
        S.line('lip', [(.10, -.232, .36), (.08, -.232, .50), (.075, -.238, .62), (.098, -.252, .74), (.115, -.265, .84), (.10, -.275, .92), (.05, -.278, .97), (0, -.278, .985)], .007, .015, False)
        S.line('bill_edge', [(.080, -.19, .60), (.100, -.20, .71), (.122, -.225, .82), (.108, -.245, .92), (.05, -.25, .975), (0, -.25, .985)], -.005, .012, False)
        with S.at(JAW, OPEN): S.line('jaw_groove', [(.115, -.06, .10), (.095, -.055, .30), (.072, -.05, .50)], -.005, .015)

def arm(S):
    S.tube('uparm', [(*SH, .135, .20, .20), (.46, 1.40, 1.84, .115, .15, .15), (*EL, .085, .10, .11)], 'arm', .12, up=(0, 0, 1)); S.muscle('deltoid', [(.46, 1.88, 2.08), (.54, 1.52, 1.98), (.53, 1.20, 1.74)], .12, 'arm', .07, flat=.7); S.muscle('triceps', [(.48, 1.66, 1.70), (.53, 1.38, 1.60), (.51, 1.14, 1.56)], .11, 'arm', .06, flat=.75)
    S.tube('forearm', [(*EL, .085, .095, .11), (.485, .92, 1.75, .082, .09, .09), (*WR, .060, .062, .066)], 'arm', .05, up=(0, 0, 1)); S.muscle('extensor', [(.54, 1.12, 1.76), (.53, .90, 1.83), (.45, .60, 1.90)], .06, 'arm', .045, flat=.8)
    S.tube('palm', [(*WR, .062, .064, .068), (.43, .34, 1.885, .064, .056, .06), (.43, .20, 1.905, .076, .060, .064)], 'arm', .045, up=(0, 0, 1)); S.tube('finger', [(.43, .19, 1.905, .078, .062, .064), (.43, .11, 1.925, .088, .072, .068), (.43, .055, 1.935, .086, .072, .066)], 'finger', .03, up=(0, 0, 1), cap=(.04, .05))
    for x, z, a in ((.375, 1.965, -24), (.435, 1.985, 2), (.49, 1.962, 26)): hoof(S, (x, .07, z), (math.sin(math.radians(a)), 0, math.cos(math.radians(a))), .036, 'finger_l', .085)
    S.tube('pinky', [(.485, .24, 1.87, .028), (.515, .16, 1.86, .024), (.525, .10, 1.875, .018)], 'finger', .025)

def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, 2.25, -.15)); p = 'hips'
    for i, (y, z) in enumerate([(2.22, .30), (2.10, .85), (1.98, 1.40)], 1): b(f'spine{i}', p, (0, y, z)); p = f'spine{i}'
    chest = p; b('ribs', chest, (0, 1.85, 1.0))
    for i, (y, z) in enumerate([(1.92, 2.15), (2.12, 2.72), (2.42, 3.03), (2.70, 3.25)], 1): b(f'neck{i}', p, (0, y, z)); p = f'neck{i}'
    b('head', p, HEAD); R = rot(PITCH); b('jaw', 'head', np.array(HEAD) + R @ np.array(JAW)); b('throat', 'neck3', (0, 2.35, 3.15)); p = 'hips'; tz = [-.85, -1.4, -2.0, -2.6, -3.2, -3.8, -4.4, -4.95]
    for i, z in enumerate(tz, 1): b(f'tail{i}', p, (0, float(np.interp(z, [r[2] for r in BODY], [r[1] for r in BODY])), z)); p = f'tail{i}'
    b('thigh_l', 'hips', HIP); b('shin_l', 'thigh_l', KNEE); b('foot_l', 'shin_l', ANKLE)
    for n, q in TOES.items(): b(n + '_l', 'foot_l', q[0]); b(n + 'b_l', n + '_l', mix(np.array(q[0]), np.array(q[1]), .75)); K.chain(n, [n + '_l', n + 'b_l'], q[0], q[2], .02)
    b('uparm_l', chest, SH); b('forearm_l', 'uparm_l', EL); b('hand_l', 'forearm_l', WR); b('finger_l', 'hand_l', PALM); K.chain('finger', ['finger_l'], PALM, (.43, .0, 1.95), .03)
    K.chain('body', [f'tail{i}' for i in range(8, 0, -1)] + ['hips', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'neck3', 'neck4'], BODY[0][:3], HEAD, .08, .5)
    K.chain('head', ['head'], HEAD, (0, 2.7, 4.4), .035); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, 2.3, 4.2), .02); K.chain('leg', ['thigh_l', 'shin_l', 'foot_l'], HIP, BALL, .08, .28); K.chain('arm', ['uparm_l', 'forearm_l', 'hand_l'], SH, PALM, .06, .3)
    K.soft('ribs', (.45, 1.75, 1.0), (.75, .75, .95), .7, ['spine1', 'spine2', 'spine3']); K.soft('throat', (0, 2.28, 3.12), (.26, .34, .40), .7, ['neck2', 'neck3', 'neck4', 'neck1'])

TRIS = (24000, 5000)
KEEP_DENSE = True
DENSE = [((0, 2.9, 3.85), (.3, .5, .55), .85), ((.12, 2.95, 3.65), (.10, .10, .10), 1), ((0, 3.35, 2.95), (.2, .4, .7), .55), ((.43, .08, .2), (.35, .25, .4), .4), ((.43, .12, 1.93), (.2, .25, .2), .4)]
UV = [('tail', [f'tail{i}' for i in range(1, 9)], None), ('trunk', ['hips', 'spine1', 'spine2', 'spine3', 'ribs'], None), ('neck', ['neck1', 'neck2', 'neck3', 'neck4', 'throat'], None), ('head', ['head'], None, 1.6), ('jaw', ['jaw'], None, 1.3),
      ('leg', ['thigh_l', 'shin_l', 'foot_l'], (-1, 0, 0), 1., [HIP, KNEE, ANKLE, BALL]), ('arm', ['uparm_l', 'forearm_l', 'hand_l', 'finger_l'], (-1, 0, 0), 1., [SH, EL, WR, PALM])] + [(n, [n + '_l', n + 'b_l'], (0, -1, 0), 1., q) for n, q in TOES.items()]

def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up = T.up; N1 = F32([1, 1, 1]); head = T.region('head'); jaw = T.region('jaw'); w0 = T.skin; body = 1 - T.region('head', 'jaw', 'foot', 'toe*', 'hand', 'finger')
    n, n2 = T.noise(.8, 4), T.noise(3.0, 4, seed=2); warp = .55 * T.noise(.75, 3, seed=1); low = np.interp(z, [-5, -2, 0, 1.5, 2.5, 3.4], [2.05, 1.95, 1.65, 1.45, 1.75, 2.6])
    # tiger-like stripes: narrow, forked, dark on the back and fading out down the flank; thinner rings on the legs
    ph = z * 1.75 + warp + .22 * (y - 2) + .10 * T.noise(2.2, 3, seed=5); s1 = np.cos(2 * math.pi * ph); s2 = np.cos(2 * math.pi * (ph * 2 + .25)); pat = np.clip(step(.35, .82, s1 + .30 * n2) + .6 * step(.70, .95, s2 + .30 * n2) * step(.2, .8, up + n), 0, 1) * step(low - .25, low + .55, y + .25 * n) * body
    legs = T.region('thigh', 'shin', 'uparm', 'forearm'); ring = step(.45, .85, np.cos(2 * math.pi * (y * 2.9 + 1.5 * warp + 1.1 * z)) + .9 * n2) * legs * step(.35, .7, y) * step(2.2, 1.5, y) * step(.75, .2, up); pat = np.clip(np.maximum(pat, ring * .42) * .85, 0, 1)
    d = skin(T, '#5a3a24', '#a07a4c', '#ddcca4', pat, '#241812', scale=.020, wrinkle=1.0, feature=.45, mud='#6a5238', mud_height=.32, claw=('#1f1a17', '#5c5046'), iris=('#a8642a', '#3a1c08'), pupil=.30, slit=.3, rough=.66); c = d['color']; w = 1 - T.mouth; g = T.noise(7, 4, seed=8)
    q = (P - F32(HEAD)) @ F32(rot(PITCH)); q[:, 0] = np.abs(q[:, 0]); hz, hy = q[:, 2], q[:, 1]
    # head: dark crown and eye stripe, pale cheeks, slate bill of keratin; crest in display colours: blue-grey, brick, cream rings, black tip
    c[:] = mix(c, rgb('#3a2519') * (1 + .4 * g)[:, None], step(-.02, .10, hy - np.interp(hz, [-.1, .2, .5, .8], [.02, .06, -.03, -.14])) * head * .7 * w0); ch = step(.0, -.14, hy - np.interp(hz, [0, .5], [.02, -.04])) * np.clip(head + jaw, 0, 1) * step(.62, .45, hz); c[:] = mix(c, rgb('#cfb98d') * (1 + .3 * g)[:, None], ch * .75 * w0)
    line = step(.032, .008, np.abs(hy - np.interp(hz, [-.2, .17, .5, .75], [.10, .028, -.08, -.16])) + .012 * n2) * head * step(.55, .4, hz); c[:] = mix(c, rgb('#17110e'), line * .8 * w0)
    bill = step(.66, .74, hz + .02 * g) * np.clip(head + jaw * step(.1, .2, hz), 0, 1); c[:] = mix(c, mix(np.tile(rgb('#4a443c'), (len(z), 1)), rgb('#8a7a5c'), step(-.3, .6, g)) * (1 + .25 * T.noise(30, 3, stretch=(1, 1, .2)))[:, None], bill * .9 * w * w0); d['rough'] = mix(d['rough'], .40, bill * w * w0); d['height'] = d['height'] * (1 - .8 * bill)
    cu = np.interp(hz, [-1.2, .35], [1, 0]); crest = step(.01, .05, hy - np.interp(hz, [-1.1, -.4, -.1, .1, .3, .5], [.2, .16, .13, .14, .06, -.02])) * head * step(.42, .30, hz); a = cu + .05 * n2 + .03 * T.noise(14, 3)
    cc = mix(mix(np.tile(rgb('#4d5a5e'), (len(z), 1)), rgb('#8c4028'), step(.18, .42, a)), rgb('#1f1917'), step(.80, .90, a)); cc = mix(cc, rgb('#dcc79a'), step(.06, .015, np.abs(a - .60)) * .7 + step(.03, .008, np.abs(a - .74)) * .4); cc = mix(cc, rgb('#3a2018'), step(.03, .0, hy - np.interp(hz, [-1.1, -.4, .1, .3], [.33, .27, .16, .09])) * .5); c[:] = mix(c, cc * (1 + .35 * g)[:, None], crest * .88 * w0)
    thr = T.region('throat', 'neck3', 'neck4') * step(.1, -.5, up); c[:] = mix(c, rgb('#b06a3c') * (1 + .3 * g)[:, None], thr * .45 * w0)
    c[:] = mix(c, c * .15, step(.008, -.003, T.dist('nostril', False)) * w0); d['height'] *= (1 - .35 * head) * step(-.007, .025, T.dist('almond', False)); fr = step(.02, .05, y - back_y(z)) * step(.05, .02, x) * step(2.6, 2.4, z); c[:] = mix(c, rgb('#2a1a12') * (1 + .4 * g)[:, None], fr * .7 * w0)
    return d

def base(p): p.rot('jaw', JAW_SHUT)

def clips(A):
    A.leg('leg', ['thigh', 'shin', 'foot'], ['toe2', 'toe3', 'toe4'], BALL, (.44, .05, .40)); A.leg('arm', ['uparm', 'forearm', 'hand'], ['finger'], PALM, (.43, .04, 1.99)); tail = [f'tail{i}' for i in range(1, 9)]; neck = ['neck1', 'neck2', 'neck3', 'neck4']; spine = ['spine1', 'spine2', 'spine3']; body = dict(spine=spine, neck=neck, tail=tail, base=base)
    def idle(p, t):
        """Browses: head goes down to the ferns, chews, comes up and looks around."""
        base(p); s = wave(t, .1); b = wave(t, 0, 2); eat = pulse(t, .10, .26, .50, .68); look = 22 * (pulse(t, .68, .76, .82, .90) - pulse(t, .84, .92, .96, 1.)); p.move('hips', .035 * s, -.02 + .008 * b - .05 * eat, 0); p.rot('hips', .3 * b + 2 * eat, .8 * s, 1.2 * s); p.scale('ribs', 1 + .025 * b, 1 + .016 * b, 1)
        p.steady([*spine, *neck, 'head'], .8 * (1 - eat)); p.rot('neck1', 20 * eat, look * .2); p.rot('neck2', 24 * eat, look * .25); p.rot('neck3', 12 * eat, look * .25); p.rot('neck4', -8 * eat, look * .15); p.rot('head', -8 * eat, look * .35, 5 * wave(t, 0, 5) * eat); p.rot('jaw', 1 + 5 * (.5 + .5 * wave(t, 0, 9)) * pulse(t, .24, .28, .70, .78))
        for i, n in enumerate(tail): p.rot(n, .3 * b, 2.4 * wave(t, .1 + .07 * i), .3 * s)
        A.stand(p)
    def call(p, t):
        base(p); up = pulse(t, .02, .22, .28, .42); out = pulse(t, .24, .42, .78, .98); v = math.sin(2 * math.pi * 6 * t) * pulse(t, .40, .48, .70, .80); p.move('hips', 0, -.03 * up, -.05 * up); p.rot('hips', 1.5 * up - 3 * out); p.move('hips', 0, 0, 0); p.scale('ribs', 1 + .07 * up - .02 * out, 1 + .05 * up, 1); p.scale('throat', 1 + .05 * up + .16 * out + .03 * v)
        p.spread(spine, -2 * out); p.spread(neck, 16 * up - 26 * out, 1.5 * v); p.rot('head', 8 * up - 16 * out, 0, 2 * v); p.rot('jaw', 16 * out + 1.5 * v)
        for i, n in enumerate(tail): p.rot(n, -.8 * out, 1.0 * v * i / 8 + 1.5 * out * math.sin(i * .7 + 6 * t))
        A.stand(p)
    def tucked(p): base(p); p.both('uparm', 46, 0, -6); p.both('forearm', -62); p.both('hand', 40); p.both('finger', 24)
    walk, A.meta['walkSpeed'] = gait(A, 1.45, .66, 1.12, .20, dict(leg_l=0, leg_r=.5, arm_l=.25, arm_r=.75), bob=.015, sway=.05, roll=1.8, yaw=3, pitch=.8, tail_yaw=16, tail_lag=.06, neck_nod=4, drop=.06, narrow=.10, per_leg=dict(arm=dict(lift=.15, heel=(-6, 30), fold=50, narrow=.08)), **body)
    run, A.meta['runSpeed'] = gait(A, .56, .32, 2.40, .58, dict(leg_l=0, leg_r=.5), bob=-.10, sway=.05, roll=2.6, yaw=5, pitch=2.4, tail_yaw=14, tail_lag=.06, neck_nod=5, drop=.20, narrow=.18, lean=-9, jaw=4, heel=(-6, 42), **{**body, 'base': tucked})
    return dict(idle=(8.0, 80, idle), walk=(1.45, 28, walk), run=(.56, 24, run), call=(3.0, 48, call))
