"""Cretoxyrhina mantelli, 7 m. The "Ginsu shark" of the Late Cretaceous: a slimmer great white with a conical snout, smooth-edged blade teeth, stiff pectoral fins, keeled tail stalk and a tall, almost symmetric crescent tail.
Origin = middle of the body; mackerel-shark swimmer: head and trunk hold their course, the wave grows towards the tail."""
from lib import *

META = dict(length=7.0, height=2.0, gait='swim', origin='center', wet=.6, headSize=1.2)
VOXEL, VOXEL1, DETAIL = .0062, .012, .10
FACE = ((0, -.05, 2.95), .62)
HEAD, PITCH, OPEN, JAW, JAW_SHUT = (0, .0, 2.45), 0, 26, (0, -.185, .15), -21.5
BODY = [(0, .0, -2.92, .012, .030, .030), (0, .01, -2.62, .032, .055, .055), (0, .01, -2.35, .060, .075, .072), (0, .01, -2.05, .097, .115, .110), (0, .01, -1.70, .152, .172, .165), (0, .0, -1.25, .238, .268, .250), (0, .0, -.70, .338, .385, .365), (0, .0, -.10, .428, .488, .465),
        (0, .0, .50, .478, .553, .525), (0, .0, 1.05, .490, .565, .540), (0, .0, 1.60, .468, .528, .505), (0, .0, 2.10, .415, .455, .430), (0, .0, 2.45, .352, .380, .342),
        (0, .0, 2.75, .286, .306, .222, 2.1), (0, .0, 2.93, .240, .254, .165, 2.2), (0, .0, 3.09, .196, .204, .138, 2.2), (0, .0, 3.21, .148, .154, .108, 2.1), (0, .0, 3.31, .106, .109, .080), (0, .002, 3.385, .069, .070, .056), (0, .004, 3.43, .040, .040, .034), (0, .005, 3.448, .021, .021, .018), (0, .005, 3.455, .009, .009, .008)]      # trunk and skull are one tube, so there is no seam at the neck
