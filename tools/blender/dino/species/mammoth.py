"""Mammuthus primigenius, the woolly mammoth, bull, 3.2 m at the shoulder. High domed head, dip behind it, shoulder hump, back sloping to the hips, column legs,
small ears, a trunk to the ground and two spiral tusks. The coat is long hair on alpha cards (hair_paint: locks instead of feathers) over a painted undercoat."""
from _quad import *

META = dict(length=5.4, height=3.5, gait='quad', headSize=1.45, detailNormal=.25, detailColor=.15)
VOXEL, VOXEL1 = .0125, .020
DETAIL = .30; MASK = [.35, .2, 0, 0, .2, .35, .1]
HEAD, OPEN, JAW, JPITCH = (0, 2.78, 1.62), 15, (0, -.56, .24), 40          # occiput; jaw joint relative to it; pitch of the closed jaw
FACE = ((0, 2.55, 2.35), 1.15)
F = [(.46, 2.30, .98), (.54, 1.45, .77), (.51, .50, .90), (.51, .13, .95)]
H = [(.38, 2.12, -1.42), (.48, 1.24, -1.16), (.45, .40, -1.34), (.45, .13, -1.27)]
TIPS = (.51, .04, 1.17), (.45, .04, -1.04)
BODY = [(0, 1.96, -2.20, .20, .26, .40, 2, .1), (0, 2.00, -2.00, .42, .42, .62, 2, .15), (0, 2.02, -1.62, .62, .60, .78, 2.1, .2), (0, 2.03, -1.0, .76, .75, .84, 2.2, .24), (0, 2.08, -.4, .84, .82, .90, 2.2, .28), (0, 2.12, .2, .85, .93, .94, 2.2, .32),
        (0, 2.14, .72, .78, 1.02, .92, 2.2, .36), (0, 2.15, 1.14, .62, .88, .78, 2.1, .34), (0, 2.17, 1.42, .40, .60, .52, 2.1, .2)]
NECK = [(0, 2.20, .80, .52, .60, .62, 2, .2), (0, 2.34, 1.20, .50, .56, .62, 2, .15), (0, 2.46, 1.56, .43, .48, .60, 2, .1), (0, 2.56, 1.86, .36, .40, .50, 2, .1)]
TAIL = [(0, 2.16, -2.12, .12), (0, 1.98, -2.38, .075), (0, 1.66, -2.50, .055), (0, 1.36, -2.53, .045), (0, 1.10, -2.52, .035)]
TRUNK = [(0, 2.86, 2.02, .19, .12, .20), (0, 2.56, 2.22, .235, .17, .24), (0, 2.28, 2.41, .225, .185, .23), (0, 2.02, 2.55, .190, .180, .205), (0, 1.76, 2.62, .165, .160, .175), (0, 1.36, 2.63, .142, .140, .150), (0, .96, 2.60, .121, .120, .128), (0, .60, 2.585, .101, .100, .108), (0, .33, 2.64, .085, .085, .090), (0, .185, 2.77, .073, .070, .076), (0, .205, 2.90, .062, .056, .060), (0, .275, 2.965, .046, .036, .040)]
TJ = [(0, 2.46, 2.36), (0, 2.08, 2.55), (0, 1.62, 2.63), (0, 1.16, 2.62), (0, .74, 2.59), (0, .36, 2.62)]
TUSK = [(.215, 2.06, 2.40, .098), (.245, 1.86, 2.50, .100), (.335, 1.52, 2.69, .097), (.500, 1.21, 2.98, .091), (.715, 1.02, 3.32, .082), (.870, .98, 3.68, .070), (.900, 1.12, 4.03, .055), (.780, 1.38, 4.25, .037), (.610, 1.60, 4.30, .018), (.56, 1.65, 4.30, .003)]
EYE_AT, EYE_R = (.316, -.20, .600), .043

