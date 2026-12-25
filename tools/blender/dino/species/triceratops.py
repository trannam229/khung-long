"""Triceratops horridus, adult, 8.5 m. Skull with frill about 2.3 m, femur 1.1 m, brow horns about 1 m with their sheath."""
from _quad import *

META = dict(length=8.5, height=3.2, gait='quad', headSize=1.5)
VOXEL, VOXEL1 = .011, .018
DETAIL = .26; MASK = [1, .25, 0, 0, .2, .35, .12]
HEAD, PITCH, OPEN, SCALE, JAW = (0, 2.02, 1.78), 28, 16, 1.18, (0, -.24, .08)
FACE = ((0, 2.0, 2.35), 1.25)
F = [(.56, 1.52, 1.02), (.70, .96, .74), (.60, .34, .98), (.60, .12, 1.06)]
H = [(.42, 2.02, -1.15), (.58, 1.12, -.78), (.54, .40, -1.12), (.54, .13, -.94)]
TIPS = (.60, .04, 1.27), (.54, .04, -.68)
BODY = [(0, 1.30, -5.25, .012, .012, .012), (0, 1.40, -4.75, .05, .055, .06), (0, 1.56, -4.1, .10, .11, .13, 2, .1), (0, 1.76, -3.4, .17, .18, .22, 2, .12), (0, 1.95, -2.75, .26, .26, .34, 2.1, .12), (0, 2.08, -2.15, .38, .37, .50, 2.2, .12), (0, 2.12, -1.6, .54, .50, .66, 2.2, .12),
        (0, 2.08, -1.0, .69, .62, .76, 2.2, .12), (0, 2.00, -.3, .90, .70, .90, 2.2, .10), (0, 1.94, .35, .94, .70, .90, 2.2, .10), (0, 1.90, .95, .80, .66, .80, 2.2, .08), (0, 1.88, 1.40, .54, .54, .60, 2.1), (0, 1.90, 1.80, .38, .40, .44, 2.1)]
FR = dict(c=(0, .20, -.06), roll=-66, bend=.34); RIM = [(0, .96), (.20, 1.00), (.42, .97), (.61, .85), (.73, .66), (.77, .44), (.72, .20), (.58, .00), (.36, -.12), (0, -.14)]
def frill(a, b, off=0.):
    L = rot(0, 90, FR['roll']); return V3(*FR['c']) + a * L[:, 2] + b * L[:, 1] + (FR['bend'] * a * a - off) * L[:, 0]      # off > 0: towards the front face

