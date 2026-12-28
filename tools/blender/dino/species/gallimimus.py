"""Gallimimus bullatus, 6 m, 1.9 m at the hip: the ostrich mimic. Long shins and feet, three toes, small head with a flat toothless beak and big eyes on the sides,
long S-neck, slim three-clawed arms with a short wing of plumes, stiff level tail, short down. Made to run in herds. Sculpted twice life size (SCALE): lengths below are half metres."""
from lib import *
from _quad import eye, lids
from therizinosaurus import along, lin

SCALE = .5
META = dict(length=6.0, height=2.8, gait='biped', headSize=.36)
VOXEL, VOXEL1, DETAIL = .0088, .016, .20
HEAD, PITCH, SK, OPEN, JAW, JAW_SHUT = (0, 5.40, 3.70), 12, .68, 20, (0, -.135, .02), -22
FACE = ((0, 5.34, 4.02), .46)
HIP, KNEE, ANKLE, BALL = (.30, 3.36, -.06), (.44, 2.36, .78), (.37, 1.12, -.20), (.35, .14, .08)
TOES = dict(toe2=[(.29, .125, .12), (.24, .10, .34), (.215, .085, .50)], toe3=[(.35, .135, .14), (.355, .105, .46), (.36, .085, .72)], toe4=[(.41, .125, .11), (.47, .10, .31), (.505, .08, .46)])
SH, EL, WR = V3(.33, 3.00, 2.14), V3(.52, 2.30, 1.48), V3(.48, 2.16, 2.18)
FING = dict(fing1=[(.45, 2.09, 2.44), (.43, 1.95, 2.62)], fing2=[(.48, 2.06, 2.48), (.475, 1.86, 2.70)], fing3=[(.51, 2.07, 2.44), (.52, 1.88, 2.62)])
BODY = [(0, 3.52, -6.3, .014, .014, .014), (0, 3.51, -5.4, .048, .052, .052), (0, 3.49, -4.2, .082, .092, .10), (0, 3.47, -3.0, .125, .14, .165), (0, 3.45, -2.0, .185, .20, .25), (0, 3.44, -1.15, .265, .27, .36, 2.1), (0, 3.44, -.45, .34, .33, .46, 2.1), (0, 3.42, .10, .37, .37, .53, 2.1),
        (0, 3.37, .75, .43, .39, .66, 2.1), (0, 3.34, 1.45, .44, .38, .70, 2.1), (0, 3.38, 2.05, .37, .35, .58), (0, 3.54, 2.50, .24, .27, .37), (0, 3.84, 2.86, .165, .195, .24), (0, 4.24, 3.10, .128, .15, .17), (0, 4.66, 3.25, .110, .13, .138), (0, 5.04, 3.40, .102, .118, .122), (0, 5.30, 3.58, .096, .10, .11), (0, 5.40, 3.74, .09, .09, .10)]
R0 = rot(PITCH); local = lambda P: (np.asarray(P) - np.array(HEAD)) @ R0 / SK
spine_of = along(BODY)

def sculpt(S):
    S.tube('body', BODY, 'body', up=(0, .7071, -.7071))
    S.blob('ilium', (.19, 3.64, -.02), (.11, .16, .56), 'body', .13); S.tube('epaxial', [(.0, 3.50, -4.2, .02), (.05, 3.55, -2.4, .06), (.10, 3.66, -.8, .10), (.12, 3.66, .6, .11), (.12, 3.60, 1.5, .10), (.08, 3.64, 2.10, .06), (.04, 3.82, 2.58, .03)], 'body', .07)
    S.muscle('scapula', [(.33, 3.02, 2.20), (.40, 3.30, 1.85), (.34, 3.46, 1.25)], .085, 'body', .10, flat=.6, tendon=.5); S.blob('pectoral', (.10, 3.02, 1.92), (.25, .22, .38), 'body', .18, pitch=20); S.blob('gut', (0, 2.98, .95), (.33, .24, .60), 'body', .18)
    S.muscle('cfl', [(.0, 3.42, -3.0), (.10, 3.32, -1.7), (.22, 3.22, -.35)], .17, 'body', .08, flat=.6, belly=.75, tendon=.1)
    S.muscle('throat', [(.03, 3.34, 2.72), (.03, 3.92, 3.10), (.02, 4.50, 3.32), (.02, 5.08, 3.56)], .06, 'body', .07, tendon=.6)
    theropod_leg(S, HIP, KNEE, ANKLE, BALL, .60, TOES, tw=.056, claw=1.2, pad=.034); head(S); arm(S); plumage(S)