def sculpt(S):
    S.tube('body', BODY, 'body'); S.tube('neck', NECK, 'body', .26, cap=(.2, .1))
    S.blob('hump', (0, 3.00, .64), (.22, .32, .44), 'body', .28); S.blob('ilium', (.34, 2.38, -1.32), (.22, .16, .50), 'body', .30, pitch=14, yaw=-8); S.tube('spine', [(0, 2.38, -1.9, .07), (0, 2.62, -1.5, .09), (0, 2.77, -1.0, .10), (0, 2.88, -.4, .10), (0, 3.02, .2, .11), (0, 3.14, .66, .12), (0, 3.02, 1.1, .11), (0, 2.90, 1.45, .10)], 'body', .22)
    S.muscle('scapula', [(.50, 1.95, 1.16), (.66, 2.30, .94), (.40, 2.86, .50)], .17, 'body', .24, flat=.6, tendon=.6); S.blob('chest', (.18, 1.60, 1.14), (.42, .42, .42), 'body', .28, pitch=16); S.blob('gut', (0, 1.52, -.25), (.70, .46, 1.05), 'body', .3)
    S.muscle('rump', [(.26, 2.36, -1.72), (.36, 1.96, -1.90), (.42, 1.45, -1.58)], .30, 'body', .24, flat=.8, tendon=.6)
    S.tube('tail', TAIL, 'tail', .10)
    head(S); limbs(S); fur(S)

def head(S):
    with S.at(HEAD):
        # dome, concave forehead, broad cheeks; the face leans forward to the root of the trunk
        S.tube('skull', [(0, .36, .30, .340, .31, .35, 2.1), (0, .06, .35, .385, .325, .39, 2.2), (0, -.18, .42, .375, .325, .40, 2.3), (0, -.42, .54, .315, .30, .34, 2.3), (0, -.64, .66, .235, .23, .24, 2.2), (0, -.78, .74, .16, .16, .15)], 'head', .14, up=UP, cap=(.2, .15)); S.blob('dome', (0, .42, .28), (.335, .355, .345), 'head', .16)
        S.blob('temple', (.41, .12, .26), (.055, .17, .14), None, .18, 'sub', yaw=8); S.muscle('zygoma', [(.33, -.16, .12), (.365, -.30, .34), (.30, -.32, .58)], .10, 'head', .16, flat=.7, tendon=.6)
        S.tube('socket', [(.17, -.22, .64, .12, .12), (.205, -.50, .725, .125, .130), (.225, -.72, .765, .126, .128), (.238, -.84, .81, .126, .128)], 'head', .13, up=UP, cap=(.1, .05))      # tusk sheaths beside the trunk
        with S.at(JAW, JPITCH + OPEN): S.tube('jaw', [(0, -.02, -.10, .24, .14, .20, 2.2), (0, -.03, .10, .25, .12, .20, 2.3), (0, -.03, .28, .20, .10, .18, 2.3), (0, -.03, .41, .145, .08, .14, 2.2), (0, -.025, .51, .095, .06, .10, 2.1), (0, -.005, .585, .050, .035, .055)], 'jaw', .03, cap=(.08, .03))
        S.muscle('masseter', [(.31, -.30, .36), (.30, -.52, .28), (.22, -.76, .30)], .13, 'jaw', .10, flat=.65, tendon=.6)
        S.tube('mouth', [(0, -.74, .50, .13, .05, .10, 2.4), (0, -.86, .62, .115, .05, .10, 2.6), (0, -.96, .72, .08, .05, .09, 2.4)], None, .012, 'sub', cap=(.07, .06))
        with S.at(JAW, JPITCH + OPEN): S.tube('mouth', [(0, .09, .22, .125, .06, .07, 2.4), (0, .08, .36, .095, .06, .075, 2.4), (0, .075, .47, .055, .06, .065, 2.2)], None, .012, 'sub', cap=(.06, .05)); S.tube('tongue', [(0, .0, .22, .08, .04, .05), (0, .01, .37, .06, .035, .04), (0, .015, .46, .025, .02, .03)], 'jaw', .02)
        eye(S, EYE_AT, EYE_R, (.90, -.02, .43), brow=.55, open_=(.42, .30))
    S.tube('trunk', TRUNK, 'trunk', .10, up=UP, cap=(.1, .03))
    S.blob('finger', (0, .325, 2.975), (.026, .046, .022), 'trunk', .02, pitch=-20); S.blob('nostril', (.021, .268, 3.005), (.016, .018, .035), None, .008, 'sub', pitch=-30)
    r = np.random.default_rng(4); T = np.array(TRUNK)
    for i, t in enumerate(np.linspace(3.1, 9.5, 40)):                                                          # rings of the trunk: deep in front, closer together towards the tip
        a, k = int(t), t - int(t); q = mix(T[a], T[a + 1], k); d = unit(T[a + 1, :3] - T[a, :3]); f = unit(np.cross((1, 0, 0), d)); f = f if f[2] > 0 or t > 8.5 else -f
        S.line('ring', [q[:3] + V3(q[3] * math.sin(b), 0, 0) + f * q[4] * math.cos(b) - d * .02 * math.sin(b) for b in np.linspace(0, 1.3 if t < 4 else 2.6, 6)], -.010 * r.uniform(.6, 1.3) * q[3] / .15, .016 * (q[3] / .15) ** .5)
    q = np.array([(.08, .06), (.03, .19), (-.09, .25), (-.21, .20), (-.28, .05), (-.27, -.13), (-.20, -.28), (-.11, -.36), (-.03, -.28), (.05, -.10)]); t = np.arange(len(q) + 1.); q = pchip(t, np.r_[q, q[:1]], np.linspace(0, len(q), 29)[:-1])
    S.plate('ear', q, (.415, 2.56, 1.84), 'ear', rim=.012, mid=.022, soft=.07, k=.06, yaw=-34, roll=-6)
    horn(S, [(*p[:3], p[3]) for p in TUSK], HORN, 'head', 14, 30, up=(0, 1, 0), boost=1.1)