def sculpt(S):
    S.tube('body', BODY, 'body')
    S.blob('ilium', (.30, 2.36, -1.15), (.24, .24, .80), 'body', .24, yaw=3); S.tube('epaxial', [(.03, 1.70, -3.9, .05), (.10, 2.12, -2.7, .10), (.16, 2.46, -1.6, .15), (.19, 2.56, -.6, .17), (.20, 2.50, .3, .17), (.20, 2.36, 1.0, .17), (.18, 2.22, 1.6, .14)], 'body', .13)
    S.muscle('scapula', [(.60, 1.40, 1.20), (.78, 1.85, .92), (.62, 2.38, .30)], .22, 'body', .16, flat=.55, tendon=.55); S.muscle('trapezius', [(.30, 2.05, 1.72), (.46, 2.25, 1.20), (.40, 2.42, .55)], .20, 'body', .16, flat=.7, tendon=.5)
    S.blob('pectoral', (.22, 1.34, 1.12), (.40, .30, .42), 'body', .26, pitch=18); S.blob('gut', (0, 1.42, -.15), (.72, .40, .95), 'body', .3); S.muscle('neck_side', [(.52, 1.55, 1.10), (.42, 1.75, 1.55), (.30, 1.85, 2.0)], .24, 'body', .16, flat=.8, tendon=.6)
    S.muscle('cfl', [(.04, 1.62, -3.8), (.22, 1.86, -2.4), (.42, 1.82, -1.65), (.50, 1.70, -1.2)], .27, 'body', .11, flat=.65, belly=.7, tendon=.12)
    head(S); limbs(S)
    for i, (z, w) in enumerate([(-.62, .05), (-.36, .07), (-.10, .055), (.16, .075), (.42, .06), (.64, .05)]): S.line('rib', [(.55, 2.40, z - .06), (.82, 2.02, z), (.84, 1.60, z + .06), (.60, 1.22, z + .14)], .10 * w, w)
    r = np.random.default_rng(3)
    for i in range(9): z = 1.34 + .06 * i + r.uniform(-.01, .01); q = .60 - .20 * (z - 1.3) / .5; S.line('fold', [(q * math.sin(a), 1.80 - q * 1.02 * math.cos(a), z + .16 * math.cos(a)) for a in np.linspace(.0, 1.7, 7)], -.012 * r.uniform(.6, 1.5), .030)
    for z0 in (-1.55, -1.42, -1.30): S.line('fold', [(.50, 1.35, z0 + .22), (.70, 1.70, z0 + .55), (.74, 2.05, z0 + .62)], -.010, .03)
    for i in range(7): z = .50 - .055 * i; S.line('fold', [(.70, 1.98 - .02 * i, z + .02), (.86, 1.62, z + .10), (.78, 1.25, z + .30)], -.011 * r.uniform(.5, 1.4), .026)
    for z in np.arange(-4.4, 1.2, .20): y = np.interp(z, [b[2] for b in BODY], [b[1] + b[4] for b in BODY]); S.blob('spine', (0, y - .012 + r.uniform(-.01, .01), z), (.05, .045, .075), 'body', .08)
    seen = []
    for i in range(90):                                                                 # large rosette scales on back and flanks, as in the preserved skin
        z = r.uniform(-2.6, .9); a = r.uniform(.35, 1.75); y, w, u, d = [np.interp(z, [b[2] for b in BODY], [b[j] for b in BODY]) for j in (1, 3, 4, 5)]; s = r.uniform(.045, .075)
        if a < .55 and z < -1.2 or any(math.hypot(z - q[0], (a - q[1]) * w) < 2.1 * max(s, q[2]) for q in seen): continue      # keep the scales apart
        seen.append((z, a, s)); p = S.snap([(w * math.sin(a), y + (u if a < 1.57 else d) * math.cos(a), z)], .25)[0]; o = unit(np.array([p[0], p[1] - y, 0.])); S.blob('rosette', p - o * s * .22, (s * .42, s, s), 'body', s * .5, roll=math.degrees(math.atan2(o[1], o[0])))

