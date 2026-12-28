"""Dimetrodon limbatus, Early Permian, 3.3 m: a synapsid, nearer to mammals than to dinosaurs. Barrel trunk low on half-erect legs, deep narrow skull with a step in the
tooth row and two canines, and one thin sail of skin over long neural spines. Sculpted three times life size and shrunk (SCALE)."""
from _quad import *
from deinosuchus import jaws, paw, toes_up

SCALE = 1 / 3
META = dict(length=3.3, height=1.9, gait='quad', headSize=.55)
VOXEL, VOXEL1, DETAIL = .010, .016, .24
MASK = [1, .25, 0, 0, .2, .35, .12]
HEAD, PITCH, OPEN, JAW = (0, 1.94, 2.50), 9, 22, (0, -.24, .02)
FACE = ((0, 1.72, 3.20), .86)
F = [(.50, 1.30, 1.55), (1.15, .98, 1.27), (1.0, .23, 1.50), (1.05, .070, 1.70)]
H = [(.42, 1.48, -1.35), (1.10, 1.08, -.98), (.95, .25, -1.32), (1.01, .072, -1.05)]
TIPS = (1.10, .03, 2.00), (1.09, .03, -.66)
BODY = [(0, .70, -5.95, .012, .02, .02), (0, .74, -5.2, .045, .05, .05), (0, .85, -4.4, .085, .095, .10), (0, 1.02, -3.6, .140, .165, .175), (0, 1.22, -2.9, .22, .255, .275), (0, 1.39, -2.3, .33, .35, .39), (0, 1.50, -1.75, .46, .45, .52, 2.1), (0, 1.55, -1.1, .60, .52, .65, 2.1),
        (0, 1.56, -.4, .70, .57, .73, 2.15), (0, 1.57, .3, .735, .60, .76, 2.15), (0, 1.59, 1.0, .67, .58, .74, 2.15), (0, 1.65, 1.6, .51, .49, .62, 2.1), (0, 1.75, 2.05, .385, .40, .48), (0, 1.84, 2.42, .32, .34, .40), (0, 1.90, 2.72, .28, .30, .34)]
SP, NK, TL = [(1.56, -.60), (1.57, .15), (1.60, .90)], [(1.70, 1.70), (1.80, 2.12)], [(1.50, -1.90), (1.32, -2.50), (1.13, -3.15), (.97, -3.80), (.84, -4.45), (.75, -5.15)]
ROW = lambda z, j: np.interp(z, [b[2] for b in BODY], [b[j] for b in BODY])
SAIL = np.array([(2.34, 2.26), (2.24, 3.00), (2.00, 3.88), (1.56, 4.74), (.96, 5.36), (.25, 5.66), (-.42, 5.56), (-1.05, 5.10), (-1.58, 4.38), (-1.98, 3.48), (-2.30, 2.55), (-2.58, 1.86)])       # z, height of the edge
SPINES = np.linspace(2.20, -2.28, 21)
sail_y = lambda z: pchip(-SAIL[:, 0], SAIL[:, 1:2], -np.atleast_1d(z))[:, 0]
# skull, mouth shut: roof, tooth line with the step behind the front teeth, half width
Z = [-.12, .05, .22, .40, .60, .80, .98, 1.10, 1.19, 1.28, 1.35, 1.40, 1.435, 1.457]
W = [.24, .29, .305, .290, .240, .200, .184, .172, .152, .150, .136, .112, .076, .030]
TOP = [.20, .30, .36, .37, .335, .265, .180, .118, .068, .008, -.052, -.110, -.162, -.212]
LIP = [-.20, -.20, -.19, -.225, -.300, -.355, -.345, -.305, -.255, -.280, -.297, -.296, -.288, -.278]
ZJ = [-.12, .05, .25, .45, .65, .85, 1.02, 1.15, 1.26, 1.35, 1.395]
WJ = [.21, .25, .27, .248, .200, .160, .138, .130, .118, .082, .035]
BOT = [-.40, -.53, -.575, -.560, -.545, -.545, -.555, -.550, -.520, -.460, -.415]