half_w, half_u = (lambda z, i=i: np.interp(z, [r[2] for r in BODY], [r[i] for r in BODY]) for i in (3, 4))
def edge(*q, n=6): q = np.array(q, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; return pchip(t, q, np.interp(np.linspace(0, len(q) - 1, (len(q) - 1) * n + 1), range(len(q)), t))
def outline(*edges): q = np.concatenate([edge(*e) for e in edges]); return q[np.r_[True, np.linalg.norm(np.diff(q, axis=0), axis=1) > 1e-4]]
# fins as outlines (z, span): leading edge, then trailing edge
DORSAL = outline([(1.06, .46), (.72, .76), (.42, 1.02), (.20, 1.18), (.05, 1.255), (.01, 1.262)], [(-.015, 1.245), (.02, 1.10), (.055, .92), (.065, .78), (.03, .67), (-.06, .60), (-.20, .555)], [(-.20, .54), (-.05, .48), (.10, .38)])
DORSAL2 = outline([(-1.58, .12), (-1.72, .225), (-1.83, .285), (-1.88, .292)], [(-1.885, .28), (-1.885, .23), (-1.93, .185), (-2.05, .155)], [(-2.05, .145), (-1.90, .08)])
ANAL = outline([(-1.68, -.12), (-1.82, -.215), (-1.93, -.275), (-1.98, -.282)], [(-1.985, -.27), (-1.985, -.22), (-2.03, -.175), (-2.15, -.140)], [(-2.15, -.13), (-1.98, -.07)])
FLUKE = outline([(-2.42, .05), (-2.62, .19), (-2.92, .52), (-3.22, .86), (-3.47, 1.075), (-3.55, 1.125)], [(-3.565, 1.11), (-3.555, 1.03), (-3.525, .965)], [(-3.50, .945), (-3.375, .70), (-3.225, .42), (-3.13, .17), (-3.105, .02), (-3.13, -.16), (-3.215, -.42), (-3.32, -.67), (-3.385, -.80)], [(-3.375, -.825), (-3.29, -.795), (-3.05, -.63), (-2.80, -.38), (-2.60, -.17), (-2.42, -.05)])
FRONT = outline([(1.76, -.16), (1.66, .10), (1.49, .44), (1.24, .80), (.95, 1.09), (.76, 1.225), (.71, 1.245)], [(.685, 1.225), (.74, 1.06), (.87, .80), (.985, .54), (1.055, .34), (1.07, .22)], [(1.03, .13), (.93, .07)], [(.95, .03), (1.10, -.16)])
REAR = outline([(-.36, -.08), (-.47, .08), (-.62, .22), (-.73, .285), (-.77, .292)], [(-.785, .28), (-.80, .19), (-.86, .11), (-1.00, .045)], [(-1.00, .03), (-.80, -.08)])
FA, FD, RA, RD = V3(.36, -.27, 0), 24, V3(.15, -.33, 0), 40                             # fin roots and droop (degrees below the horizontal)
along = lambda a, d, s, z: a + V3(math.cos(math.radians(d)) * s, -math.sin(math.radians(d)) * s, z)
FF = [along(FA, FD, s, z) for s, z in ((0, 1.40), (.42, 1.26), (.82, 1.04), (1.24, .73))]; RF = [along(RA, RD, s, z) for s, z in ((0, -.58), (.10, -.63), (.19, -.69), (.29, -.77))]
E0, ER = (.190, .050, .600), .040                                                       # eye in the skull frame
# jaw arcs from the front to the corner of the mouth (x, y, z), skull frame and jaw frame
ARC_U = [(0, -.128, .725), (.060, -.130, .708), (.112, -.136, .655), (.150, -.145, .575), (.178, -.156, .480), (.200, -.168, .375), (.214, -.180, .270)]
ARC_L = [(0, .022, .528), (.056, .021, .512), (.100, .018, .466), (.136, .012, .400), (.164, .005, .305), (.186, .000, .205), (.200, -.002, .110)]
def arc(A, d):
    """Point, outward normal and tangent (towards the corner) at arc length d from the front."""
    A = np.array(A, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]; p, q = pchip(t, A, np.clip([d, d + .004], 0, t[-1])) if d + .004 < t[-1] else pchip(t, A, np.array([d - .004, d])); g = unit(q - p); return p, unit(np.cross((0, 1, 0), g)) * -1, g

def sculpt(S):
    S.tube('body', BODY, 'body', cap=(.02, .003))
    S.tube('spine', [(0, .02, -2.1, .05), (0, .10, -1.5, .09), (0, .20, -.8, .14), (0, .29, -.1, .19), (0, .34, .6, .21), (0, .33, 1.2, .21), (0, .27, 1.8, .19), (0, .17, 2.3, .16), (0, .12, 2.6, .12)], 'body', .16)
    S.blob('breast', (.17, -.27, 1.45), (.20, .19, .42), 'body', .18, yaw=-8); S.tube('keel', [(0, .012, -1.62, .11, .02), (0, .012, -1.95, .148, .020), (0, .012, -2.25, .146, .019), (0, .012, -2.52, .118, .016), (0, .012, -2.78, .060, .011), (0, .012, -2.92, .015, .007)], 'body', .045, cap=(.1, .02))
    # fins: a thin plate gives the outline, a flat tube inside it the smooth foil
    for n, q, m, s, k in (('dorsal', DORSAL, .014, .05, .08), ('fin2', DORSAL2, .018, .06, .035), ('fin2', ANAL, .018, .06, .035), ('fluke', FLUKE, .013, .05, .05)): S.plate(n, q, (0, 0, 0), 'body', rim=.0065, mid=m, soft=s, k=k)
    S.plate('front', FRONT, FA, 'front', rim=.0065, mid=.014, soft=.05, k=.08, roll=-90 - FD); S.plate('rear', REAR, RA, 'rear', rim=.006, mid=.022, soft=.09, k=.05, roll=-90 - RD)
    S.tube('dorsal', [(0, .42, .44, .36, .085), (0, .70, .41, .275, .050), (0, .92, .30, .190, .033), (0, 1.10, .165, .110, .020), (0, 1.20, .08, .050, .011)], 'body', .05, up=(1, 0, 0), cap=(.05, .02))
    for q in ([(.12, 2.74, .120, .046), (.30, 2.93, .145, .033), (.55, 3.11, .125, .025), (.80, 3.29, .088, .018), (1.0, 3.45, .042, .011)], [(-.12, 2.74, .120, .046), (-.30, 2.95, .135, .031), (-.50, 3.09, .105, .022), (-.68, 3.24, .055, .013)]): S.tube('fluke', [(0, 0, -2.45, .060, .062)] + [(0, y, -z, w, h) for y, z, w, h in q], 'body', .035, up=(1, 0, 0), cap=(.05, .02))
    S.tube('front', [(*along(FA, FD, a, z), w, h) for a, z, w, h in ((-.16, 1.37, .24, .085), (.10, 1.34, .250, .058), (.34, 1.30, .195, .044), (.56, 1.20, .165, .034), (.80, 1.055, .135, .025), (1.06, .86, .080, .016), (1.18, .755, .030, .010))], 'front', .05, up=(math.sin(math.radians(FD)), math.cos(math.radians(FD)), 0), cap=(.05, .02))
    head(S)
    for i in range(5):                                                                    # gill slits: a cut with a soft flap behind it
        z = 2.13 - .098 * i; h = (.86, 1., 1.04, 1., .88)[i]; q = [(.5, (.16 - .44 * u) * h - .01, z - .075 * math.sin(math.pi * u * .9) + .035 * u) for u in np.linspace(0, 1, 9)]
        S.line('gill', q, -.024, .0125, snap=30); S.line('flap', [(x, y, zz - .030) for x, y, zz in q], .010, .026, snap=12)

def head(S):
    with S.at(HEAD, PITCH):
        S.tube('upper_lip', [(x * .99, y + .014, z - .004, r) for (x, y, z), r in zip(ARC_U, (.024, .024, .025, .027, .029, .029, .020))], 'body', .055); S.muscle('cheek', [(.255, -.02, .06), (.245, -.13, .16), (.205, -.185, .27)], .060, 'body', .11, flat=.6, tendon=.30)
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.030, -.16, .275, .055, .150), (0, -.026, -.02, .256, .040, .135, 2.1), (0, -.022, .12, .226, .036, .115, 2.2), (0, -.014, .27, .185, .036, .092, 2.3), (0, -.004, .40, .138, .034, .070, 2.3), (0, .002, .475, .092, .028, .050, 2.2), (0, .005, .530, .046, .022, .033), (0, .007, .550, .016, .012, .015)], 'jaw', .030, cap=(.1, .012))
            S.tube('lower_lip', [(x * .97, y - .014, z - .004, r) for (x, y, z), r in zip(ARC_L, (.017, .018, .019, .021, .023, .023, .018))], 'jaw', .040)
        S.tube('mouth', [(0, -.175, .16, .150, .035, .05, 2.4), (0, -.165, .30, .168, .062, .05, 2.6), (0, -.155, .43, .146, .064, .05, 2.6), (0, -.145, .55, .112, .052, .05, 2.5), (0, -.138, .64, .070, .036, .05, 2.4), (0, -.134, .685, .030, .018, .04)], None, .014, 'sub', cap=(.05, .012))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, .030, .02, .138, .05, .045, 2.4), (0, .030, .15, .152, .05, .055, 2.6), (0, .028, .28, .128, .05, .050, 2.6), (0, .028, .39, .092, .05, .040, 2.5), (0, .030, .47, .052, .05, .028, 2.4), (0, .032, .51, .022, .04, .016)], None, .012, 'sub', cap=(.05, .012)); S.tube('tongue', [(0, -.040, .02, .095, .022, .03), (0, -.030, .16, .090, .022, .03), (0, -.020, .28, .058, .016, .02), (0, -.014, .35, .022, .008, .01)], 'jaw', .014)
        E, e = V3(*E0), ER; L = unit(V3(.95, .10, .24)); S.blob('orbit', E + L * e * .95, V3(1.5, 1.4, .8) * e * .75, None, e * .9, 'sub', yaw=76); S.blob('lids', E, e * 1.12, 'body', e * .7); S.blob('almond', E + L * e * 1.1, (e * .99, e * .93, e * .80), None, e * .08, 'sub', yaw=76); S.blob('almond', E, e * 1.012, None, e * .04, 'sub'); S.ball(E, e, L, 'head', bulge=.04, rings=8, seg=20, boost=2.5)
        S.tube('nostril', [(.052, -.060, .872, .010, .012), (.078, -.056, .850, .013, .015), (.100, -.046, .815, .009, .011)], None, .012, 'sub'); S.line('furrow', [(.205, -.165, .33), (.232, -.172, .27), (.245, -.195, .20)], -.006, .016)
        blades(S, ARC_U, 12, .0465, .088, 'head', -1); blades(S, ARC_U, 9, .0465, .060, 'head', -1, row=1)
        with S.at(JAW, OPEN): blades(S, ARC_L, 11, .0425, .080, 'jaw', 1, slim=.86); blades(S, ARC_L, 8, .0425, .056, 'jaw', 1, row=1, slim=.86)

