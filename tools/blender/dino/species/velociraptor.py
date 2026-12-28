"""Velociraptor mongoliensis, 2.0 m, turkey-sized and fully feathered: pennaceous arm wings and tail frond, shaggy coat, sickle claw carried off the ground.
Sculpted five times life size (SCALE = .2); every length below is in units of 0.2 m."""
from lib import *

SCALE = .2
META = dict(length=2.0, height=.82, gait='biped')
VOXEL, VOXEL1, DETAIL = .0105, .020, .20
FACE = ((0, 3.72, 3.0), .78)
HEAD, PITCH, OPEN, JAW, JAW_SHUT = (0, 3.72, 2.46), 8, 22, (0, -.150, .0), -23.5
HIP, KNEE, ANKLE, BALL = (.27, 2.44, -.10), (.40, 1.72, .60), (.32, .78, -.20), (.32, .13, -.02)
TOES = dict(toe3=[(.32, .12, .04), (.33, .085, .32), (.335, .07, .55)], toe4=[(.40, .115, .02), (.47, .08, .27), (.51, .065, .46)])
TOE2 = [(.245, .17, .03), (.230, .275, .17), (.222, .285, .30)]
SH, EL, WR = (.28, 2.30, 1.50), (.44, 1.76, 1.10), (.47, 1.90, 1.72)
FING = dict(fing1=[(.43, 1.86, 1.80), (.40, 1.72, 1.94)], fing2=[(.47, 1.86, 1.84), (.47, 1.64, 2.10), (.47, 1.50, 2.20)], fing3=[(.50, 1.86, 1.80), (.52, 1.66, 2.00), (.52, 1.56, 2.07)])
BODY = [(0, 2.64, -5.25, .012, .012, .012), (0, 2.62, -4.6, .030, .032, .032), (0, 2.58, -3.4, .055, .06, .06), (0, 2.54, -2.2, .10, .11, .13), (0, 2.50, -1.2, .18, .19, .25, 2.1, .1), (0, 2.48, -.55, .26, .27, .39, 2.1, .1), (0, 2.46, .0, .30, .29, .44, 2.1, .1),
        (0, 2.42, .6, .345, .30, .47, 2.1, .1), (0, 2.43, 1.15, .335, .30, .45, 2.1, .1), (0, 2.54, 1.60, .27, .28, .38, 2.05), (0, 2.78, 1.88, .200, .24, .29), (0, 3.09, 2.03, .162, .20, .225), (0, 3.40, 2.14, .138, .170, .180), (0, 3.62, 2.29, .122, .142, .150), (0, 3.70, 2.43, .108, .110, .130)]
lin = lambda h: (rgb(h) if isinstance(h, str) else np.asarray(h)) ** 2.2