def head(S):
    with S.at(HEAD, PITCH, scale=SK):
        S.tube('skull', [(0, .0, -.08, .085, .085, .11, 2.2), (0, .02, .05, .132, .128, .165, 2.3), (0, .02, .19, .138, .132, .185, 2.3, .1), (0, -.01, .33, .104, .104, .155, 2.4, .2), (0, -.040, .48, .074, .072, .110, 2.4, .2), (0, -.058, .64, .064, .054, .086, 2.4, .1), (0, -.068, .80, .064, .046, .074, 2.4), (0, -.080, .93, .058, .040, .060, 2.3), (0, -.094, 1.01, .036, .026, .042, 2.1)], 'head', .05, cap=(.05, .03))
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.035, -.06, .068, .045, .05, 2.3), (0, -.060, .08, .106, .060, .070, 2.4), (0, -.055, .28, .086, .050, .052, 2.5), (0, -.042, .48, .060, .032, .038, 2.5), (0, -.034, .66, .055, .028, .034, 2.4), (0, -.028, .80, .054, .026, .032, 2.4), (0, -.024, .92, .044, .022, .028, 2.3), (0, -.022, .985, .024, .014, .018, 2.1)], 'jaw', .02, cap=(.04, .02))
        S.muscle('adductor', [(.112, .0, .03), (.118, -.13, .07), (.10, -.25, .09)], .055, 'head', .05, flat=.62, tendon=.6); S.muscle('pterygoid', [(.07, -.26, .12), (.08, -.19, .0), (.07, -.09, -.10)], .055, 'jaw', .05, tendon=.6)
        S.blob('jugal', (.108, -.085, .27), (.020, .028, .12), 'head', .06, yaw=-16); S.blob('fossa', (.088, -.01, .46), (.020, .026, .07), None, .03, 'sub', yaw=-12, pitch=6)
        S.tube('mouth', [(0, -.160, .16, .052, .03, .05, 2.6), (0, -.158, .30, .050, .04, .055, 3), (0, -.152, .48, .040, .036, .05, 3), (0, -.142, .66, .040, .032, .045, 3), (0, -.140, .82, .039, .028, .045, 2.8), (0, -.136, .935, .030, .02, .035, 2.6)], None, .008, 'sub', cap=(.04, .015))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, .0, .10, .054, .040, .038, 2.6), (0, .0, .28, .050, .040, .046, 3), (0, .006, .48, .038, .04, .042, 3), (0, .012, .66, .035, .04, .038, 2.8), (0, .016, .80, .034, .04, .034, 2.6), (0, .018, .90, .025, .03, .028, 2.6)], None, .008, 'sub', cap=(.03, .015)); S.tube('tongue', [(0, -.040, .12, .036, .016, .02), (0, -.034, .36, .032, .014, .018), (0, -.028, .58, .020, .010, .014), (0, -.024, .70, .008, .006, .01)], 'jaw', .010)
        eye(S, (.082, .044, .215), .075, (.95, .07, .28), brow=.55, open_=(.52, .48), tilt=-6)
        S.blob('nostril', (.050, -.046, .74), (.013, .013, .045), None, .010, 'sub', pitch=8, yaw=4)
        S.line('beak_edge', [(.06, .02, .54), (.072, -.03, .56), (.076, -.08, .53), (.074, -.12, .47)], .005, .012); S.line('lip', [(.105, -.150, .26), (.080, -.150, .42), (.062, -.145, .56), (.058, -.142, .70), (.056, -.140, .84), (.044, -.134, .97), (0, -.130, 1.04)], .005, .011, False)