def blades(S, A, n, gap, l, bone, up, row=0, slim=1.):
    """One neat row of smooth triangular blades; row 1 lies folded back behind the first."""
    for i in range(n):
        p, o, g = arc(A, gap * (i + .5 + .5 * row)); f = 1 - .62 * (i / n) ** 1.6; h = l * f * (1 + .06 * math.sin(i * 2.7)); w = gap * .56 * slim * (1 - .30 * (i / n) ** 2)
        d = unit(V3(0, up, 0) - o * (.95 if row else .10) + g * .16); b = p - o * (.012 + .024 * row) - V3(0, up * .012, 0)
        S.horn([(*b, w, .0075), (*(b + d * (h * .28 + .010)), w * .88, .0075), (*(b + d * (h * .62 + .010)), w * .50, .0055), (*(b + d * (h + .010)), .0010, .0010)], TOOTH, bone, up=tuple(o), seg=6, rings=3)

TZ = [-.70, -1.12, -1.52, -1.92, -2.28, -2.60]
def rig(K):
    b = K.bone; b('root', None, (0, 0, 0)); b('hips', 'root', (0, 0, -.25)); b('spine1', 'hips', (0, 0, .35)); b('spine2', 'spine1', (0, 0, 1.05)); b('neck1', 'spine2', (0, 0, 1.95)); b('head', 'neck1', HEAD); b('jaw', 'head', np.array(HEAD) + rot(PITCH) @ np.array(JAW)); p = 'hips'
    for i, z in enumerate(TZ, 1): b(f'tail{i}', p, (0, .005, z)); p = f'tail{i}'
    for n, q, par in (('front', FF, 'spine2'), ('rear', RF, 'hips')):
        for i in range(3): b(f'{n}{i + 1}_l', par, q[i]); par = f'{n}{i + 1}_l'
        K.chain(n, [f'{n}{i}_l' for i in (1, 2, 3)], q[0], q[3], .06, .5)
    K.chain('body', [f'tail{i}' for i in range(6, 0, -1)] + ['hips', 'spine1', 'spine2', 'neck1', 'head'], (0, 0, -3.2), (0, 0, 3.45), .08, .5); K.chain('jaw', ['jaw'], K.pos['jaw'], (0, -.3, 3.2), .022)