def sculpt(S):
    S.tube('body', BODY, 'body')
    S.blob('ilium', (.17, 2.62, -.02), (.10, .14, .46), 'body', .12); S.tube('epaxial', [(.0, 2.60, -3.6, .02), (.05, 2.60, -1.7, .05), (.09, 2.70, -.5, .08), (.10, 2.70, .6, .09), (.10, 2.74, 1.4, .08), (.08, 2.98, 1.80, .06)], 'body', .06)
    S.muscle('scapula', [(.28, 2.30, 1.56), (.33, 2.52, 1.30), (.30, 2.64, .86)], .07, 'body', .08, flat=.6, tendon=.5); S.blob('pectoral', (.10, 2.16, 1.36), (.22, .20, .34), 'body', .14, pitch=20); S.blob('gut', (0, 2.12, .66), (.24, .20, .46), 'body', .16)
    S.muscle('cfl', [(.0, 2.52, -2.6), (.10, 2.44, -1.4), (.20, 2.36, -.30)], .14, 'body', .06, flat=.6, belly=.75, tendon=.1); S.muscle('ischium', [(.05, 2.24, -.15), (.04, 2.04, -.45)], .09, 'body', .1, flat=.7)
    S.muscle('throat', [(.03, 2.36, 1.84), (.04, 2.78, 2.12), (.03, 3.20, 2.30), (.03, 3.50, 2.44)], .07, 'body', .07, tendon=.6)
    theropod_leg(S, HIP, KNEE, ANKLE, BALL, .56, TOES, tw=.056, claw=1.15, pad=.036)
    a, b, c = map(np.array, TOE2); S.tube('toe2', [(*a, .058, .055), (*b, .050, .055), (*c, .050, .058)], 'toe2', .035)                    # sickle claw: hyperextended second toe
    S.horn([(*(c + (0, -.005, -.01)), .046, .062, .060), (*(c + (-.004, .055, .075)), .040, .056, .050), (*(c + (-.006, .070, .165)), .030, .046, .040), (*(c + (-.006, .030, .245)), .020, .032, .028), (*(c + (-.004, -.055, .285)), .010, .016, .014), (*(c + (0, -.130, .275)), .002, .002, .002)], CLAW, 'toe2b_l', up=(0, 1, 0), seg=10, rings=10)
    S.tube('hallux', [(.25, .34, -.10, .035), (.20, .24, -.12, .030), (.18, .19, -.07, .024)], 'leg', .03); S.horn([(.18, .19, -.065, .021), (.175, .15, -.02, .014), (.172, .10, .0, .002)], CLAW, 'foot_l', seg=6)
    head(S); arm(S); plumage(S)

def head(S):
    with S.at(HEAD, PITCH):
        S.tube('skull', [(0, .0, -.08, .085, .085, .11, 2.2), (0, .01, .04, .140, .125, .175, 2.3), (0, .01, .18, .152, .128, .195, 2.4, .1), (0, -.005, .32, .116, .108, .165, 2.4, .2), (0, -.030, .46, .080, .080, .125, 2.4, .2), (0, -.050, .64, .062, .056, .092, 2.4, .15), (0, -.048, .82, .055, .052, .084, 2.4, .1), (0, -.040, .96, .048, .048, .078, 2.3), (0, -.036, 1.03, .036, .036, .060, 2.2)], 'head', .05, cap=(.05, .035))
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.035, -.07, .070, .05, .05, 2.3), (0, -.055, .06, .112, .055, .080, 2.4), (0, -.045, .28, .086, .044, .056, 2.5), (0, -.034, .52, .056, .034, .040, 2.5), (0, -.018, .76, .046, .031, .035, 2.4), (0, -.002, .90, .040, .028, .032, 2.3), (0, .006, .970, .028, .022, .024, 2.2)], 'jaw', .02, cap=(.04, .025))
        S.muscle('adductor', [(.120, .0, .03), (.128, -.14, .07), (.105, -.27, .09)], .055, 'head', .05, flat=.62, tendon=.6); S.muscle('pterygoid', [(.07, -.28, .12), (.08, -.20, .0), (.07, -.10, -.10)], .055, 'jaw', .05, tendon=.6)
        S.blob('lacrimal', (.092, .088, .330), (.026, .014, .090), 'head', .07, pitch=10, yaw=-16); S.blob('jugal', (.118, -.095, .26), (.022, .030, .12), 'head', .06, yaw=-16)
        S.blob('fossa', (.100, -.02, .46), (.035, .038, .085), None, .035, 'sub', yaw=-12, pitch=6); S.blob('fossa2', (.076, -.045, .62), (.022, .020, .045), None, .02, 'sub'); S.line('nasal', [(.05, .06, .42), (.042, .015, .60), (.036, .0, .80), (.028, .005, .94)], .006, .022)
        S.tube('mouth', [(0, -.178, .13, .085, .03, .05, 2.6), (0, -.178, .30, .072, .05, .06, 3), (0, -.172, .50, .046, .05, .05, 3), (0, -.158, .72, .034, .042, .05, 3), (0, -.146, .88, .030, .036, .045, 2.8), (0, -.138, .965, .024, .028, .04, 2.6)], None, .008, 'sub', cap=(.04, .02))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, .014, .10, .072, .045, .040, 2.6), (0, .014, .26, .062, .045, .054, 3), (0, .014, .50, .035, .045, .046, 3), (0, .026, .74, .026, .045, .038, 2.8), (0, .040, .88, .022, .04, .032, 2.6)], None, .008, 'sub', cap=(.04, .02)); S.tube('tongue', [(0, -.032, .12, .036, .016, .02), (0, -.028, .40, .032, .014, .02), (0, -.022, .66, .018, .010, .014), (0, -.018, .78, .008, .006, .01)], 'jaw', .010)
        eyelids(S, (.108, .040, .215), .056, (.88, .10, .46), brow=.7, slit=.62, orbit=.72)
        S.blob('nostril', (.044, -.022, .90), (.014, .013, .038), None, .010, 'sub', pitch=0, yaw=8)
        S.line('lip', [(.125, -.172, .20), (.098, -.172, .36), (.070, -.166, .54), (.058, -.152, .74), (.052, -.138, .92), (.030, -.118, 1.045), (0, -.112, 1.062)], .006, .012, False)
        with S.at(JAW, OPEN): S.line('jaw_groove', [(.104, -.045, .10), (.084, -.042, .28), (.056, -.034, .52), (.047, -.030, .76)], -.004, .012)
        for i, z in enumerate(np.linspace(.985, .30, 15)):
            l = (.025 + .009 * math.sin(i * 2.3)) * (1 if 2 < i < 11 else .8); x = -.005 + float(np.interp(z, [.3, .5, .72, .9, .985], [.088, .060, .046, .041, .026])); y = float(np.interp(z, [.3, .72, .985], [-.170, -.142, -.110])); r = .006 + .11 * l; S.horn([(x, y + .006, z, r * .7, r), (x, y - l * .55, z - .006, r * .5, r * .72), (x, y - l, z - .030, .0015, .0015)], TOOTH, 'head', up=(0, 0, 1), seg=5, rings=3)
        with S.at(JAW, OPEN):
            for i, z in enumerate(np.linspace(.925, .28, 14)): l = .028 + .009 * math.sin(i * 2.9); x = -.004 + float(np.interp(z, [.28, .52, .76, .925], [.072, .043, .034, .024])); r = .006 + .11 * l; y = float(np.interp(z, [.5, .76, .925], [0, .010, .030])); S.horn([(x, y - .012, z, r * .7, r), (x, y + l * .55, z - .004, r * .5, r * .72), (x, y + l, z - .022, .0015, .0015)], TOOTH, 'jaw', up=(0, 0, 1), seg=5, rings=3)