def limbs(S):
    a, b, c, d = F
    S.tube('uparm', [(.44, 2.20, 1.02, .22, .32, .34), (.50, 1.85, .92, .235, .29, .31), (*b, .205, .225, .240), (.525, 1.10, .82, .185, .190, .200), (.515, .78, .885, .160, .160, .172), (*c, .158, .160, .168), (.51, .30, .925, .170, .175, .180)], 'arm', .18, up=UP, cap=(.2, .1))
    S.muscle('triceps', [(.52, 2.06, .62), (.60, 1.70, .52), (.56, 1.40, .58)], .17, 'arm', .12, flat=.7, tendon=.45); S.blob('olecranon', (.55, 1.46, .53), (.08, .12, .08), 'arm', .10); S.muscle('extensor', [(.60, 1.50, .88), (.60, 1.15, .95), (.53, .70, 1.0)], .10, 'arm', .09, flat=.8, tendon=.4)
    foot(S, 'arm', c, d, .222, .225, .235, [(-52, .8), (-20, 1.05), (14, 1.1), (46, .95), (78, .75)], .062, claw=.12)
    a, b, c, d = H
    S.tube('thigh', [(.36, 2.05, -1.46, .28, .40, .40, 2.1), (.42, 1.68, -1.32, .29, .37, .39, 2.1), (*b, .225, .245, .260), (.475, .95, -1.17, .185, .190, .205), (.455, .66, -1.275, .158, .158, .170), (*c, .156, .160, .168), (.45, .28, -1.29, .166, .172, .180)], 'leg', .16, up=UP, cap=(.2, .1))
    S.muscle('quad', [(.44, 2.02, -1.06), (.56, 1.60, -.94), (.51, 1.18, -.90)], .17, 'leg', .12, flat=.7, tendon=.45); S.blob('patella', (.49, 1.24, -.86), (.09, .11, .06), 'leg', .08); S.muscle('gastroc', [(.48, 1.20, -1.24), (.47, .92, -1.36), (.45, .55, -1.44)], .11, 'leg', .09, flat=.85, tendon=.35); S.blob('heel', (.45, .40, -1.46), (.08, .11, .06), 'leg', .08)
    foot(S, 'leg', c, d, .200, .225, .235, [(-44, .8), (-14, 1.05), (17, 1.05), (48, .85)], .060, claw=.12)
    r = np.random.default_rng(8)
    for (x, y, z), w, n in ((F[2], .165, 5), (H[2], .163, 5)):
        for i in range(n): yy = y + (i - n / 2) * .06; S.line('fold', [(x + w * math.sin(q), yy + .02 * math.cos(q * 2 + i), z + w * math.cos(q)) for q in np.linspace(-.6, 2.6, 8)], -.009 * r.uniform(.6, 1.4), .020)