def sculpt(S):
    S.tube('body', BODY, 'body'); r = np.random.default_rng(5)
    S.blob('ilium', (.28, 1.88, -1.35), (.20, .20, .46), 'body', .18); S.tube('epaxial', [(.0, 1.10, -3.4, .02), (.08, 1.40, -2.6, .11), (.15, 1.78, -1.7, .17), (.18, 1.93, -.6, .20), (.18, 1.97, .4, .20), (.16, 1.96, 1.2, .18), (.12, 1.98, 1.9, .14), (.08, 2.06, 2.45, .10)], 'body', .15)
    S.muscle('scapula', [(.52, 1.20, 1.72), (.66, 1.58, 1.45), (.40, 1.92, 1.00)], .16, 'body', .28, flat=.55, tendon=.25); S.blob('pectoral', (.20, 1.14, 1.40), (.38, .20, .46), 'body', .25, pitch=-4); S.blob('gut', (0, 1.02, -.10), (.56, .28, .95), 'body', .25)
    S.muscle('cfl', [(.0, 1.08, -3.5), (.16, 1.14, -2.8), (.33, 1.28, -2.1), (.48, 1.34, -1.45)], .23, 'body', .12, flat=.7, belly=.75, tendon=.05); S.muscle('neck_side', [(.46, 1.56, 1.55), (.36, 1.74, 2.05), (.26, 1.92, 2.62)], .20, 'body', .13, flat=.8, tendon=.6); S.muscle('nape', [(.10, 2.06, 1.95), (.13, 2.12, 2.35), (.12, 2.12, 2.68)], .13, 'body', .12, tendon=.7); S.muscle('throat', [(.10, 1.20, 1.75), (.12, 1.36, 2.15), (.11, 1.54, 2.60)], .15, 'body', .12, tendon=.6)
    # sail: one sheet over the neural spines, the edge dips a little between the tips
    zs = np.linspace(2.34, -2.55, 100); w = np.interp(zs, SPINES[::-1], np.arange(len(SPINES))[::-1]); top = sail_y(zs) - .012 * np.abs(np.sin(w * math.pi)) * (1 + .8 * np.sin(zs * 2.9)) + .022 * np.sin(zs * 4.3 + 1)
    S.plate('sail', [(2.25, 1.95), *zip(zs, top), (-2.4, 1.45)], (0, 0, 0), 'body', rim=.015, mid=.034, soft=1.2, k=.14)
    for z in SPINES:
        t = float(sail_y(z)[0]) - .02; b = float(ROW(z, 1) + ROW(z, 4)) - .05; o = z * .90 + r.uniform(-.015, .015); S.tube('nspine', [(0, b, o, .070, .080), (.0, mix(b, t, .35), mix(o, z, .30), .046, .050), (0, mix(b, t, .75), mix(o, z, .72), .034, .038), (0, t, z, .024, .026)], None, .040, 'line', amp=.017, up=UP)
    head(S); limbs(S)
    for i in range(6): z = 1.72 + .13 * i; w, y, q = ROW(z, 3), ROW(z, 1), ROW(z, 5); S.line('fold', [(w * 1.06 * math.sin(a), y - q * 1.1 * math.cos(a), z + .14 * math.cos(a) + r.uniform(-.01, .01)) for a in np.linspace(0, 1.6, 8)], -.010 * r.uniform(.5, 1.4), .024)
    for i in range(6): z = .85 - .30 * i; S.line('rib', [(.52, 1.98, z + .02), (.72, 1.66, z - .05), (.70, 1.30, z - .04), (.46, .98, z + .06)], .0045, .080)
    for i in range(5): z = -.70 - .055 * i; S.line('fold', [(.62, 1.72, z - .04), (.66, 1.42, z), (.52, 1.10, z + .05)], -.007 * r.uniform(.5, 1.4), .028)