def arm(S):
    S.tube('uparm', [(*SH, .085, .12, .12), (.37, 2.02, 1.30, .070, .09, .09), (*EL, .052, .062, .066)], 'arm', .08, up=(0, 0, 1)); S.tube('forearm', [(*EL, .052, .056, .064), (.465, 1.82, 1.38, .050, .056, .054), (*WR, .036, .040, .042)], 'arm', .04, up=(0, 1, 0)); S.tube('palm', [(*WR, .036, .044, .05), (.472, 1.86, 1.84, .042, .050, .055)], 'arm', .03, up=(0, 0, 1))
    for (n, p), w in zip(FING.items(), (.026, .026, .021)):
        p = np.array(p); S.tube(n, [(*q, w * k) for q, k in zip(p, (1.1, 1, .9))], 'arm', .02); d = unit(p[-1] - p[-2]); e = p[-1]; o = V3(0, .02, .10); S.horn([(*(e - d * .02), w * .8, w * 1.1, w * 1.1), (*(e + d * .08 + o * .45), w * .55, w * .95, w * .9), (*(e + d * .16 + o * .15), w * .3, w * .5, w * .45), (*(e + d * .21 - o * .45), .002, .002, .002)], CLAW, 'hand_l', up=(0, 0, 1), seg=7, rings=6)