def arm(S):
    f = (0, 0, 1); S.tube('uparm', [(*SH, .088, .125, .12), (*mix(SH, EL, .5), .070, .088, .085), (*EL, .050, .060, .062)], 'arm', .08, up=f); S.tube('forearm', [(*EL, .050, .054, .060), (*mix(EL, WR, .4), .046, .052, .052), (*WR, .034, .038, .040)], 'arm', .04, up=(0, 1, 0)); S.tube('palm', [(*WR, .034, .040, .046), (.48, 2.10, 2.34, .038, .044, .046), (.48, 2.07, 2.46, .040, .040, .042)], 'arm', .03, up=(0, 1, 0))
    for (n, p), w in zip(FING.items(), (.024, .025, .022)):
        p = np.array(p); d = unit(p[1] - p[0]); S.tube(n, [(*p[0], w * 1.15), (*mix(p[0], p[1], .5), w), (*p[1], w * .95)], 'arm', .02); e = p[1]; o = V3(0, .012, .03)
        S.horn([(*(e - d * .02), w * .8, w * 1.1, w * 1.1), (*(e + d * .07 + o * .6), w * .58, w * .9, w * .85), (*(e + d * .14 + o * .4), w * .34, w * .55, w * .5), (*(e + d * .21 - o * .4), .002, .002, .002)], CLAW, 'hand_l', up=(0, 0, 1), seg=7, rings=6)

# ---------------------------------------------------------------- plumage
def coat(P, N, J):
    """Coat colour (sRGB) at points of the body, for the skin and for the tufts on it: sand, pale below, a soft dark saddle over the back."""
    P, N = F32(P), F32(N); C = lambda h: np.tile(rgb(h), (len(P), 1)); s, h, D, U = spine_of(P); s, h = F32(s), F32(h); n, n2 = fbm(P * .9, 3), fbm(P * 3.2 + 9, 3); v = np.clip(.55 * h + .55 * F32((N * U).sum(1)), -1.2, 1.2) + .20 * n
    c = mix(mix(C('#cdbd9e'), C('#a5875f'), step(-.75, -.05, v)), C('#7d6549'), step(.05, .80, v)); c = mix(c, C('#574536'), step(-.15, .60, v + .25 * n2) * step(.40, .52, s + .03 * n) * step(.80, .66, s + .03 * n) * .85)      # saddle
    c = mix(c, C('#5c4a3a'), step(.32, .05, s) * step(-.5, .4, v) * .75); nk = step(.72, .82, s); c = mix(c, mix(mix(C('#cfc1a6'), C('#99816a'), step(-.55, .0, v)), C('#6a5645'), step(.05, .65, v)), nk)      # tail darkens to the end; grey-brown nape, pale throat
    leg = step(.05, -.05, J.eval(P, 'leg') - J.eval(P, 'body')); c = mix(c, mix(C('#ad9270'), C('#94785a'), step(-.4, .6, N[:, 0])), leg * .8); a = step(.04, -.04, J.eval(P, 'arm') - J.eval(P, 'body')); c = mix(c, C('#775f49'), a * .8)
    q = F32(local(P)); q[:, 0] = np.abs(q[:, 0]); hd = step(-.14, .02, q[:, 2]) * step(5.1, 5.25, P[:, 1]); c = mix(c, mix(C('#c0af93'), C('#665342'), step(-.02, .10, q[:, 1] + .02 * n2)), hd * .85); return c * (1 + .10 * n2)[:, None]