def head(S):
    with S.at(HEAD, PITCH):
        J = jaws(S, Z, W, TOP, LIP, ZJ, WJ, BOT, JAW, OPEN, .024, .32, n=2.7, taper=.20, wall=2.9, k=.06); next(J)
        S.muscle('adductor', [(.235, .04, .02), (.265, -.16, .10), (.23, -.40, .16)], .115, 'head', .08, flat=.6, tendon=.6); S.muscle('temporal', [(.13, .24, -.06), (.20, .22, .10), (.21, .10, .20)], .09, 'head', .09, flat=.7); S.blob('jowl', (.17, -.42, .02), (.10, .14, .20), 'jaw', .10, pitch=-8)
        S.blob('fenestra', (.338, .030, .150), (.040, .110, .080), None, .10, 'sub', yaw=8, pitch=14)                                   # the one temporal opening, a soft hollow behind the eye
        S.tube('brow_ridge', [(.185, .235, .16, .034, .028), (.226, .262, .34, .044, .034), (.180, .225, .52, .036, .028), (.120, .130, .76, .024, .018)], 'head', .10); S.tube('face_ridge', [(.240, .02, .42, .03, .03), (.195, -.05, .74, .03, .03), (.155, -.13, .98, .022, .022)], 'head', .12); S.blob('jugal', (.292, -.09, .33), (.035, .045, .16), 'head', .07, yaw=-8)
        S.tube('bridge', [(0, np.interp(z, Z, TOP) - q * .72 * np.interp(z, Z, W) + .020, z, .72 * np.interp(z, Z, W)) for z, q in ((.42, 1.3), (.66, 1.05), (.90, 1), (1.14, 1), (1.30, 1), (1.40, 1))], 'head', .10)          # round roof along the slope of the snout
        S.blob('maxilla', (.150, -.22, .97), (.050, .085, .16), 'head', .07, yaw=-5); S.blob('nose', (.070, -.105, 1.29), (.056, .050, .085), 'head', .06, yaw=-14, pitch=34)
        next(J, None)
        with S.at(JAW, OPEN): S.tube('tongue', [(0, -.14, .28, .13, .04, .05), (0, -.17, .55, .11, .036, .05), (0, -.17, .85, .075, .028, .04), (0, -.14, 1.05, .035, .018, .03)], 'jaw', .02)
        eye(S, (.236, .160, .375), .050, (.93, .10, .34), brow=.8, open_=(.36, .32)); S.blob('nostril', (.126, -.088, 1.325), (.013, .015, .026), None, .012, 'sub', yaw=-20, pitch=35); S.line('nostril_rim', [(.14, -.12, 1.31), (.145, -.09, 1.28), (.13, -.05, 1.30), (.115, -.055, 1.345)], .007, .014)
        teeth(S)

def teeth(S):
    lip = lambda z: float(np.interp(z, Z, LIP)); f = lambda a, z: float(np.interp(z, Z if a is W else ZJ, a))
    for i, (z, l) in enumerate([(1.415, .090), (1.360, .115), (1.300, .110), (1.240, .080), (1.085, .215), (.990, .180), (.905, .095), (.838, .098), (.775, .092), (.715, .086), (.658, .080), (.604, .074), (.553, .066), (.505, .060), (.460, .052)]):
        big = i in (4, 5); l *= 1 + .07 * math.sin(i * 2.4); q = .012 + .135 * l; x = f(W, z) - .022; y = lip(z); horn(S, [(x, y + .03, z, q * .85, q), (x + .010, y - l * .30, z + .004, q * .76, q * .95), (x + .010, y - l * .70, z - .10 * l, q * .48, q * .62), (x + .004, y - l, z - .30 * l, .003, .003)], TOOTH, 'head', 8, 7, up=(0, 0, 1)); S.extra[-1]['keep'] = big
    with S.at(JAW, OPEN):
        for i, (z, l) in enumerate([(1.350, .080), (1.295, .125), (1.235, .135), (1.175, .090), (1.040, .058), (.945, .062), (.870, .068), (.805, .068), (.745, .066), (.687, .064), (.630, .060), (.578, .056), (.528, .050), (.480, .046)]):
            l *= 1 + .07 * math.sin(i * 3.1); q = .011 + .135 * l; x = f(WJ, z) - .032; y = lip(z) - JAW[1]; horn(S, [(x, y - .03, z, q * .85, q), (x + .004, y + l * .30, z + .004, q * .76, q * .95), (x + .003, y + l * .70, z - .08 * l, q * .48, q * .62), (x, y + l, z - .24 * l, .003, .003)], TOOTH, 'jaw', 8, 6, up=(0, 0, 1))