# ---------------------------------------------------------------- plumage
def coat(P, N):
    """Large-scale plumage colour (sRGB) at points of the body: used for the skin below and as the tint of the tufts on it, so both always agree."""
    P, N = F32(P), F32(N); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; C = lambda h: np.tile(rgb(h), (len(P), 1)); n = fbm(P * 1.6, 3); n2 = fbm(P * 5 + 9, 3)
    ax = np.interp(z, [b[2] for b in BODY], [b[1] for b in BODY]); v = mix((y - ax) / np.interp(z, [-5.3, -1.5, 0, 1.6], [.06, .16, .40, .36]), N[:, 2] * -.75 + N[:, 1] * .4, step(1.45, 1.95, z)) + .30 * n     # 1 back .. -1 belly
    c = mix(mix(C('#b7a685'), C('#94704f'), step(-.85, .05, v)), C('#5c4330'), step(.0, 1., v))
    bars = np.sin(2 * math.pi * (z * 2.1 + .5 * n + .35 * np.abs(v))) + .7 * n2; c = mix(c, C('#3a2a20'), step(-.2, .9, bars) * step(-.25, .55, v) * step(1.9, 1.4, z) * .55)
    leg = step(.10, .22, x) * step(1.15, .85, z) * step(-1.2, -.7, z) * step(2.75, 2.35, y); c = mix(c, C('#866747'), leg * .75); c = mix(c, C('#4a3a2e'), step(1.15, .85, y) * .7)
    # neck and head: russet nape, pale throat, black mask through the eye
    q = (P - F32(HEAD)) @ F32(rot(PITCH)); q[:, 0] = np.abs(q[:, 0]); neck = step(1.65, 1.95, z) * step(2.7, 3.0, y); nape = step(-.2, .45, v); c = mix(c, mix(C('#a59474'), C('#643a24'), nape), neck * .85); hd = step(-.12, .02, q[:, 2]) * step(3.3, 3.5, y)
    c = mix(c, mix(C('#ab9b7b'), C('#54301e'), step(-.02, .07, q[:, 1] + .02 * n2)), hd); mask = step(.075, .035, np.abs(q[:, 1] - np.interp(q[:, 2], [-.15, .2, .5, 1], [.03, .03, -.02, -.04])) + .015 * n2) * hd; return mix(c, C('#17120f'), mask * .92)