TRIS, KEEP_DENSE = (25000, 5400), True
DENSE = [((0, -.08, 2.98), (.32, .36, .52), .72), ((.20, .05, 3.05), (.10, .10, .11), 1), ((.42, -.05, 1.93), (.16, .36, .34), .6), ((1.0, -.6, 1.1), (.6, .5, .6), .35), ((0, .1, -3.0), (.1, 1.2, .7), .35), ((0, .95, .3), (.08, .4, .6), .3)]
UV = [('tail', [f'tail{i}' for i in range(1, 7)], None), ('trunk', ['hips', 'spine1', 'spine2', 'neck1'], None), ('head', ['head'], None, 1.8), ('jaw', ['jaw'], None, 1.5), ('front', ['front1_l', 'front2_l', 'front3_l'], (0, 0, -1), 1., FF), ('rear', ['rear1_l', 'rear2_l', 'rear3_l'], (0, 0, -1), 1., RF)]
TEXEL_PUSH, AO, MASK = .024, (.08, .7), [.05, .25, 0, 0, .15, .35]

def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up = T.up; N = len(z); n, n2 = T.noise(1.1, 4), T.noise(5, 4, seed=2); fine = T.noise(30, 3, stretch=(1, 1, .4), seed=6); flip = T.region('front*', 'rear*'); head_ = T.region('head', 'jaw'); tile = lambda h: np.tile(rgb(h), (N, 1))
    # blue-grey back that turns bronze low on the flank, then a crisp, ragged border to the cream belly
    line = np.interp(z, [-2.9, -2.3, -1.6, -.7, .3, 1.3, 1.9, 2.4, 2.9, 3.2, 3.45], [-.10, -.045, -.05, -.10, -.150, -.150, -.10, -.09, -.055, -.040, -.015]); rag = .055 * T.noise(2.2, 3, seed=21) + .030 * T.noise(9, 4, seed=22) + .010 * T.noise(34, 3, seed=23); s = (y - line + rag * (1 - .55 * step(2.4, 3.1, z))) / np.maximum(half_u(np.minimum(z, 2.6)), .14)
    s = np.where(z < -2.45, np.maximum(s, step(-2.45, -2.62, z) * .9), s); flat = up + .10 * n2 + .05 * fine; s = mix(s, flat * 1.1 + .06, step(.35, .65, flip)); grey = step(-.018, .030, s)
    top = mix(mix(tile('#88867a'), tile('#66737b'), step(.02, .34, s + .10 * n)), tile('#546168'), step(.22, .80, s + .12 * n)); own = mix(tile('#dfdacd') * (1 + .06 * n2 + .05 * n)[:, None], top, grey)
    f1, _, i1 = T.cells(.115, 1., 1.3); f2, _, i2 = T.cells(.045, 1., 1.2); mot = step(.40, .90, f1 + .3 * n2) * (i1 > .5); fre = step(.45, .85, f2) * (i2 > .74); own = mix(own, tile('#46545c'), mot * grey * .22 * (1 - .5 * head_)); own = mix(own, tile('#6d7a80'), fre * step(-.26, -.03, s) * (1 - grey) * .45 * step(-.3, .3, n) * (1 - flip)); own = own * (1 + .05 * n + .05 * n2 + .035 * fine)[:, None]
    # fin tips: black under the pectorals, dusky on dorsal and tail
    tip = step(.93, 1.10, (x - FA[0]) / math.cos(math.radians(FD)) + .05 * n2) * flip * (x > .6); own = mix(own, tile('#39434a'), tip * mix(.85, .55, grey)); dusk = np.maximum(step(1.00, 1.24, y + .05 * n2) * (z > -1), np.maximum(step(.78, 1.12, y + .06 * n2), step(-.52, -.80, y + .06 * n2)) * (z < -2.6)); trail = step(.030, .008, x) * (z < -2.7) * step(-2.85, -3.05, z); own = mix(own, tile('#414d55'), np.maximum(dusk * .6, trail * .15))
    d = skin(T, own, own, own, scale=.014, amp=0, wrinkle=0, feature=0, crack=0, grain=0, mud_height=0, mouth_color='#b0706a', tooth=('#f4efe0', '#cdb994'), iris=('#1b222b', '#0b0c0e'), pupil=.50, rough=.46, mouth_edge=.012, form=.16); c, h = d['color'], d['height']; w = (1 - T.mouth) * T.skin
    c[:] = mix(c, own * (1 + .16 * T.form + .18 * np.clip(1.5 * T.curv(.10), -1, 1) * (1 - flip) - .30 * np.clip(-T.c1, 0, 1) - .15 * np.clip(-T.c2, 0, 1))[:, None], w); d['rough'] = mix(d['rough'], .46 + .06 * n2 + .05 * fine, w); h += .00035 * fine * w      # smooth skin: none of the reptile scales of skin()
    # few scars: long thin rakes on the flank and nicks near the head
    rake = step(.72, .86, T.noise(2.6, 2, ridged=True, stretch=(.5, 2.4, .40), seed=12)) * step(.22, .5, T.noise(.9, 3, seed=13)) * grey; c[:] = mix(c, rgb('#c3cac9'), rake * .60 * w); h -= rake * .0012 * w
    gill = step(.016, .004, T.dist('gill')) * w * (1 - head_ * .5); c[:] = mix(c, rgb('#4a3f3f'), gill * .85); d['rough'] = mix(d['rough'], .30, gill)
    q = P - F32(HEAD); q[:, 0] = np.abs(q[:, 0]); g = step(.030, .012, T.dist('mouth', False)) * w * head_ * step(.90, .70, q[:, 2]) * step(-.02, -.09, q[:, 1]); c[:] = mix(c, rgb('#c08078'), g * .70)                                 # gums at the tooth line
    f3, _, i3 = T.cells(.020, .8, .4); pore = step(.90, .98, f3) * (i3 > .55) * step(.60, .78, q[:, 2]) * head_ * w; c[:] = mix(c, c * .62, pore * .6); h -= pore * .0006                                                                              # sensory pores on the snout
    r = np.linalg.norm((q - F32(E0)) * F32([.7, 1, 1]), axis=1); c[:] = mix(c, rgb('#3b464d'), step(.066, .044, r) * head_ * w * .70); c[:] = mix(c, rgb('#17191c'), step(.050, .045, r) * head_ * T.skin); c[:] = mix(c, c * .08, step(.005, -.002, T.dist('nostril', False)) * T.skin); h *= step(-.003, .012, T.dist('almond', False))
    d['thin'] = np.clip(step(-2.8, -3.2, z) * .30 + step(.80, 1.1, y) * (z > -1) * .25 + step(.6, .95, T.region('front3')) * .25, 0, 1) * T.skin; return d