def rig(K):
    J = V3(*HEAD) + V3(*JAW)
    rig_quad(K, (2.16, -1.40), [(2.30, -.80), (2.42, -.1), (2.46, .58)], [(2.52, 1.10), (2.66, 1.40)], HEAD, (J, J + rot(JPITCH + OPEN) @ V3(0, 0, 1)), [(2.10, -2.22), (1.84, -2.46), (1.50, -2.52)], TAIL[-1][:3], F, H, TIPS, ((.45, 1.95, -.2), (.80, .95, 1.1)), throat=('neck1', (0, 1.75, 1.42), (.62, .62, .55)), soft=.10)
    body = K.chains['body'][0]; K.chain('body', body[3:], (0, 2.05, -2.25), HEAD, .10, .5); K.chain('tail', body[2::-1], (0, 2.22, -2.05), TAIL[-1][:3], .06, .5)      # a hanging tail needs a chain of its own, or its joint planes cut the belly
    p = 'head'
    for i, q in enumerate(TJ, 1): K.bone(f'trunk{i}', p, q); p = f'trunk{i}'
    K.chain('trunk', [f'trunk{i}' for i in range(1, 7)], (0, 2.75, 2.2), TRUNK[-1][:3], .08, .5); K.bone('ear_l', 'head', (.40, 2.62, 1.86)); K.chain('ear', ['ear_l'], (.40, 2.62, 1.86), (.55, 2.4, 1.65), .05)
    K.bone('skirt_l', 'spine2', (.62, 1.62, -.15)); K.soft('skirt_l', (.72, 1.30, -.15), (.62, .55, 1.15), .85, ['hips', 'ribs', 'spine1', 'spine2', 'spine3'])         # long hair of the flank, swings a little late
TRIS, BODY_MIN = (29500, 6400), .42
KEEP_DENSE, DENSE_BASE = True, .22
DENSE = [((0, 2.45, 2.2), (.50, .85, .6), .75), ((.31, 2.58, 2.22), (.12, .12, .12), 1), ((.0, .3, 2.8), (.2, .3, .35), .9), ((.5, 2.55, 1.7), (.25, .45, .3), .6), ((.51, .2, .95), (.34, .42, .4), .65), ((.45, .2, -1.27), (.34, .42, .4), .65)]
UV = [r if r[0] != 'trunk' else ('trunk', [*r[1], 'skirt_l'], None) for r in quad_uv(3, 3, 2, F, H, throat=True, head=1.35)] + [('snout', [f'trunk{i}' for i in range(1, 7)], None, 1.2), ('ear', ['ear_l'], None, 1.)]

# ---------------------------------------------------------------- hair
lin = lambda c: np.asarray(c) ** 2.2
def hair_paint(T, d, locks=5.5, depth=1.):
    """feather_paint, then variant 7 repainted as hair: a card is a few wavy locks, each a sheaf of fine strands that ends in a point of its own."""
    feather_paint(T, d); m = (T.mat == FEATHER) & (T.aux[:, 0] >= 7); a, v = T.aux[m, 0], T.aux[m, 1]; u = (a - 7) / .99 * 2 - 1; q = lambda *c: F32(np.stack([np.broadcast_to(x, v.shape) for x in c], 1)); h = lambda k, s: np.modf(np.abs(np.sin(k * 12.9898 + s) * 43758.5453))[0]
    w = u + .10 * np.sin(v * 5.2 + 1) * v + .05 * fbm(q(u * 2, v * 3, 0), 2); x = w * locks + .35; k = np.floor(x); c = np.abs(x - k - .5) * 2; end = (.60 + .40 * h(k, 1.7)) * np.sqrt(np.clip(1 - .55 * u * u, .2, 1)); t = v / end
    wide = np.where(t < .35, 1.12, 1.12 * np.sqrt(np.clip(1 - (np.maximum(t - .35, 0) / .65) ** 1.7, 0, 1))); fine = fbm(q(x * 3.6 + .8 * np.sin(v * 7 + k), v * 1.3, 3), 3, .6); al = step(-.10, .10, wide - c + .20 * fine * step(.2, .5, t) * step(.95, .7, t)) * (t < 1) * step(1.0, .90, np.abs(u)) * step(-.01, .02, v)
    tone = h(k, 5.1); lum = (.62 + .30 * step(0, .8, v)) * (.90 + .20 * tone) + depth * .42 * fine - depth * .24 * step(.45, 1.05, c / np.maximum(wide, .1)) * step(.05, .4, v)
    d['alpha'][m] = al; d['color'][m] = np.clip(lum, .05, 1)[:, None] * F32([1, .985, .96]); d['rough'][m] = .74 + .10 * np.abs(fine); d['height'][m] = .010 * fine + .012 * (1 - c * c); return d