def plumage(S):
    r = np.random.default_rng(11); K = lambda h, k=1.: lin(h) * k * 1.25; out0, out1 = [], []
    def quill(p, d, n, l, w, var, c, **k): out0.append(dict(p=p, d=d, n=n, l=l * r.uniform(.95, 1.05), w=w, var=var, c=np.array(c) * r.uniform(.85, 1.15), c2=np.array(k.pop('c2', c)) * r.uniform(.85, 1.15), **k))
    e, w, f = np.array(EL), np.array(WR), np.array(FING['fing2'][-1])
    # wing: secondaries on the ulna, primaries on the second finger, in three overlapping rows; folded they lie back along the flank
    for row, (L, W, x0, tone) in enumerate(((1.0, .20, .030, '#4a3426'), (.56, .17, .052, '#6d4a30'), (.32, .14, .068, '#83603f'))):
        for i, t in enumerate(np.linspace(.06, 1, 11 - row)):
            p = mix(e, w, t) + V3(x0, .0, -.02); d = V3(.10 + .08 * t, mix(-.10, -.34, t), -1); quill(p, d, (1, .12, .10), L * mix(.80, 1.12, t), W, r.integers(0, 3) if row < 2 else 3, K(tone, .8), c2=K(tone, 1.2), curve=-.05, bone='forearm_l')
        for i, t in enumerate(np.linspace(.08, 1, 10 - row)):
            p = mix(w, f, t * .92) + V3(x0 - .005, .01, -.01); d = V3(.17 - .06 * t, mix(-.38, -.92, t), -1); quill(p, d, (1, .15, .10), L * mix(1.18, .66, t ** 1.6), W * .92, r.integers(0, 3) if row < 2 else 3, K(tone, .7), c2=K(tone, 1.1), curve=-.05, bone='hand_l')
    # tail frond: pairs of vanes from mid-tail, longer and more swept to the tip, over a row of coverts
    for row, (k, W, dy) in enumerate(((1., .21, .0), (.5, .17, .035))):
        for i, t in enumerate(np.linspace(0, 1, 23)):
            z = mix(-2.1, -5.2, t); y = float(np.interp(z, [b[2] for b in BODY], [b[1] for b in BODY])); a = math.radians(mix(48, 13, t ** 1.4) + r.uniform(-3, 3)); quill((.02, y + dy, z), (math.sin(a), .02, -math.cos(a)), (-.12, 1, 0), k * mix(.42, 1.05, t ** .8), W, r.integers(0, 3), K('#5a3d2a' if row == 0 else '#7c5234', .85), c2=K('#3b281d' if row == 0 else '#7c5234', 1.), curve=-.04, bone=f'tail{int(np.clip(np.searchsorted([-c for c in TZ], -z), 1, 8))}_')
    for c in out0:
        if c.get('bone', '').endswith('_') and c['bone'].startswith('tail'): c['bone'] = c['bone'][:-1]
    # crest: erectile feathers over crown and nape
    with S.at(HEAD, PITCH):
        for i in range(13): t = i / 12; z = mix(.26, -.12, t); x = .016 + .055 * abs(math.sin(i * 1.9)); p = S.pt((x, .118 - .05 * x / .07 - .06 * t * t, z)); R = rot(PITCH); quill(p, R @ V3(.12 + x * 2.2, .62 + .25 * t, -1), R @ V3(.25 + x * 3, 1, .55), mix(.13, .25, math.sin(t * 2.6)), .060, 4 if i % 3 else 6, K('#6e4024', 1.), c2=K('#2a1712', 1.), curve=-.12, bone='head')
    feathers(S, out0, lod=0, segs=4); out1 = [dict(c, w=c['w'] * 1.5) for i, c in enumerate(out0) if i % 2 == 0]; feathers(S, out1, lod=1, segs=1)
    # coat
    def flow(p):
        x, y, z = p
        if y < 2.3 and z < 1.0 and x > .12: k = float(step(2.3, 1.7, y)); return V3(.05, -.35 - .9 * k, -1 + .55 * k)
        if z > 1.62 and y > 2.35: return V3(0, -1, -.75) if y < 3.55 else V3(.05, -.35, -1)
        if x > .36 and z > .95: return V3(0, -.45, -1)
        return V3(0, -.16, -1)
    def size(P):
        P = np.atleast_2d(P); q = (P - np.array(HEAD)) @ rot(PITCH); s = np.full(len(P), .040); s = np.where(P[:, 2] < -1.6, .038, s); s = np.where((P[:, 1] > 3.0), .036, s); s = np.where((P[:, 1] > 3.45) & (q[:, 2] > -.1), .031, s); return np.where((P[:, 1] < 1.5) & (P[:, 2] < 1.0), .038, s)
    def keep(P, N):
        q = (P - np.array(HEAD)) @ rot(PITCH); on_head = (P[:, 1] > 3.35) & (q[:, 2] > .0); ey = np.linalg.norm(q - (.12, .04, .22), axis=1) < .135; ok = np.where(on_head, (q[:, 2] < .40 - .25 * np.clip(-q[:, 1], 0, 1)) & ~ey & (q[:, 1] > -.17), True)
        hand = (P[:, 2] > 1.62) & (P[:, 1] < 2.12) & (P[:, 0] > .33); shank = (P[:, 1] < 1.02) & (P[:, 2] < .9); return ok & ~hand & ~shank & ~((P[:, 2] < -4.9)) & (S_jaw.eval(P, 'jaw') > .03)
    S_jaw = Sculpt(); S_jaw.__dict__.update({**S.__dict__}); S_jaw.done()
    def card(p, n, r):
        s = float(size(p)[0]) / .040; d = flow(p) + r.normal(0, .10, 3); d = unit(d - n * (d @ n)); q = (p - np.array(HEAD)) @ rot(PITCH); hd = p[1] > 3.45; l = s * r.uniform(.24, .33) * (.70 if hd else 1.); lift = r.uniform(.03, .10)
        c = lin(coat(p[None], n[None])[0]) * r.uniform(.96, 1.04) * 1.12; return dict(p=p - n * .003 * s, d=unit(d + n * lift), n=unit(n - d * lift), l=l, w=s * r.uniform(.095, .135), var=int(r.choice([4, 7, 7, 7])), c=c * .94, c2=c * 1.03, curve=-.12, N=n)
    feathers(S, tufts(S, size, card, keep, h=.045, tries=7), lod=0, segs=1, sides=1)