def plumage(S):
    r = np.random.default_rng(8); J = Sculpt(); J.__dict__.update({**S.__dict__}); J.done(); out = []; f = np.array(FING['fing2'][0])
    # short wing: soft plumes from elbow to hand, two rows, laid back and down
    for row, (L, W, x, tone, tip) in enumerate(((.70, .17, .030, '#6d5845', '#54443a'), (.40, .15, .052, '#80694f', '#a48e6c'))):
        for i, t in enumerate(np.linspace(.04, 1, 10 - row)): out.append(dict(p=mix(EL, WR, t) + V3(x, -.01, -.02), d=(.12 + .06 * t, mix(-.34, -.55, t), -1), n=(1, .14, .10), l=L * mix(.82, 1.05, t) * r.uniform(.95, 1.05), w=W, var=3, c=lin(tone) * r.uniform(1.05, 1.3), c2=lin(tip) * r.uniform(1.05, 1.3), curve=-.10, bone='forearm_l'))
        for i, t in enumerate(np.linspace(.15, 1, 5 - row)): out.append(dict(p=mix(WR, f, t * .9) + V3(x - .005, .0, -.01), d=(.16, mix(-.62, -.95, t), -1), n=(1, .16, .10), l=L * mix(1., .72, t), w=W * .9, var=3, c=lin(tone) * r.uniform(1.05, 1.3), c2=lin(tip) * r.uniform(1.05, 1.3), curve=-.10, bone='hand_l'))
    feathers(S, out, lod=0, segs=3); feathers(S, [dict(c, w=c['w'] * 1.6) for c in out[::2]], lod=1, segs=1)
    part = lambda p: ('body', 'leg', 'arm')[int(np.argmin([J.eval(p[None], c)[0] for c in ('body', 'leg', 'arm')]))]; ua = unit(EL - SH); fa = unit(WR - EL)
    def size(P):
        P = np.atleast_2d(P); q = local(P); w = np.interp(spine_of(P)[0], [0, .15, .35, .65, .78, .95], [.038, .044, .053, .053, .044, .038]); w = np.where((P[:, 1] > 5.15) & (q[:, 2] > -.2), np.interp(q[:, 2], [-.2, .1], [.034, .028]), w); return np.where((P[:, 0] > .40) & (P[:, 1] < 2.8) & (P[:, 2] > 1.3), .042, w)
    def keep(P, N):
        q = local(P); y = P[:, 1]; edge = .04 * np.sin(P[:, 0] * 31 + y * 19); hd = (y > 5.05) & (q[:, 2] > -.05); ok = np.where(hd, (q[:, 2] < .10 + .9 * np.clip(q[:, 1] - .03, 0, .16) + edge) & (np.linalg.norm(q - (.11, .044, .23), axis=1) > .13) & (q[:, 1] > -.20 + edge), True)
        bone = np.argmin([J.eval(P, c) for c in ('body', 'leg', 'arm')], 0); return ok & ~((y < 1.86 + edge) & (bone == 1)) & ~((bone == 2) & (((P - WR) @ fa) > -.02)) & (P[:, 2] > -6.15) & (J.eval(P, 'jaw') > .03)
    def card(p, n, r):
        k = float(size(p)[0]) / .053; s, h, D, U = (a[0] for a in spine_of(p)); q = local(p); b = part(p); hd = p[1] > 5.2 and q[2] > -.12; tail = float(step(.25, .05, s)); neck = float(step(.74, .82, s)) * (not hd)
        d = V3(0, -.2, -1) if hd else V3(.05, -1, -.55) if b == 'leg' else (unit(ua + (0, -.2, -.3)) if (p - EL) @ fa < 0 else V3(.1, -.5, -1)) if b == 'arm' else -D + V3(0, -.16 * (1 - neck), 0)
        d = unit(d) + r.normal(0, .09, 3); d = unit(d - n * (d @ n)); l = k * r.uniform(.25, .36) * (1 + .5 * tail + .15 * neck) * (.62 if hd else 1); lift = r.uniform(.03, .09)
        c = lin(coat(p[None], n[None], J)[0]) * r.uniform(.94, 1.06); return dict(p=p - n * .004 * k, d=unit(d + n * lift), n=unit(n - d * lift), l=l, w=k * r.uniform(.12, .165), var=7, c=c * .94, c2=c * 1.04, curve=-.12 + .08 * neck, N=n)
    feathers(S, tufts(S, size, card, keep, h=.05, tries=7), lod=0, segs=1, sides=1); far = tufts(S, lambda P: size(P) * 2.5, card, keep, h=.05, tries=9)
    feathers(S, [dict(c, w=c['w'] * 1.9, l=c['l'] * 1.15, c=c['c'] * 1.3, c2=c['c2'] * .92) for c in far], lod=1, segs=1, sides=1)      # tint evens out the strand shading, or the big cards read as scales