def coat(P, N):
    """Colour of the coat (sRGB) at points of the body, for the undercoat and the locks on it."""
    P, N = F32(P), F32(N); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; C = lambda h: np.tile(rgb(h), (len(P), 1)); n = fbm(P * F32([1.1, .45, 1.1]), 3); n2 = fbm(P * F32([4, 1.1, 4]) + 9, 3)
    c = mix(C('#4e3325'), C('#69452d'), step(2.75, 1.95, y + .35 * n)); c = mix(c, C('#92673b'), step(1.75, 1.10, y + .30 * n) * step(.35, .6, x) * step(1.1, .5, z) * step(-1.7, -1.1, z)); c = mix(c, C('#7a5133'), step(.85, 1.25, z) * step(2.15, 1.5, y + .3 * n) * .8)
    leg = step(1.35, 1.0, y); c = mix(c, C('#5a3d2a'), leg * .85); hd = step(1.35, 1.75, z); c = mix(c, C('#5c3f2d'), hd * step(2.95, 2.6, y)); c = mix(c, C('#6f4a2e'), hd * step(2.55, 3.5, y + .5 * n + .3 * n2)); c = mix(c, C('#452e22'), step(-2.2, -2.45, z) * step(1.7, 1.2, y))
    return np.clip(c * (1 + .20 * n + .28 * n2)[:, None] * F32([.96, .99, .94]), 0, 1)

def fur(S):
    J = Sculpt(); J.__dict__.update({**S.__dict__}); J.done(); E = V3(*HEAD) + V3(*EYE_AT)
    def flow(p):
        x, y, z = p
        if z > 1.45 and y > 2.75: return V3(.55 * float(step(0, .15, x)), -1, .55 * float(step(1.75, 2.1, z)) - .5 * float(step(1.95, 1.6, z)))       # topknot: falls to all sides from the crown
        return V3(.40 * float(step(2.3, 2.9, y)) * float(step(.02, .30, x)), -1, -.42 * float(step(1.2, 2.6, y)))
    def long(P):
        """Length of the hair (m)."""
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; l = np.interp(y, [1.0, 1.35, 1.9, 2.6, 3.2], [.40, .66, .60, .44, .40]); l = np.where(y < 1.12, np.interp(y, [.30, .7, 1.12], [.13, .24, .40]), l); hd = step(1.50, 1.80, z); l = mix(l, np.interp(y, [1.7, 2.1, 2.4, 2.8, 3.05, 3.4], [.34, .28, .23, .27, .36, .38]), hd); l = np.where(J.eval(P, 'ear') < .02, .19, l)
        return np.where((z < -2.25) & (y < 2.0), np.interp(y, [1.1, 1.9], [.45, .16]), l)
    size = lambda P: (lambda l: np.interp(l, [.12, .15, .25, .45, .66], [.044, .046, .050, .060, .068]))(long(np.atleast_2d(P)))
    def keep(P, N):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; face = (z > 2.04) & (y < 2.86 + .10 * np.sin(x * 21)) | (z > 1.98) & (y < 2.3); under = (N[:, 1] < -.80) & (y > 1.0) & (z < .35)
        return (y > .36) & ~face & ~under & (np.linalg.norm(P - E, axis=1) > .18) & (J.eval(P, 'trunk') > .02) & (np.abs(J.part('mouth', P)[0]) > .03)
    def card(p, n, r):
        l = float(long(p[None])[0]) * r.uniform(.85, 1.15); w = l * .26 + .024; f = unit(flow(p)); t = unit(f - n * (f @ n) + 1e-6); low = float(step(.15, -.45, n[1])) * float(step(2.2, 1.7, p[1])) * (p[1] > 1.02)
        d = unit(mix(t, unit(V3(n[0] * .10, -1, n[2] * .06)), low) + r.normal(0, .055, 3)); nn = unit(n - d * (n @ d)); c = lin(coat(p[None], n[None])[0]) * r.uniform(.90, 1.10)
        lift = r.uniform(.02, .07)
        while lift < .8 and J.eval(np.array([p + unit(d + nn * lift) * l * q for q in (.4, .7, 1.)])).min() < .012: lift += .06             # hollows (neck, behind the ear): keep the lock above the skin
        d = unit(d + nn * lift); nn = unit(n - d * (n @ d)); return dict(p=p - n * .012, d=d, n=nn, l=l, w=w * r.uniform(.85, 1.15), var=7, c=c * .95, c2=c * r.uniform(1.18, 1.42) * (.90 if p[2] > 1.5 else 1), curve=-.06, N=unit(n + V3(0, .25, 0)))
    near = tufts(S, size, card, keep, h=.05, tries=7); low = lambda c: c['l'] > .50 and c['p'][1] < 1.75; side = lambda c: low(c) and -1.02 < c['p'][2] < .62
    for part, k, b in (([c for c in near if not low(c)], 1, 'auto'), ([c for c in near if low(c) and not side(c)], 2, 'auto'), ([c for c in near if side(c)], 2, 'skirt_l')): feathers(S, part, lod=0, segs=k, sides=1, bone=b)       # the flank skirt never follows the thigh
    feathers(S, [dict(c, w=c['w'] * 1.9, l=c['l'] * 1.12) for c in tufts(S, lambda P: size(P) * 2.35, card, keep, h=.06, tries=9)], lod=1, segs=1, sides=1)