def head(S):
    with S.at(HEAD, PITCH, scale=SCALE):
        S.tube('skull', [(0, .02, -.16, .25, .24, .26, 2.2), (0, .02, .06, .33, .29, .32, 2.3, .06), (0, .02, .30, .335, .32, .34, 2.4, .14), (0, .0, .54, .275, .30, .31, 2.5, .18), (0, -.03, .78, .225, .275, .28, 2.5, .20), (0, -.07, .98, .190, .265, .25, 2.4, .20), (0, -.13, 1.16, .155, .235, .22, 2.3, .16), (0, -.21, 1.30, .112, .185, .18, 2.1, .1), (0, -.315, 1.40, .062, .12, .12, 2)], 'head', .08, cap=(.12, .07))
        S.plate('frill', [*RIM, *[(-a, b) for a, b in RIM[-2:0:-1]]], FR['c'], 'head', rim=.022, mid=.050, soft=.22, k=.12, yaw=90, roll=FR['roll'], bend=FR['bend'])
        S.tube('frill_ridge', [(*frill(0, .0, .04), .08), (*frill(0, .5, .03), .055), (*frill(0, .95, .01), .03)], 'head', .09)
        for a, b in ((.13, .15), (.33, .12)): S.tube('frill_ridge', [(*frill(a, -.02, .02), .06), (*frill(a * 1.35, .45, .01), .035), (*frill(a * 1.4, .8, .0), .02)], 'head', .08)
        P = np.array([p for p in RIM[:-2]] + [(.47, -.05)]); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        for i, s in enumerate(np.linspace(0, t[-1] * .97, 10)):
            a, b = pchip(t, P, np.array([s]))[0]; o = unit(np.array([a * .9, b - .42])); p = frill(a + o[0] * .012, b + o[1] * .012); q = frill(a + o[0] * .072, b + o[1] * .072, .01); S.tube('epocc', [(*p, .080, .034), (*mix(p, q, .55), .060, .028), (*q, .022, .014)], 'head', .035, up=rot(0, 90, FR['roll'])[:, 0])
        S.muscle('temporal', [(.18, .24, -.05), (.30, .14, .10), (.33, -.05, .20)], .13, 'head', .12, flat=.8)
        S.tube('jugal', [(.31, -.02, .36, .09, .10), (.375, -.24, .24, .075, .10), (.455, -.38, .19, .055, .07), (.49, -.43, .165, .035, .04)], 'head', .12, up=UP); horn(S, [(.465, -.385, .19, .046, .058), (.515, -.455, .160, .033, .042), (.555, -.525, .125, .002, .002)], HORN, 'head', 8, 5, up=UP)
        S.tube('horn_core', [(.175, .20, .34, .155, .175), (.205, .33, .385, .128, .145), (.228, .42, .415, .108, .122)], 'head', .13, up=UP)
        horn(S, [(.215, .36, .385, .104, .118), (.262, .55, .425, .090, .103), (.318, .77, .49, .074, .085), (.358, .985, .60, .055, .063), (.370, 1.17, .765, .034, .039), (.350, 1.30, .955, .015, .017), (.338, 1.335, 1.025, .002, .002)], HORN, 'head', 16, 20, up=UP, boost=1.5)
        S.tube('nose_core', [(0, .08, .88, .10, .17), (0, .19, .93, .075, .125)], 'head', .10, up=UP); horn(S, [(0, .15, .915, .074, .122), (0, .27, .965, .056, .092), (0, .38, 1.035, .030, .048), (0, .45, 1.10, .002, .002)], HORN, 'head', 14, 10, up=UP, boost=1.5, once=True)
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.06, -.06, .23, .10, .14, 2.3), (0, -.10, .16, .245, .11, .17, 2.4), (0, -.11, .42, .195, .11, .16, 2.4), (0, -.10, .68, .160, .10, .145, 2.4), (0, -.10, .88, .132, .09, .13, 2.3), (0, -.095, 1.04, .100, .075, .11, 2.1), (0, -.065, 1.16, .052, .05, .075, 2)], 'jaw', .03, cap=(.06, .05))
        S.muscle('cheek', [(.25, .02, .52), (.27, -.24, .42), (.235, -.50, .34)], .12, 'head', .10, flat=.6, tendon=.7); S.muscle('adductor', [(.27, -.06, .10), (.27, -.32, .06), (.18, -.50, .02)], .14, 'jaw', .10, tendon=.6)
        S.blob('fossa', (.245, .03, .78), (.07, .08, .11), None, .09, 'sub', yaw=-12, pitch=20)
        S.tube('mouth', [(0, -.37, .46, .13, .06, .12, 2.4), (0, -.38, .66, .135, .12, .13, 2.6), (0, -.39, .88, .108, .13, .14, 2.6), (0, -.42, 1.08, .078, .12, .14, 2.4), (0, -.47, 1.24, .046, .10, .14, 2.2), (0, -.52, 1.36, .020, .075, .12, 2)], None, .012, 'sub', cap=(.08, .10))
        with S.at(JAW, OPEN): S.tube('mouth', [(0, .02, .40, .125, .09, .08, 2.4), (0, .02, .64, .105, .09, .08, 2.6), (0, .02, .86, .076, .10, .08, 2.4), (0, .035, 1.02, .046, .10, .07, 2.2)], None, .012, 'sub', cap=(.06, .10)); S.tube('tongue', [(0, -.065, .40, .08, .04, .05), (0, -.055, .66, .075, .035, .04), (0, -.05, .88, .035, .02, .03)], 'jaw', .02)
        eye(S, (.268, .115, .50), .046, (.93, .06, .34), brow=1.1, open_=(.30, .30))
        S.blob('nostril', (.178, -.01, 1.06), (.045, .060, .075), None, .035, 'sub', pitch=-25, yaw=-22); S.line('nostril_rim', [(.21, -.09, 1.0), (.19, .06, 1.0), (.17, .09, 1.08), (.14, .04, 1.16)], .012, .022)
        S.line('beak_edge', [(.215, .10, .90), (.19, -.05, .905), (.19, -.20, .92), (.175, -.31, .93)], -.010, .020); S.line('beak_ridge', [(.0, .10, 1.13), (0, .02, 1.27), (0, -.12, 1.40), (0, -.28, 1.45)], .012, .03)
        for a in ([(.23, .10, .66), (.25, -.05, .60), (.26, -.16, .50)],): S.line('scar', a, -.005, .012)