TZ = [-.75, -1.3, -1.9, -2.5, -3.1, -3.7, -4.3, -4.85]
def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, 2.45, -.10)); p = 'hips'
    for i, (y, z) in enumerate([(2.44, .30), (2.42, .75), (2.44, 1.15)], 1): b(f'spine{i}', p, (0, y, z)); p = f'spine{i}'
    chest = p; b('ribs', chest, (0, 2.32, .85))
    for i, (y, z) in enumerate([(2.62, 1.66), (2.92, 1.96), (3.22, 2.09), (3.52, 2.21)], 1): b(f'neck{i}', p, (0, y, z)); p = f'neck{i}'
    b('head', p, HEAD); R = rot(PITCH); b('jaw', 'head', np.array(HEAD) + R @ np.array(JAW)); b('throat', 'neck3', (0, 3.2, 2.28)); p = 'hips'
    for i, z in enumerate(TZ, 1): b(f'tail{i}', p, (0, float(np.interp(z, [r[2] for r in BODY], [r[1] for r in BODY])), z)); p = f'tail{i}'
    b('thigh_l', 'hips', HIP); b('shin_l', 'thigh_l', KNEE); b('foot_l', 'shin_l', ANKLE)
    for n, q in {**TOES, 'toe2': TOE2}.items(): b(n + '_l', 'foot_l', q[0]); b(n + 'b_l', n + '_l', mix(np.array(q[0]), np.array(q[1]), .75)); K.chain(n, [n + '_l', n + 'b_l'], q[0], q[2], .016)
    b('uparm_l', chest, SH); b('forearm_l', 'uparm_l', EL); b('hand_l', 'forearm_l', WR)
    K.chain('body', [f'tail{i}' for i in range(8, 0, -1)] + ['hips', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'neck3', 'neck4'], BODY[0][:3], HEAD, .05, .5)
    K.chain('head', ['head'], HEAD, (0, 3.6, 3.6), .035); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, 3.2, 3.4), .016); K.chain('leg', ['thigh_l', 'shin_l', 'foot_l'], HIP, BALL, .05, .28); K.chain('arm', ['uparm_l', 'forearm_l', 'hand_l'], SH, (.47, 1.4, 2.25), .04, .3)
    K.soft('ribs', (.22, 2.28, .85), (.42, .42, .60), .7, ['spine1', 'spine2', 'spine3']); K.soft('throat', (0, 3.15, 2.27), (.18, .26, .22), .7, ['neck2', 'neck3', 'neck4', 'neck1'])

TRIS, BODY_MIN = (29500, 5600), .36
KEEP_DENSE = True
DENSE = [((0, 3.66, 3.0), (.22, .36, .62), .9), ((.11, 3.76, 2.68), (.10, .10, .12), 1), ((.36, .2, .2), (.25, .28, .45), .5), ((.46, 1.7, 1.95), (.14, .3, .3), .5)]
UV = [('tail', [f'tail{i}' for i in range(1, 9)], None, .7), ('trunk', ['hips', 'spine1', 'spine2', 'spine3', 'ribs'], None, .7), ('neck', ['neck1', 'neck2', 'neck3', 'neck4', 'throat'], None, .7), ('head', ['head'], None, 1.7), ('jaw', ['jaw'], None, 1.5),
      ('leg', ['thigh_l', 'shin_l', 'foot_l'], (-1, 0, 0), .9, [HIP, KNEE, ANKLE, BALL]), ('arm', ['uparm_l', 'forearm_l', 'hand_l'], (-1, 0, 0), .9, [SH, EL, WR])] + [(n, [n + '_l', n + 'b_l'], (0, -1, 0), 1.2, q) for n, q in {**TOES, 'toe2': TOE2}.items()]