TZ = [-.95, -1.55, -2.2, -2.9, -3.6, -4.3, -4.95, -5.6]
def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, 3.42, -.12)); p = 'hips'
    for i, (y, z) in enumerate([(3.40, .42), (3.36, 1.02), (3.38, 1.66)], 1): b(f'spine{i}', p, (0, y, z)); p = f'spine{i}'
    chest = p; b('ribs', 'spine2', (0, 3.20, 1.15))
    for i, (y, z) in enumerate([(3.60, 2.52), (4.02, 2.98), (4.50, 3.20), (4.95, 3.36)], 1): b(f'neck{i}', p, (0, y, z)); p = f'neck{i}'
    b('head', p, HEAD); R = rot(PITCH); b('jaw', 'head', np.array(HEAD) + R @ np.array(JAW) * SK); b('throat', 'neck3', (0, 4.62, 3.36)); p = 'hips'
    for i, z in enumerate(TZ, 1): b(f'tail{i}', p, (0, float(np.interp(z, [r[2] for r in BODY[:7]], [r[1] for r in BODY[:7]])), z)); p = f'tail{i}'
    b('thigh_l', 'hips', HIP); b('shin_l', 'thigh_l', KNEE); b('foot_l', 'shin_l', ANKLE)
    for n, q in TOES.items(): b(n + '_l', 'foot_l', q[0]); b(n + 'b_l', n + '_l', mix(np.array(q[0]), np.array(q[1]), .75)); K.chain(n, [n + '_l', n + 'b_l'], q[0], q[2], .016)
    b('uparm_l', chest, SH); b('forearm_l', 'uparm_l', EL); b('hand_l', 'forearm_l', WR)
    K.chain('body', [f'tail{i}' for i in range(8, 0, -1)] + ['hips', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'neck3', 'neck4'], BODY[0][:3], HEAD, .06, .5)
    K.chain('head', ['head'], HEAD, (0, 5.25, 4.5), .03); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, 5.0, 4.3), .014); K.chain('leg', ['thigh_l', 'shin_l', 'foot_l'], HIP, BALL, .055, .28); K.chain('arm', ['uparm_l', 'forearm_l', 'hand_l'], SH, (.48, 1.8, 2.8), .045, .3)
    K.soft('ribs', (.26, 3.10, 1.15), (.48, .50, .75), .7, ['spine1', 'spine2', 'spine3']); K.soft('throat', (0, 4.60, 3.34), (.16, .36, .20), .7, ['neck2', 'neck3', 'neck4', 'neck1'])

TRIS, BODY_MIN = (26000, 5600), .42
KEEP_DENSE = True
DENSE = [((0, 5.32, 4.02), (.18, .28, .46), .9), ((.07, 5.40, 3.86), (.09, .09, .10), 1), ((.36, .2, .25), (.25, .28, .5), .5), ((.48, 2.0, 2.4), (.14, .25, .3), .45)]
UV = [('tail', [f'tail{i}' for i in range(1, 9)], None, .7), ('trunk', ['hips', 'spine1', 'spine2', 'spine3', 'ribs'], None, .7), ('neck', ['neck1', 'neck2', 'neck3', 'neck4', 'throat'], None, .8), ('head', ['head'], None, 2.2), ('jaw', ['jaw'], None, 1.8),
      ('leg', ['thigh_l', 'shin_l', 'foot_l'], (-1, 0, 0), .95, [HIP, KNEE, ANKLE, BALL]), ('arm', ['uparm_l', 'forearm_l', 'hand_l'], (-1, 0, 0), .9, [SH, EL, WR])] + [(n, [n + '_l', n + 'b_l'], (0, -1, 0), 1.2, q) for n, q in TOES.items()]