def limbs(S):
    a, b, c, d = F
    S.tube('uparm', [(.52, 1.70, 1.05, .20, .24, .28), (*a, .21, .25, .27), (.66, 1.22, .86, .19, .215, .235), (*b, .152, .170, .185)], 'arm', .16, up=UP, cap=(.2, .1)); S.muscle('deltoid', [(.64, 1.82, 1.08), (.76, 1.38, 1.02), (.70, 1.02, .82)], .17, 'arm', .10, flat=.65, tendon=.4); S.muscle('triceps', [(.62, 1.66, .66), (.74, 1.28, .56), (.71, .94, .60)], .18, 'arm', .10, flat=.65, tendon=.45)
    S.blob('olecranon', (.71, 1.0, .60), (.075, .10, .07), 'arm', .08); S.tube('forearm', [(*b, .148, .160, .172), (.67, .70, .83, .140, .150, .160), (*c, .128, .130, .138)], 'arm', .08, up=UP); S.muscle('extensor', [(.74, .98, .82), (.70, .70, .95), (.62, .42, 1.06)], .10, 'arm', .07, flat=.8, tendon=.4)
    foot(S, 'arm', c, d, .185, .225, .175, [(-48, .85), (-14, 1.1), (18, 1.1), (50, .8), (80, .55)], .074, claw=.34)
    a, b, c, d = H
    S.tube('thigh', [(.40, 2.15, -1.15, .24, .42, .44, 2.1), (.48, 1.80, -1.05, .27, .42, .44, 2.1), (.55, 1.42, -.88, .22, .30, .34, 2.1), (*b, .16, .18, .21)], 'leg', .18, up=UP, cap=(.2, .1)); S.muscle('quad', [(.46, 2.10, -.72), (.60, 1.60, -.62), (.61, 1.12, -.64)], .21, 'leg', .11, flat=.72, tendon=.45); S.muscle('hamstring', [(.44, 2.0, -1.62), (.56, 1.55, -1.32), (.56, 1.05, -.98)], .21, 'leg', .12, flat=.7, tendon=.4)
    S.blob('patella', (.60, 1.14, -.62), (.085, .10, .06), 'leg', .08); S.tube('shin', [(*b, .17, .18, .205), (.57, .78, -.93, .155, .155, .19), (*c, .138, .138, .148)], 'leg', .08, up=UP); S.muscle('gastroc', [(.58, 1.10, -.92), (.57, .80, -1.10), (.54, .46, -1.22)], .15, 'leg', .08, flat=.85, tendon=.3, belly=.35); S.blob('hock', (.54, .40, -1.22), (.07, .09, .06), 'leg', .07)
    foot(S, 'leg', c, d, .205, .26, .21, [(-42, .9), (-12, 1.1), (18, 1.1), (48, .9)], .082, claw=.34)
    r = np.random.default_rng(8)
    for (x, y, z), w, n in ((F[1], .16, 5), (F[2], .125, 5), (H[1], .19, 5), (H[2], .14, 6)):                     # wrinkles across the bending side of the joints
        for i in range(n): yy = y + (i - n / 2) * .055; zz = np.interp(yy, [F[2][1], F[1][1], F[0][1]], [F[2][2], F[1][2], F[0][2]]) if z > 0 else np.interp(yy, [H[2][1], H[1][1], H[0][1]], [H[2][2], H[1][2], H[0][2]]); S.line('fold', [(x + w * math.sin(q), yy + .02 * math.cos(q * 2 + i), zz + w * math.cos(q)) for q in np.linspace(.0, 2.6, 7)], -.009 * r.uniform(.6, 1.4), .020)