def limbs(S):
    a, b, c, d = map(np.array, F); r = np.random.default_rng(8)
    S.tube('uparm', [(.44, 1.40, 1.57, .20, .25, .26), (*a, .21, .24, .25), (*mix(a, b, .5), .175, .195, .20), (*b, .140, .155, .155)], 'arm', .16, up=UP, cap=(.16, .09)); S.muscle('deltoid', [(.56, 1.52, 1.66), (.92, 1.28, 1.52), (1.14, 1.00, 1.36)], .135, 'arm', .10, flat=.8, tendon=.4); S.muscle('triceps', [(.56, 1.26, 1.18), (.92, 1.12, 1.14), (1.18, .94, 1.16)], .145, 'arm', .10, flat=.8, tendon=.4)
    S.blob('olecranon', (1.19, .97, 1.15), (.060, .070, .065), 'arm', .06); S.tube('forearm', [(*b, .135, .148, .150), (*mix(b, c, .42), .122, .138, .142), (*c, .096, .096, .100)], 'arm', .07, up=UP); S.muscle('extensor', [(1.20, .94, 1.36), (1.14, .62, 1.46), (1.04, .30, 1.56)], .080, 'arm', .06, flat=.85, tendon=.4); S.muscle('flexor', [(1.12, .90, 1.18), (1.05, .60, 1.26), (.98, .30, 1.42)], .080, 'arm', .06, flat=.85, tendon=.4)
    paw(S, 'arm', c, d, .165, .090, [(-38, .20, 1), (-17, .25, 1), (2, .29, 1), (21, .29, 1), (46, .21, 1)], .046, claw=1.05)
    a, b, c, d = map(np.array, H)
    S.tube('thigh', [(.38, 1.54, -1.36, .24, .33, .36, 2.1), (*a, .26, .33, .36, 2.1), (*mix(a, b, .5), .22, .26, .29, 2.1), (*mix(a, b, .85), .175, .185, .20), (*b, .152, .162, .170)], 'leg', .17, up=UP, cap=(.16, .09)); S.muscle('quad', [(.46, 1.70, -1.05), (.84, 1.42, -.88), (1.12, 1.12, -.86)], .165, 'leg', .10, flat=.85, tendon=.4); S.muscle('hamstring', [(.48, 1.38, -1.72), (.82, 1.14, -1.46), (1.08, .94, -1.12)], .165, 'leg', .11, flat=.8, tendon=.35)
    S.tube('shin', [(*b, .150, .160, .168), (*mix(b, c, .42), .130, .138, .152), (*c, .102, .100, .106)], 'leg', .07, up=UP); S.muscle('gastroc', [(1.10, 1.00, -1.10), (1.05, .66, -1.28), (.96, .32, -1.40)], .120, 'leg', .07, flat=.85, tendon=.3, belly=.35); S.muscle('tibialis', [(1.14, 1.02, -.92), (1.08, .66, -1.04), (.98, .32, -1.22)], .080, 'leg', .06, flat=.85, tendon=.4)
    S.blob('heel', (.94, .17, -1.40), (.075, .095, .085), 'leg', .07); paw(S, 'leg', c, d, .175, .098, [(-24, .22, 1), (-8, .30, 1), (6, .35, 1), (21, .37, 1), (44, .27, 1)], .048, claw=1.05)
    for (x, y, z), w, n, J in ((F[1], .155, 5, F), (F[2], .102, 4, F), (H[1], .170, 5, H), (H[2], .108, 4, H)):
        for i in range(n): yy = y + (i - n / 2) * .046; g = lambda k: np.interp(yy, [J[2][1], J[1][1], J[0][1]], [J[2][k], J[1][k], J[0][k]]); S.line('fold', [(g(0) + w * math.sin(q), yy + .015 * math.cos(q * 2 + i), g(2) + w * math.cos(q)) for q in np.linspace(-.1, 2.7, 7)], -.007 * r.uniform(.5, 1.5), .016)

def rig(K):
    J = V3(*HEAD) + rot(PITCH) @ V3(*JAW)
    rig_quad(K, (1.52, -1.32), SP, NK, HEAD, (J, J + rot(PITCH + OPEN) @ V3(0, 0, 1.4)), TL, BODY[0][:3], F, H, TIPS, ((.45, 1.35, -.10), (.65, .62, 1.05)), throat=('neck2', (0, 1.45, 2.35), (.32, .30, .45)), soft=.08, head_soft=.03); base_weights = K.weights
    def weights(S, P):
        """The front of the sail stays with the trunk when the neck bends."""
        W = base_weights(S, P); f = step(.05, .90, P[:, 1] - ROW(P[:, 2], 1) - ROW(P[:, 2], 4)).astype(np.float32); f = f * (P[:, 2] < 2.45); n = [K.names.index(b) for b in ('neck1', 'neck2')]
        W[:, K.names.index('spine3')] += f * W[:, n].sum(1); W[:, n] *= 1 - f[:, None]; return W
    K.weights = weights
TRIS = (28000, 5800); KEEP_DENSE = True
DENSE = [((0, 1.72, 3.25), (.36, .62, .85), .85), ((.27, 2.05, 2.88), (.11, .11, .11), 1), ((1.07, .06, 1.82), (.30, .16, .34), .5), ((1.05, .06, -.86), (.30, .16, .36), .5)]
UV = quad_uv(6, 3, 2, F, H, throat=True, head=1.5)