def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; d = skin(T, '#4e4037', '#5d4c40', '#6d5a4a', scale=.026, amp=.35, wrinkle=.8, feature=0, crack=.12, grain=.15, form=.2, mud='#6b5a49', mud_height=.22, claw=('#3f352c', '#7d6d59'), iris=('#7a4a20', '#2c1608'), pupil=.34, rough=.72, mouth_color='#a5655f'); c = d['color']
    tr = T.region('trunk*'); ear = T.region('ear'); E = F32(V3(*HEAD) + V3(*EYE_AT)); er = np.linalg.norm((P - E) * F32([1, 1.2, 1]), axis=1)
    k = .5 * T.noise(11, 4, stretch=(1.6, .16, 1.6), seed=3) + .8 * T.noise(36, 3, stretch=(1.4, .11, 1.4)); bare = np.clip(step(.44, .30, y + .05 * k) + step(.10, .05, er + .03 * k) + step(.30, .16, y) + .75 * tr * step(-.1, -.6, T.N[:, 2]), 0, 1); f = (1 - bare) * T.skin * (1 - T.mouth); short = np.clip(tr + ear + step(2.05, 2.25, z), 0, 1)
    fz = coat(P, T.N) * (.80 + .30 * k)[:, None]; fz = mix(fz, fz * F32([1.04, .99, .94]), short); c[:] = mix(c, fz, f * mix(.96, .80, tr)); d['height'] = mix(d['height'], .016 * k * mix(1, .45, short), f * mix(1, .7, tr)); d['rough'] = mix(d['rough'], .86, f)
    ring = T.dist('ring'); c[:] = mix(c, c * .74, step(.020, .004, ring) * tr * T.skin * .7); c[:] = mix(c, c * .10, step(.004, -.004, T.dist('nostril', False)) * T.skin)
    c[:] = mix(c, c * .55, step(.13, .045, er) * T.skin * (1 - T.mouth) * .7); d['height'] *= step(-.006, .02, T.dist('almond', False)); lipline(T, d, .018, .6); lids(T, d, EYE_R)
    m = T.mat == HORN; a, b = T.aux[m, 0], T.aux[m, 1]; g = np.stack([np.cos(b * 2 * math.pi), np.sin(b * 2 * math.pi)], 1); fib = fbm(np.c_[g * 8, a * 5], 4); blot = fbm(P[m] * 4, 4); crack = step(.62, .85, fbm(np.c_[g * 7, a * 2.4 + 5], 4, .5, True))       # tusk: ivory, stained root, worn tip, long drying cracks
    iv = mix(np.tile(rgb('#b6a07a'), (len(a), 1)), rgb('#94754a'), np.clip(step(.30, .0, a + .08 * blot) + .45 * step(.05, .5, blot), 0, 1)); iv = mix(iv, rgb('#4f3722'), np.clip(step(.13, .03, a + .03 * fib) * .8 + crack * .40, 0, 1)); iv = mix(iv, rgb('#86684a'), step(.80, 1., a + .10 * blot) * .6)
    c[m] = np.clip(iv * (1 + .16 * fib + .05 * np.sin(a * 120 + 3 * fib))[:, None], 0, 1); d['rough'][m] = np.clip(.36 + .22 * step(.25, 0, a) + .2 * crack + .10 * blot, .2, 1); d['height'][m] = .003 * fib - .004 * crack
    return hair_paint(T, d)