def rig(K):
    R = rot(PITCH); J = V3(*HEAD) + R @ V3(*JAW) * SCALE
    rig_quad(K, (2.05, -1.15), [(2.06, -.6), (2.0, .05), (1.94, .65)], [(1.90, 1.15), (1.93, 1.50)], HEAD, (J, J + rot(PITCH + OPEN) @ V3(0, 0, 1)), [(2.10, -1.75), (2.0, -2.45), (1.80, -3.2), (1.60, -3.95), (1.42, -4.65)], BODY[0][:3], F, H, TIPS, ((.45, 1.75, -.15), (.70, .85, 1.0)), soft=.09)
TRIS = (28000, 5400)
KEEP_DENSE, DENSE_BASE = True, .30
DENSE = [((.10, 1.75, 2.45), (.45, .85, 1.0), .7), ((.29, 1.92, 2.35), (.13, .13, .13), 1), ((.0, 1.15, 3.05), (.25, .3, .35), 1), ((.4, 2.75, 1.4), (.6, .6, .7), .55), ((.6, .2, 1.05), (.34, .42, .4), .7), ((.55, .2, -.9), (.34, .42, .4), .7)]
UV = quad_uv(5, 3, 2, F, H, head=1.45)

def paint(T):
    z, y = T.P[:, 2], T.P[:, 1]; body = 1 - T.region('head', 'jaw'); n = T.noise(.9, 4); up = T.up
    # broken dark saddle and flank blotches over grey-olive, ochre underside; the frill carries the display colour
    blotch = step(.05, .30, T.noise(1.5, 4, seed=2, stretch=(1, .75, 1.5)) + .18 * up) * step(-.45, .2, up + .3 * n) * body * step(.7, 1.5, y); pale = step(.12, .34, T.noise(3.1, 4, seed=6)) * body * .35
    d = skin(T, '#423a30', '#75624a', '#b0956c', blotch * .62, '#25231f', scale=.029, wrinkle=1.15, feature=1.0, mud='#4a3b2c', mud_height=.42, crack=.25, claw=('#1f1a16', '#574a3a'), iris=('#8a5a22', '#2c1606'), pupil=.30, rough=.66); c = d['color']; c[:] = mix(c, c * F32([1.22, 1.12, .95]), pale)
    ros = step(.03, -.012, T.dist('rosette', False)); c[:] = mix(c, c * 1.35 + .02, ros * .5 * T.skin); d['height'] += .004 * ros * T.skin
    L = local(T, HEAD, PITCH, SCALE); h = T.region('head') * T.skin; w = 1 - T.mouth
    back = rot(0, 90, FR['roll']); q = L - F32(FR['c']); a, b = np.abs(q @ F32(back[:, 2])), q @ F32(back[:, 1]); on = step(-.02, .18, b) * step(.10, .04, T.dist('frill', False)) * h * step(.2, -.2, T.N @ F32(rot(PITCH) @ back[:, 0]))
    rad = np.hypot(a * 1.25, b - .30); ring = step(.30, .42, rad + .10 * T.noise(5, 3)) * step(.72, .58, rad + .08 * T.noise(5, 3, seed=3)); eyep = step(.17, .10, np.hypot(a - .36, (b - .56) * .9) + .03 * T.noise(9, 3)); vein = step(.55, .9, T.noise(3.2, 4, ridged=True, seed=8))
    c[:] = mix(c, rgb('#74402c') * (1 + .5 * T.noise(9, 4))[:, None] * (1 - .35 * vein)[:, None], on * ring * .55); c[:] = mix(c, rgb('#b28a58') * (1 + .4 * T.noise(12, 3))[:, None], on * step(.24, .16, np.hypot(a - .36, (b - .56) * .9) + .03 * T.noise(9, 3)) * .60); c[:] = mix(c, rgb('#1d1714'), on * eyep * .78)
    ep = step(.02, -.01, T.dist('epocc', False)) * h; c[:] = mix(c, rgb('#8c7a5e') * (1 + .4 * T.noise(20, 3))[:, None], ep * .75); d['rough'] -= .14 * ep; d['height'] *= 1 - .6 * ep
    beak = np.clip(step(.885, .925, L[:, 2] + .02 * T.noise(8, 2)) * step(.13, .02, L[:, 1] - .15 * step(1.02, 1.2, L[:, 2])) * h + step(.80, .84, L[:, 2] - .10 * step(-.4, -.6, L[:, 1])) * T.region('jaw') * T.skin, 0, 1) * w
    f = T.noise(4, 4, stretch=(6, 1, 6)); c[:] = mix(c, mix(rgb('#38302a')[None], rgb('#a08a68')[None], step(-.05, .55, f + .5 * T.noise(3, 3) + .25 * step(1.1, 1.4, L[:, 2]))[:, None] * np.ones((1, 3), np.float32)), beak * .94); d['rough'] = mix(d['rough'], .40 + .2 * np.abs(f), beak); d['height'] = mix(d['height'], .004 * f, beak)
    c[:] = mix(c, c * .10, step(.012, -.010, T.dist('nostril', False)) * T.skin); r = np.linalg.norm((L - F32([.27, .115, .50])) / F32([.12, .10, .15]), axis=1) + .4 * T.noise(8, 3); c[:] = mix(c, c * .45, step(1.2, .5, r) * h * .8)
    d['height'] -= .006 * step(.02, 0, T.dist('scar')) * T.skin; c[:] = mix(c, rgb('#b89c84'), step(.014, .003, T.dist('scar')) * .35 * T.skin); d['height'] *= step(-.01, .03, T.dist('almond', False)) * .999 + .001
    c[:] = np.clip(c, 0, 1) ** .86                                                  # lift the dark tones: the player mostly sees the animal against the sun
    lipline(T, d, .02); lids(T, d, .054); keratin(T, d, T.mat == HORN, '#54483a', '#b59e78', blend=(.10, .75)); m = T.mat == HORN; tip = step(.72, .98, T.aux[:, 0] + .08 * T.noise(12, 2)) * m; c[:] = mix(c, rgb('#2a221c'), tip * .72)
    return d