def paint(T):
    P = T.P; q = F32(local(P)); q[:, 0] = np.abs(q[:, 0]); y = P[:, 1]; head = T.region('head', 'jaw'); g = T.noise(7, 4, seed=8); N1 = np.ones((len(P), 1), np.float32)
    d = skin(T, '#6f6152', '#9a8770', '#bfae95', scale=.019, wrinkle=.9, feature=.3, mud='#8a7355', mud_height=.20, grain=.30, claw=('#2c2520', '#75675a'), iris=('#b4702a', '#4a2208'), pupil=.34, rough=.62); c = d['color']
    k = .4 * T.noise(8, 4, stretch=(1.6, .5, 1.6), seed=3) + .7 * T.noise(28, 3, stretch=(1.4, .3, 1.4)); face = step(.10, .20, q[:, 2] - .9 * np.clip(q[:, 1] - .03, 0, .16) + .03 * k) * head + step(-.13, -.22, q[:, 1]) * head
    bare = np.clip(face + T.region('jaw') + step(1.80, 1.62, y + .05 * k) * T.region('shin', 'foot', 'toe*') + step(-.06, .02, (P - F32(WR)) @ F32(unit(WR - EL))) * T.region('forearm', 'hand'), 0, 1); f = (1 - bare) * T.skin * (1 - T.mouth)
    c[:] = mix(c, coat(P, T.N, T.S) * (.78 + .18 * k)[:, None], f); d['height'] = mix(d['height'], .012 * k, f); d['rough'] = mix(d['rough'], .84, f)
    limb = np.clip(T.region('hand', 'forearm', 'shin', 'foot', 'toe*'), 0, 1) * bare * T.skin; c[:] = mix(c, c * F32([.76, .70, .64]), limb)
    # face: pale cheek, grey-brown crown, dark line through the eye, horn beak
    w = T.skin * (1 - T.mouth); fc = head * w * bare; c[:] = mix(c, mix(rgb('#a8937a') * N1, rgb('#695646'), step(-.01, .08, q[:, 1])) * (1 + .25 * g)[:, None], fc * .7); ln = step(.05, .015, np.abs(q[:, 1] - np.interp(q[:, 2], [-.1, .2, .5], [.05, .035, -.03])) + .012 * g) * step(.56, .44, q[:, 2]) * head * w; c[:] = mix(c, rgb('#3d3028'), ln * .6)
    bk = step(.49, .54, q[:, 2] + .10 * np.clip(q[:, 1], -.3, .1) + .012 * g) * head * w; c[:] = mix(c, mix(rgb('#5b4a3a') * N1, rgb('#a08a66'), step(-.05, -.12, q[:, 1]) * .5 + .5 * step(.7, 1., q[:, 2])) * (1 + .20 * T.noise(30, 3, stretch=(1, 1, .2)))[:, None], bk * .92); d['height'] *= 1 - .85 * bk; d['rough'] = mix(d['rough'], .44, bk)
    c[:] = mix(c, c * .15, step(.005, -.002, T.dist('nostril', False)) * T.skin); d['height'] *= step(-.006, .018, T.dist('almond', False)); lids(T, d, .075 * SK, .85); return feather_paint(T, d)

def base(p): p.rot('jaw', JAW_SHUT)