def paint(T):
    d = skin(T, '#4a3a30', '#8c7460', '#b9a58c', scale=.020, wrinkle=1., feature=.3, mud='#6b563f', mud_height=.16, claw=('#15110f', '#4a3d33'), iris=('#d9902a', '#7a3208'), pupil=.27, rough=.60); c = d['color']; P = T.P
    fz = coat(P, T.N); k = .5 * T.noise(11, 4, stretch=(1.6, 1.6, .22), seed=3) + .7 * T.noise(34, 3, stretch=(1.4, 1.4, .14)); q = (P - F32(HEAD)) @ F32(rot(PITCH)); q[:, 0] = np.abs(q[:, 0]); y = P[:, 1]; head = T.region('head', 'jaw')
    bare = np.clip(step(.40, .52, q[:, 2] + .03 * k) * head + step(1.04, .86, y + .05 * k) * (P[:, 2] < 1) + T.region('hand') * step(1.95, 1.78, y), 0, 1); f = (1 - bare) * T.skin * (1 - T.mouth)      # scaly: snout, shanks, feet, fingers
    c[:] = mix(c, fz * (.84 + .22 * k)[:, None], f)                # as light as the tufts, or they stand out as patches
    d['height'] = mix(d['height'], .014 * k, f); d['rough'] = mix(d['rough'], .82, f)
    c[:] = mix(c, c * F32([.62, .56, .52]), np.clip(step(1.10, .9, y) * (P[:, 2] < 1) + T.region('hand', 'forearm') * .8, 0, 1) * T.skin)        # horn-brown shanks, toes and hands
    # snout: greyish skin, dark ridge, faint blue-grey flush round the eye
    sn = step(.40, .52, q[:, 2]) * head * T.skin * (1 - T.mouth); c[:] = mix(c, mix(np.tile(rgb('#a08e7c'), (len(P), 1)), rgb('#2e2724'), step(-.03, .02, q[:, 1] - np.interp(q[:, 2], [.4, .7, 1.05], [.02, -.035, -.02]) + .02 * k)) * (1 + .3 * T.noise(16, 3))[:, None], sn * .8)
    ring = step(.105, .07, np.linalg.norm(q - F32([.12, .04, .215]), axis=1)) * T.skin * head; c[:] = mix(c, rgb('#3e4a50') * (1 + .4 * T.noise(30, 3))[:, None], ring * .75); c[:] = mix(c, c * .15, step(.006, -.002, T.dist('nostril', False)) * T.skin); d['height'] *= step(-.006, .022, T.dist('almond', False))
    return feather_paint(T, d)

def base(p): p.rot('jaw', JAW_SHUT); p.both('uparm', 4)