# ---------------------------------------------------------------- clips
def base(p): p.rot('jaw', -OPEN + .5)
def clips(A):
    def call(p, t, spine, neck, tail):
        base(p); up = pulse(t, .02, .30, .72, .98); out = pulse(t, .20, .38, .70, .92); sh = math.sin(2 * math.pi * 7 * t) * pulse(t, .32, .42, .62, .76)
        p.move('hips', 0, -.03 * up, -.05 * up); p.rot('hips', -1.5 * up); p.spread(spine, -3 * up); p.spread(neck, -15 * up, 1.5 * sh, 0); p.rot('head', -13 * up, 1. * sh, 1.5 * sh); p.rot('jaw', 24 * out + 1.5 * sh); p.scale('ribs', 1 + .035 * up, 1 + .03 * up, 1)
        for i, b in enumerate(tail): p.rot(b, 12 * up / (i + 1), 5 * math.sin(2 * math.pi * 2 * t - i * .7) * up)
        A.stand(p)
    o = quad_clips(A, F, H, TIPS, 3, 2, 3, base,
        walk=dict(T=1.5, duty=.66, L=1.585, lift=.17, phases=dict(leg_l=0, arm_l=.25, leg_r=.5, arm_r=.75), bob=.018, sway=.06, roll=2.0, yaw=2.6, nod=2.6, drop=.05, narrow=.10, tail_yaw=22, jaw=.3, scap=.05, fold=26, heel=(-4, 22)),
        run=dict(T=.60, duty=.40, L=1.68, lift=.26, phases=dict(leg_l=0, arm_l=.25, leg_r=.5, arm_r=.75), bob=.030, sway=.045, roll=2.2, yaw=3.6, nod=2.4, drop=.13, narrow=.14, tail_yaw=16, tail_up=30, scap=.07, jaw=2, low=-3, fold=34, heel=(-6, 30)),
        idle=dict(sway=.06, breath=.018, look=11, graze=0, tail=40), call=call)
    tk = [f'trunk{i}' for i in range(1, 7)]
    def add(name, fn):
        """Trunk, ears and skirt on top of a body clip: slow pendulum, every joint a little later than the one above."""
        k, fa, sa, ft, lift = dict(idle=(2, 2.2, 3.2, 0, 0), walk=(1, 3.2, 3.6, -3, 0), run=(1, 3.0, 4.0, -9, -6), call=(1, 0, 0, 0, 0))[name]
        def f(p, t):
            fn(p, t); up = pulse(t, .02, .32, .70, .98) if name == 'call' else 0; sh = math.sin(2 * math.pi * 5 * t) * pulse(t, .34, .44, .60, .74) if name == 'call' else 0; curl = pulse(t, .22, .32, .40, .52) + pulse(t, .62, .70, .78, .90) if name == 'idle' else 0
            for i, b in enumerate(tk): p.rot(b, (ft if i < 3 else -ft * .2) + (lift if i > 3 else 0) + fa * (.5 + .22 * i) * wave(t, .10 + .07 * i, 2 * k if name != 'idle' else k) - up * (34, 30, 26, 16, -10, -34)[i] - curl * (0, 0, 2, 5, 11, 16)[i] + sh * (0, 1, 2, 3, 4, 5)[i], 0, sa * (.5 + .22 * i) * wave(t, .05 + .07 * i, k) + sh * 2)
            e = dict(idle=9 * max(0, wave(t, .05, 3)) ** 3 + 7 * max(0, wave(t, .4, 5)) ** 4, walk=3 * wave(t, .1, 2), run=10 + 5 * wave(t, .1, 2), call=24 * up + 4 * sh)[name]; p.both('ear', 0, e, 0); w = dict(idle=.8, walk=3.4, run=5.5, call=1.)[name]
            for s, g in (('_l', 1), ('_r', -1)): p.rot('skirt' + s, .8 * w * wave(t, .30, 2 if name != 'idle' else 1), 0, w * (.9 * wave(t, .22, 1 if name != 'call' else 2) + g * .35))
            p.rot('throat', w * wave(t, .3, 2), 0, 1.1 * w * wave(t, .2, 1))
        return f
    return {n: (a, b, add(n, f)) for n, (a, b, f) in o.items()}