def clips(A):
    A.leg('leg', ['thigh', 'shin', 'foot'], list(TOES), BALL, (.36, .045, .68)); tail = [f'tail{i}' for i in range(1, 9)]; neck = ['neck1', 'neck2', 'neck3', 'neck4']; spine = ['spine1', 'spine2', 'spine3']; body = dict(spine=spine, neck=neck, tail=tail, base=base)
    snap = lambda t, a, b, c, d: pulse(t, a, a + (b - a) * .4, c, c + (d - c) * .4)      # bird-like: the head jumps from one fixation to the next
    def idle(p, t):
        base(p); b = wave(t, 0, 3); s = wave(t, .1); yaw = 46 * snap(t, .06, .11, .26, .31) - 38 * snap(t, .34, .39, .52, .57) + 22 * snap(t, .80, .85, .92, .97); tilt = 12 * snap(t, .14, .18, .25, .30) - 10 * snap(t, .42, .46, .52, .56); peck = pulse(t, .58, .66, .74, .82)
        p.move('hips', .04 * s, -.04 + .010 * b, 0); p.rot('hips', .4 * b + 2 * peck, 1.2 * s, 1.0 * s); p.scale('ribs', 1 + .03 * b, 1 + .02 * b, 1); p.steady([*spine, *neck, 'head'], .85); p.spread(neck, 26 * peck, yaw * .5); p.rot('head', -12 * peck, yaw * .5, tilt); p.rot('jaw', 1 + 1.2 * wave(t, .2, 3) + 7 * snap(t, .44, .47, .50, .54))
        p.both('uparm', 2.5 * wave(t, .2, 2)); p.both('forearm', 3 * wave(t, .1, 2)); p.both('hand', 6 * snap(t, .36, .39, .44, .50))
        p.rot('tail1', .8 * wave(t, .3), 3.5 * wave(t, .15)); [p.rot(x, 0, .9 * wave(t, .22 + .03 * i)) for i, x in enumerate(tail[1:])]; A.stand(p)
    def call(p, t):
        """Alarm: neck shoots up, throat fills, two honks with the beak open and the wings half spread."""
        base(p); up = pulse(t, .02, .16, .80, .98); h1, h2 = pulse(t, .20, .27, .40, .47), pulse(t, .50, .57, .70, .78); o = max(h1, h2); v = math.sin(2 * math.pi * 11 * t) * o
        p.move('hips', 0, .04 * up, 0); p.rot('hips', -6 * up + 2 * o); p.scale('ribs', 1 + .05 * up - .03 * o, 1 + .03 * up); p.scale('throat', 1 + .10 * up + .20 * o + .04 * v, 1, 1 + .10 * up + .20 * o); p.spread(spine, -2 * up); p.spread(neck, -8 * up + 9 * o, 1.5 * v); p.rot('head', 8 * up - 13 * o, 0, 2 * v); p.rot('jaw', 30 * o + 2 * v)
        for k, g in (('_l', 1), ('_r', -1)): p.rot('uparm' + k, -12 * up, 10 * g * up, (20 + 9 * o + 3 * v) * g * up); p.rot('forearm' + k, 0, 22 * g * up, 6 * g * o)
        p.rot('tail1', 4 * up, 1.5 * v); A.stand(p)
    def armed(g, a, x, z, reach=0):
        def fn(p, t): g(p, t); p.spread(neck, reach); p.rot('head', -.9 * reach); w = math.cos(2 * math.pi * t); [(p.rot('uparm' + k, x + a * w * q, 0, z * q), p.rot('forearm' + k, -.5 * x - a * .5 * w * q)) for k, q in (('_l', 1), ('_r', -1))]
        return fn
    walk, A.meta['walkSpeed'] = gait(A, 1.0, .62, 1.65, .34, dict(leg_l=0, leg_r=.5), bob=.03, sway=.05, roll=1.8, yaw=4, pitch=.8, tail_yaw=6, tail_lag=.02, neck_nod=5, drop=.07, narrow=.16, **body)
    run, A.meta['runSpeed'] = gait(A, .36, .27, 2.72, 1.00, dict(leg_l=0, leg_r=.5), bob=-.11, sway=.03, roll=2., yaw=6, pitch=1.6, tail_yaw=6, tail_lag=.02, neck_nod=2.5, drop=.24, narrow=.20, lean=3, jaw=4, heel=(-6, 46), **body)
    return dict(idle=(7.0, 84, idle), walk=(1.0, 24, armed(walk, 4, 0, 0)), run=(.36, 24, armed(run, 6, -24, 8, 13)), call=(2.6, 52, call))