def clips(A):
    A.leg('leg', ['thigh', 'shin', 'foot'], ['toe3', 'toe4', 'toe2'], BALL, (.34, .04, .50)); tail = [f'tail{i}' for i in range(1, 9)]; neck = ['neck1', 'neck2', 'neck3', 'neck4']; spine = ['spine1', 'spine2', 'spine3']; body = dict(spine=spine, neck=neck, tail=tail, base=base)
    snap = lambda t, a, b, c, d: pulse(t, a, a + (b - a) * .4, c, c + (d - c) * .4)      # bird-like: the head jumps from one fixation to the next
    def idle(p, t):
        base(p); b = wave(t, 0, 3); s = wave(t, .1); yaw = 38 * snap(t, .08, .13, .30, .35) - 30 * snap(t, .40, .45, .58, .63) + 14 * snap(t, .72, .77, .90, .95); tilt = 16 * snap(t, .16, .20, .28, .33) - 14 * snap(t, .46, .50, .56, .61); crouch = snap(t, .66, .74, .92, .99)
        p.move('hips', .03 * s, -.03 + .008 * b - .12 * crouch, 0); p.rot('hips', .4 * b + 3 * crouch, 1.5 * s, 1.2 * s); p.scale('ribs', 1 + .03 * b, 1 + .02 * b, 1); p.steady([*spine, *neck, 'head'], .85); p.spread(neck, 14 * crouch, yaw * .45); p.rot('head', -4 * crouch, yaw * .55, tilt); p.rot('jaw', 1.5 + 1.5 * wave(t, .2, 3) + 6 * snap(t, .48, .52, .55, .60))
        flick = snap(t, .34, .37, .41, .47); p.both('uparm', 3 * wave(t, .2, 2) - 10 * flick, 0, 12 * flick); p.both('forearm', 8 * flick, 14 * flick); p.both('hand', 5 * flick, 0, 0)
        p.rot('tail1', -2 + 1.5 * wave(t, .3) - 4 * crouch, 5 * wave(t, .15)); p.rot('tail2', 0, 3 * wave(t, .22)); [p.rot(x, 0, 1.0 * wave(t, .28 + .02 * i)) for i, x in enumerate(tail[2:])]; A.stand(p)
    def call(p, t):
        """Threat display: rears, throws the wings open, crest up, head thrown forward."""
        base(p); up = pulse(t, .02, .16, .24, .34); out = pulse(t, .20, .34, .78, .97); v = math.sin(2 * math.pi * 11 * t) * pulse(t, .30, .38, .70, .80); p.move('hips', 0, -.10 * up - .06 * out, -.05 * up + .06 * out); p.rot('hips', 4 * up - 10 * out, 0, .8 * v); p.scale('ribs', 1 + .05 * up - .03 * out + .02 * v, 1 + .04 * up); p.scale('throat', 1 + .18 * out + .05 * v)
        p.spread(spine, 3 * up - 6 * out); p.spread(neck, 18 * up - 8 * out, 2 * v); p.rot('head', 2 * up + 4 * out, 0, 3 * v); p.rot('jaw', 40 * out + 3 * v)
        for k, g in (('_l', 1), ('_r', -1)): p.rot('uparm' + k, -34 * out, 18 * g * out, (58 + 7 * v) * g * out); p.rot('forearm' + k, -10 * out, 46 * g * out, 12 * g * out); p.rot('hand' + k, -30 * out, 16 * g * out, 0)
        p.rot('tail1', -8 * out, 2 * v); p.rot('tail2', -6 * out); A.stand(p)
    def winged(g, a, z):
        def fn(p, t): g(p, t); w = math.cos(2 * math.pi * t); b = math.cos(4 * math.pi * t); [(p.rot('uparm' + k, a * w * q + 8, 0, (z + 5 * b) * q), p.rot('forearm' + k, -a * .5 * w * q, z * .6 * q), p.rot('hand' + k, 4 * b)) for k, q in (('_l', 1), ('_r', -1))]
        return fn
    walk, A.meta['walkSpeed'] = gait(A, .74, .62, 1.45, .30, dict(leg_l=0, leg_r=.5), bob=.035, sway=.045, roll=2., yaw=5, pitch=1., tail_yaw=7, tail_lag=.02, neck_nod=5, drop=.08, narrow=.12, **body)
    run, A.meta['runSpeed'] = gait(A, .28, .17, 2.80, .95, dict(leg_l=0, leg_r=.5), bob=-.12, sway=.03, roll=2.4, yaw=7, pitch=2.0, tail_yaw=8, tail_lag=.02, neck_nod=4, drop=.30, narrow=.18, lean=7, jaw=4, heel=(-4, 46), **body)
    return dict(idle=(7.0, 84, idle), walk=(.74, 24, winged(walk, 5, 0)), run=(.28, 24, winged(run, 7, 9)), call=(2.4, 48, call))