def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up = T.up; head = np.clip(T.region('head', 'jaw'), 0, 1); limb = np.clip(T.region('arm*', 'leg*'), 0, 1); body = (1 - head) * (1 - limb) * T.skin; n, n2 = T.noise(.8, 4), T.noise(3.2, 4, seed=2); q = local(T, HEAD, PITCH, 1); q[:, 0] = np.abs(q[:, 0]); tile = lambda h: np.tile(rgb(h), (len(z), 1))
    ax, top = ROW(z, 1), ROW(z, 1) + ROW(z, 4); edge = sail_y(np.clip(z, -2.55, 2.34)); sh = y - top; sail = step(.06, .30, sh + .03 * n2) * (z > -2.6) * (z < 2.45) * body; sv = np.clip(sh / np.maximum(edge - top, .15), 0, 1.05)
    # warm brown-grey hide, buff below; large faint dapples on the flank
    rel = (y - ax) / np.maximum(.06, np.where(y > ax, ROW(z, 4), ROW(z, 5))); s = mix(mix(np.minimum(rel, 1) * .8 + .28 * up * (1 - sail), up * .8 + .25 + .3 * (y - .8), limb), (q[:, 1] + .20) * 2.4 + .25 * up, head) + .16 * n + .05 * n2
    own = mix(mix(tile('#c0a378'), tile('#886a4d'), step(-.62, -.05, s)), tile('#5c4836'), step(.0, .75, s)) * (1 + .06 * n + .05 * n2)[:, None]; blot = step(.05, .55, T.noise(1.5, 3, seed=5) + .25 * n2) * step(-.5, .1, s) * (1 - sail)
    d = skin(T, own, own, own, blot * .60, '#443326', scale=.026, amp=.75, wrinkle=.6, feature=.12, crack=.08, grain=.20, mud='#6d5842', mud_height=.30, mouth_color='#a8615a', claw=('#2f2721', '#8a7862'), tooth=('#ece2c8', '#9a7a4c'), iris=('#b9792a', '#4a270c'), pupil=.34, rough=.60, form=.26); c = d['color']; w = T.skin * (1 - T.mouth)
    # sail: ochre at the root, a broad rust arc, a soft cream arc under a darker rim; colour runs along the spines
    v = sv + .07 * n + .035 * T.noise(2.2, 3, seed=8) + .03 * np.sin(z * 4.7 * 2); rib = step(.060, .012, T.dist('nspine')); g = T.noise(3., 4, seed=8, stretch=(1, .35, 1)); ves = np.clip(T.noise(5., 4, ridged=True, seed=3, stretch=(1, .5, 1.3)), 0, 1) ** 2
    web = mix(tile('#6f5740'), tile('#97744a'), step(.02, .34, v)); web = mix(web, tile('#85523b'), step(.18, .56, v)); web = mix(web, tile('#c2a276'), step(.46, .74, v) * (.50 + .30 * step(-.4, .5, n2 + .5 * n))); web = mix(web, tile('#84503b'), step(.72, .96, v)); web = mix(web, tile('#573528'), step(.93, 1.02, sv + .02 * n2) * .7)
    web = web * (1 + .12 * g - .14 * ves + .05 * n2)[:, None]; web = mix(web, web * F32([.80, .74, .70]), rib * .55); c[:] = mix(c, web, sail); d['thin'] = .40 * sail * step(.10, .45, sh) * (1 - .65 * rib) * (1 - .3 * ves); d['height'] = d['height'] * (1 - .70 * sail) - .0022 * ves * sail; d['rough'] = d['rough'] - .08 * sail
    # belly: fine cross rows of small scutes
    low = step(-.50, -.85, up) * body; e = np.abs(z / .075 - np.floor(z / .075) - .5) * 2; d['height'] = d['height'] - .004 * step(.72, 1, e) * low; c[:] = c * (1 - .14 * step(.65, 1, e) * low)[:, None]
    # head: darker mask through the eye, pale lips and throat
    m = head * w; r = np.abs(q[:, 1] - np.interp(q[:, 2], [-.1, .375, .9, 1.4], [.10, .165, .02, -.14])) + .03 * n2; c[:] = mix(c, rgb('#4b392d'), step(.115, .03, r) * m * step(1.30, .9, q[:, 2]) * .55); lipz = np.interp(q[:, 2], Z, LIP); c[:] = mix(c, rgb('#a98a64') * (1 + .2 * T.noise(18, 3))[:, None], step(.13, .02, np.abs(q[:, 1] - lipz)) * m * step(.15, .4, q[:, 2]) * .38); d['height'] *= 1 - .40 * m; c[:] = c * (1 - .20 * T.region('jaw') * w)[:, None]
    gum = step(.020, .004, T.dist('mouth', False)) * head * T.skin * (1 - T.mouth); c[:] = mix(c, rgb('#8a5a4c'), gum * .6); c[:] = mix(c, c * .10, step(.008, -.006, T.dist('nostril', False)) * T.skin); d['height'] *= step(-.008, .02, T.dist('almond', False)) * .999 + .001; c[:] = np.clip(c, 0, 1); lids(T, d, .050); T.ao = mix(T.ao, np.maximum(T.ao, .72), T.mouth); return d