def base(p): p.rot('jaw', JAW_SHUT)
def clips(A):
    A.meta['swimSpeed'] = 4.0; tail = [f'tail{i}' for i in range(1, 7)]; AMP, LAG = [2.2, 4.2, 6.6, 9.0, 10.5, 6.5], .075
    def body(p, t, a, k=1):
        """One travelling wave that grows towards the fluke; the head keeps its course."""
        s = lambda ph: wave(t, ph, k); p.move('hips', .040 * a * s(.12), 0, 0); p.rot('hips', 0, 2.0 * a * s(.02), 1.2 * a * s(.2)); p.rot('spine1', 0, -1.1 * a * s(.0)); p.rot('spine2', 0, -1.0 * a * s(-.05)); p.steady(['neck1', 'head'], .8)
        for i, b in enumerate(tail): p.rot(b, 0, -AMP[i] * a * s(.10 + LAG * i))
    def fins(p, t, drop=0., back=0., amp=1.):
        for sd, k in (('_l', 1), ('_r', -1)):
            v = wave(t, .0 if k > 0 else .1); p.rot('front1' + sd, 1.6 * v * amp, k * back, k * (1.8 * v * amp - drop)); p.rot('front2' + sd, 0, k * back * .3, k * 1.4 * wave(t, .12) * amp); p.rot('front3' + sd, 0, 0, k * 2.0 * wave(t, .22) * amp); p.rot('rear1' + sd, 0, 0, k * 2.5 * wave(t, .3) * amp)
    def swim(p, t): base(p); body(p, t, 1.); fins(p, t, 3, 5); p.rot('hips', .5 * wave(t, .3)); p.rot('jaw', .5 * wave(t, .3))
    def glide(p, t): base(p); body(p, t, .17); fins(p, t, -4, -3, 1.2); p.rot('hips', 1.0 * wave(t, .3), 0, 3 * wave(t, .1)); p.rot('jaw', .6 * wave(t, .4))
    def idle(p, t):
        """Slow cruise: two lazy beats, a look to each side, one gulp of water."""
        base(p); body(p, t, .52, 2); fins(p, t, 1, 0, 2.0); look = pulse(t, .08, .24, .38, .52) - pulse(t, .55, .68, .82, .95); p.move('hips', 0, .06 * wave(t, .1), 0); p.rot('hips', 1.2 * wave(t, .3), 2 * look, -4 * look); p.rot('neck1', 0, 4 * look); p.rot('head', 0, 4 * look, 0); p.rot('jaw', 5 * pulse(t, .42, .47, .50, .57))
    def call(p, t):
        """Lunge: the snout lifts, the jaws are thrust wide open, two hard shakes, then they slam shut."""
        base(p); body(p, t, .75, 2); fins(p, t, 6, -8); w = pulse(t, .02, .22, .58, .76); g = pulse(t, .14, .30, .54, .62); sn = pulse(t, .58, .64, .70, .92); v = math.sin(2 * math.pi * 5 * t) * pulse(t, .26, .34, .50, .60)
        p.move('hips', 0, .03 * w, -.14 * w + .26 * sn); p.rot('spine2', -3 * w); p.rot('neck1', -5 * w + 3 * sn, 2.5 * v); p.rot('head', -13 * g + 5 * sn, 4 * v, 1.5 * v); p.rot('jaw', 34 * g - 2.5 * sn)
    return dict(swim=(1.2, 30, swim), glide=(5.0, 40, glide), idle=(6.4, 64, idle), call=(2.4, 48, call))