def DETAIL_AT(V): L = (V - F32(HEAD)) @ F32(rot(PITCH)) / SCALE; return 1 - .92 * step(.82, .90, L[:, 2] - .10 * step(-.4, -.6, L[:, 1])) * step(.16, .04, L[:, 1])
def base(p): p.rot('jaw', -OPEN + .3)
def clips(A):
    def call(p, t, spine, neck, tail):
        base(p); up = pulse(t, .02, .20, .26, .40); out = pulse(t, .24, .40, .74, .97); sh = math.sin(2 * math.pi * 8 * t) * pulse(t, .34, .42, .64, .78); stamp = pulse(t, .44, .52, .54, .60)
        p.move('hips', 0, -.03 - .03 * out, -.06 * up + .06 * out); p.rot('hips', 1.5 * up - 2 * out); p.spread(spine, 2 * up - 3 * out); p.spread(neck, 16 * up - 11 * out, 2 * sh, 2 * sh); p.rot('head', 6 * up - 9 * out, 1.5 * sh, 3 * sh + 5 * out); p.rot('jaw', 21 * out + 2 * sh); p.scale('ribs', 1 + .05 * up - .02 * out, 1 + .04 * up, 1)
        for i, b in enumerate(tail): p.rot(b, -3 * out, 7 * math.sin(2 * math.pi * 2 * t - i * .7) * out)
        for l in ('leg_l', 'leg_r', 'arm_l'): plant(p, A.legs[l])
        plant(p, A.legs['arm_r'], dy=.24 * stamp, dz=.10 * stamp, pitch=30 * stamp, toe=25 * stamp)
    return quad_clips(A, F, H, TIPS, 3, 2, 5, base,
        walk=dict(T=1.45, duty=.66, L=1.10, lift=.15, phases=dict(leg_l=0, arm_l=.25, leg_r=.5, arm_r=.75), bob=.016, sway=.06, roll=2.4, yaw=3.2, nod=2.4, drop=.05, narrow=.10, tail_yaw=18, jaw=.4),
        run=dict(T=.52, duty=.26, L=1.72, lift=.40, phases=dict(leg_l=0, leg_r=.12, arm_l=.46, arm_r=.58), bob=.0, sway=.02, roll=1.6, yaw=1.8, nod=0, drop=.14, bound=.10, rock=6.5, narrow=.12, tail_yaw=8, tail_up=16, scap=.09, jaw=3, low=17, heel=(-8, 30)),
        idle=dict(sway=.05, look=16, graze=16, tail=26), call=call)