def base(p): p.rot('jaw', -OPEN)
def clips(A):
    def idle(p, t):
        """Stands and looks about, breathing slowly; once the snout goes down to smell the ground."""
        base(p); b = wave(t, 0, 3); s = wave(t, .1); look = pulse(t, .06, .16, .28, .38) - .8 * pulse(t, .74, .82, .90, .98); down = pulse(t, .40, .50, .64, .74)
        p.move('hips', .05 * s, -.05 + .012 * b, 0); p.rot('hips', .3 * b, 1.6 * s, .8 * s); p.spread(['spine1', 'spine2', 'spine3'], 1.5 * down, -2 * s, -.8 * s); p.scale('ribs', 1 + .024 * b, 1 + .018 * b, 1); p.scale('throat', 1 + .03 * b)
        p.steady(['neck1', 'neck2', 'head'], .8); y = 20 * look + 6 * down * wave(t, 0, 2); p.rot('neck1', 6 * down, .3 * y); p.rot('neck2', 14 * down, .7 * y); p.rot('head', 9 * down + .8 * wave(t, .2, 2), 13 * look, 4 * look); p.rot('jaw', 1.2 + 1.2 * b * down)
        for i in range(6): p.rot(f'tail{i + 1}', .4 * b, (2 + 1.6 * i) * wave(t, .10 + .08 * i) + 1.5 * (i - 2))
        A.stand(p)
    def call(p, t, spine, neck, tail):
        """Threat: rises on the fore legs, turns the sail, jaws wide, a shaking hiss."""
        base(p); up = pulse(t, .02, .16, .22, .36); out = pulse(t, .20, .38, .74, .97); sh = math.sin(2 * math.pi * 10 * t) * pulse(t, .36, .44, .64, .78)
        p.move('hips', 0, -.08 * up - .06 * out, -.08 * up + .06 * out); p.rot('hips', 1 * up - 4 * out, -4 * out, .6 * sh); p.spread(spine, 1 * up - 3 * out, -6 * out, .8 * sh); y = 14 * out + 1.5 * sh; p.rot('neck1', 2 * up - 4 * out, .2 * y); p.rot('neck2', 6 * up - 15 * out, .8 * y); p.rot('head', 6 * up - 15 * out, 6 * out, 2.5 * sh); p.rot('jaw', 38 * out + 1.5 * sh)
        p.scale('ribs', 1 + .05 * up - .02 * out, 1 + .04 * up, 1); p.scale('throat', 1 + .05 * up + .14 * out + .03 * sh)
        for i, b in enumerate(tail): p.rot(b, 1.5 * out, 6 * out * math.sin(2 * math.pi * 1.5 * (t - .3) - .5 * i) + 3 * out)
        A.stand(p)
    walk = dict(leg_l=0, arm_l=.40, leg_r=.5, arm_r=.90); trot = dict(leg_l=0, arm_l=.47, leg_r=.5, arm_r=.97)
    c = quad_clips(A, F, H, TIPS, 3, 2, 6, base, call=call, call_t=2.6,
        walk=dict(T=.82, duty=.66, L=1.60, lift=.20, phases=walk, bob=.020, sway=.08, roll=2.5, yaw=8, nod=2, drop=.04, narrow=.08, tail_yaw=42, tail_lag=.07, scap=.10),
        run=dict(T=.40, duty=.42, L=1.72, lift=.32, phases=trot, bob=-.045, sway=.05, roll=2.5, yaw=9, nod=2.5, drop=.06, narrow=.14, tail_yaw=36, tail_lag=.07, tail_up=6, scap=.12, jaw=3))
    c.update(walk=toes_up(A, c['walk']), run=toes_up(A, c['run'])); c['idle'] = (8., 80, idle); return c
