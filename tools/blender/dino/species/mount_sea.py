"""The player's sea mount: a long-necked plesiosaur (elasmosaurid), 6.9 m. It wears the tack and the rider of mount.py (mount_gear.glb), so trunk, neck base and every bone the
tack is skinned to come from there: hips, spine1, spine2, ribs, neck1-4, saddle, hands, POV. New are the head, four flippers and the tail. Origin and eye as in mount.py."""
from mount import AN, R0, WRIST, ELBOW, FINGER, hand, s_
from pteranodon import trunk, frame, UPV, rig as ptero_rig
from lib import *

HEAD, PITCH, OPEN, JAW, JAW_SHUT, HS = V3(0, 1.50, 3.56), 4, 20, V3(0, -.058, .010), -19.5, .72         # HS: size of the head
META = dict(length=6.9, height=2.4, span=3.6, gait='swim', headSize=.65, detailNormal=.4, wet=.6)
VOXEL, VOXEL1, TRIS, SHADOW_LOD1, DETAIL = .0065, .02, (26000, 3000), True, .10
TEXEL_PUSH, AO, GLOW = .018, (.07, .5), [0] * 7
FF = [V3(.215, 1.49, .02), V3(.62, 1.46, .09), V3(1.16, 1.43, .02), V3(1.72, 1.39, -.26)]               # shoulder, elbow region, mid blade, tip
RF = [V3(.200, 1.42, -1.12), V3(.52, 1.38, -1.28), V3(.91, 1.33, -1.58), V3(1.27, 1.28, -2.04)]
TAIL = [(0, 1.46, -1.00, .20, .16, .20), (0, 1.485, -1.35, .165, .135, .165), (0, 1.505, -1.68, .110, .100, .118), (0, 1.52, -2.00, .062, .066, .072), (0, 1.55, -2.22, .030, .036, .036), (0, 1.62, -2.36, .010, .012, .012)]
# the thick muscular neck starts just in front of the collar of the tack and tapers all the way to the small head
NECK = [(0, 1.575, .40, .10, .09, .11), (0, 1.572, .58, .140, .118, .152), (0, 1.582, .82, .138, .114, .152), (0, 1.590, 1.15, .124, .106, .145), (0, 1.598, 1.50, .110, .097, .134), (0, 1.612, 1.85, .098, .089, .118), (0, 1.618, 2.20, .087, .081, .100), (0, 1.602, 2.60, .077, .073, .082), (0, 1.562, 3.05, .069, .066, .073), (0, 1.518, 3.45, .064, .060, .067), (0, 1.50, 3.64, .062, .056, .062)]
ny = lambda z: float(np.interp(z, [q[2] for q in NECK], [q[1] for q in NECK]))
FACE = (HEAD + (0, 0, .15), .42)

def sculpt(S):
    with S.at(scale=AN.k): trunk(S, AN)
    S.tube('neck', NECK, 'body', .06, cap=(.05, .05)); S.tube('tail', TAIL, 'body', .16)
    # wide flat body like a turtle's; it swells out below the skirt of the saddle (y 1.35), which was cut for a narrower back
    S.tube('gut', [(0, 1.30, .02, .16, .06, .10), (0, 1.285, -.16, .29, .065, .115, 2.2), (0, 1.275, -.42, .385, .070, .125, 2.3), (0, 1.28, -.72, .39, .075, .120, 2.3), (0, 1.31, -1.02, .32, .085, .115, 2.2), (0, 1.38, -1.32, .20, .09, .10), (0, 1.44, -1.56, .11, .07, .08)], 'body', .10); S.blob('breast', (0, 1.415, .32), (.085, .055, .055), 'body', .09)   # slopes the chest up to the neck, between the straps
    S.blob('pelvis', (.15, 1.41, -1.12), (.15, .10, .26), 'body', .14, yaw=10)
    S.tube('fin', [(0, 1.52, -2.02, .09, .040), (0, 1.60, -2.24, .125, .024), (0, 1.70, -2.42, .095, .015), (0, 1.79, -2.555, .045, .009), (0, 1.83, -2.62, .010, .005)], 'body', .07, up=(1, 0, 0), cap=(.05, .006))      # small fluke: two foils
    S.tube('fin', [(0, 1.51, -1.98, .08, .040), (0, 1.475, -2.18, .095, .024), (0, 1.43, -2.31, .062, .015), (0, 1.395, -2.40, .028, .009), (0, 1.38, -2.435, .008, .005)], 'body', .10, up=(1, 0, 0), cap=(.05, .006))
    for n, (a, b, m, e), c in (('front', FF, 1.), ('rear', RF, .84)):
        S.tube(n, [(*(a - (.12, 0, 0)), .165 * c, .115, .115), (*mix(a, b, .45), .158 * c, .080, .080), (*b, .155 * c, .054, .054), (*mix(b, m, .5), .160 * c, .040, .040), (*m, .142 * c, .030, .030), (*mix(m, e, .5), .104 * c, .021, .021), (*mix(m, e, .85), .055 * c, .014, .014), (*e, .020 * c, .009, .009)], n, .10, cap=(.06, .025))
        d = unit(e - b); s = np.cross((0, 1, 0), d)
        for o in (-.092, -.046, .0, .046, .092): S.line('ray', [p + s * o * k * c + (0, .04, 0) for p, k in ((mix(a, b, .75), .85), (b, 1.), (mix(b, m, .6), 1.), (m, .82), (mix(m, e, .6), .45))], .0014, .020)
        S.muscle(n + '_m', [a + (-.10, .055, .0), mix(a, b, .4) + (0, .034, 0), mix(a, b, 1.15) + (0, -.010, 0)], .085, n, .12, flat=1.5, tendon=.15, belly=.3)
    for i, z in enumerate(np.arange(2.2, 3.45, .125)): S.line('fold', [(.09 * math.sin(g), ny(z) - .09 * math.cos(g), z + .03 * math.cos(g)) for g in np.linspace(-.3, 1.5 + .3 * (i % 2), 7)], -.0016, .016)
    head(S)

SK = [(-.06, .085), (.04, .122), (.15, .130), (.26, .112), (.38, .086), (.50, .066), (.60, .050), (.66, .030), (.69, .010)]
half = lambda z: float(np.interp(z, [q[0] for q in SK], [q[1] for q in SK]))
def head(S):
    with S.at(HEAD, PITCH, scale=HS):
        S.tube('skull', [(0, .0, -.10, .078, .074, .078), (0, .008, .04, .122, .080, .090, 2.3), (0, .008, .15, .130, .078, .084, 2.4, .12), (0, .000, .26, .112, .062, .066, 2.4, .15), (0, -.012, .38, .086, .045, .050, 2.4, .12), (0, -.022, .50, .066, .034, .037, 2.4, .08), (0, -.029, .60, .050, .026, .028, 2.3), (0, -.033, .66, .030, .018, .019), (0, -.034, .688, .005, .004, .004)], 'head', .08, cap=(.04, .003))
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.012, -.06, .066, .030, .026, 2.3), (0, -.018, .05, .100, .032, .040, 2.4), (0, -.016, .18, .098, .026, .041, 2.5), (0, -.010, .30, .078, .022, .034, 2.4), (0, -.004, .42, .058, .018, .028, 2.4), (0, .000, .53, .043, .015, .023, 2.3), (0, .002, .60, .028, .012, .016), (0, .003, .64, .009, .006, .008)], 'jaw', .016, cap=(.035, .005))
        # jaw muscles bulge behind the eyes and leave a low crest between them: this is what the rider looks at
        S.muscle('temporal', [(.050, .050, -.06), (.066, .054, .05), (.050, .046, .16)], .036, 'head', .05, flat=1.4, tendon=.5); S.tube('crest', [(0, .040, -.12, .05, .036), (0, .050, .03, .05, .040), (0, .046, .15, .04, .034), (0, .024, .30, .025, .020)], 'head', .05)
        S.muscle('adductor', [(.104, .01, .0), (.108, -.05, .05), (.090, -.105, .07)], .032, 'head', .06, flat=.65, tendon=.6)
        S.tube('mouth', [(0, -.072, .10, .076, .018, .024, 2.6), (0, -.068, .22, .080, .022, .024, 3), (0, -.063, .34, .060, .019, .022, 2.8), (0, -.060, .47, .045, .014, .020, 2.6), (0, -.057, .59, .029, .009, .018, 2.5)], None, .006, 'sub', cap=(.025, .012))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, .014, .09, .068, .022, .018, 2.6), (0, .014, .20, .068, .022, .024, 3), (0, .014, .31, .052, .021, .020, 2.8), (0, .015, .43, .038, .018, .016, 2.6), (0, .015, .55, .024, .014, .011, 2.5)], None, .006, 'sub', cap=(.025, .012)); S.tube('tongue', [(0, -.008, .10, .034, .010, .012), (0, -.006, .22, .028, .008, .011), (0, -.004, .32, .012, .005, .007)], 'jaw', .007)
        S.tube('brow', [(.090, .030, .10, .012), (.100, .050, .20, .015, .012), (.078, .026, .32, .012), (.054, -.014, .45, .004)], 'head', .035); eyelids(S, (.102, .026, .235), .0320, (.86, .36, .36), brow=0, slit=.66, orbit=.68)
        S.blob('nostril', (.054, .022, .375), (.009, .010, .018), None, .007, 'sub', yaw=-10)
        for i, z in enumerate(np.linspace(.665, .20, 15)):                                    # needles that lean out and interlock when the mouth is shut: upper and lower ones alternate
            l = (.056 if i < 10 else .036) * (1 + .22 * math.sin(i * 2.4)); x = half(z) * .84; y = float(np.interp(z, [.15, .36, .50, .66], [-.062, -.054, -.052, -.046])); r = .0026 + .06 * l; S.horn([(x, y + .008, z, r), (x + .010, y - l * .45, z + .006, r * .8), (x + .008, y - l, z, .0010)], TOOTH, 'head', up=(0, 0, 1), seg=5, rings=3)
        with S.at(JAW, OPEN):
            for i, z in enumerate(np.linspace(.625, .18, 15)):
                l = (.034 if i < 10 else .028) * (1 + .22 * math.sin(i * 3.)); x = float(np.interp(z, [.05, .18, .30, .42, .53, .60, .64], [.100, .098, .078, .058, .043, .030, .014])) * .86; r = .0026 + .06 * l; S.horn([(x, .0, z, r), (x + .012, .008 + l * .45, z + .006, r * .8), (x + .012, .008 + l, z, .0010)], TOOTH, 'jaw', up=(0, 0, 1), seg=5, rings=3)

CORE = ['root', 'hips', 'spine1', 'spine2', 'ribs', 'neck1', 'neck2', 'neck3', 'neck4']
NZ, TZ = (1.54, 1.90, 2.26, 2.62, 2.98, 3.30), (-1.30, -1.66, -2.02)
NB = [f'neck{i}' for i in range(1, 11)]
def rig(K):
    P = Rig(); ptero_rig(P, AN); b = K.bone
    for n in CORE: b(n, P.parent[n], P.pos[n])
    for i, z in enumerate(NZ, 5): b(f'neck{i}', f'neck{i - 1}', (0, ny(z), z))
    b('head', 'neck10', HEAD); b('jaw', 'head', HEAD + rot(PITCH) @ JAW * HS); p = 'hips'
    for i, z in enumerate(TZ, 1): b(f'tail{i}', p, (0, 1.505 + .01 * i, z)); p = f'tail{i}'
    for n, q, par in (('front', FF, 'spine2'), ('rear', RF, 'hips')):
        for i in range(3): b(f'{n}{i + 1}_l', par, q[i]); par = f'{n}{i + 1}_l'
        K.chain(n, [f'{n}{i}_l' for i in (1, 2, 3)], q[0], q[3], .05, .5)
    K.chain('body', ['tail3', 'tail2', 'tail1', 'hips', 'spine1', 'spine2', *NB], TAIL[-1][:3], HEAD, .06, .5); K.chain('head', ['head'], HEAD, HEAD + (0, 0, 1), .030); K.chain('jaw', ['jaw'], K.pos['jaw'], HEAD + (0, -.3, .9), .010)
    K.soft('ribs', s_((.07, AN.y - .06, AN.z(-.10))), s_((.14, .16, .26)), .6, ['spine1', 'spine2'])
    b('POV', 'root', R0); b('saddle', 'spine1', (0, 1.72, -.55)); b('hand_l', 'saddle', WRIST); b('forearm_l', 'hand_l', WRIST)
    for i, (a, r, l) in enumerate(FINGER): b(f'fg{i}_l', 'hand_l', hand(a, -.012, .045))
    b('thumb_l', 'hand_l', hand(-.026, -.070, .022))

DENSE = [(HEAD + (0, 0, .21), (.14, .18, .46), .9), (HEAD + (.067, .02, .16), (.05, .05, .05), 1), (V3(0, 1.62, 1.5), (.24, .24, 1.9), .7), (V3(1.1, 1.44, .05), (.8, .3, .5), .45)]
UV = [('tail', ['tail1', 'tail2', 'tail3'], None, .8), ('trunk', ['hips', 'spine1', 'spine2', 'ribs'], None), ('neck', NB, None, 1.4), ('head', ['head'], None, 2.4), ('jaw', ['jaw'], None, 1.8), ('front', ['front1_l', 'front2_l', 'front3_l'], (0, 0, -1), 1.2, FF), ('rear', ['rear1_l', 'rear2_l', 'rear3_l'], (0, 0, -1), .8, RF)]

def paint(T):
    import mount_gear as g
    P = T.P; z = P[:, 2]; up = T.up; n, n2 = T.noise(2.2, 4), T.noise(9, 4, seed=2); flip = T.region('front*', 'rear*'); head_ = T.region('head', 'jaw')
    # countershading: grey-green back, pale flank, cream belly; soft saddles across the neck, pale dapples where the back colour ends
    q = (P - F32(HEAD)) @ F32(rot(PITCH)) / HS; q[:, 0] = np.abs(q[:, 0]); Z = [-2.4, -1.7, -1.0, -.4, .2, .58, 1.5, 2.6, 3.6]; rel = (P[:, 1] - np.interp(z, Z, [1.54, 1.505, 1.45, 1.42, 1.49, 1.572, 1.598, 1.602, 1.50])) / np.interp(z, Z, [.04, .10, .17, .24, .23, .13, .105, .078, .06])
    line = mix(mix(rel, (q[:, 1] + .012 + np.interp(q[:, 2], [.15, .69], [0, .034])) * 14, head_) + .16 * n + .05 * n2 + .22 * up, .70 + .45 * up, np.maximum(flip, step(-1.95, -2.2, z))); tile = lambda h: np.tile(rgb(h), (len(z), 1)); own = mix(mix(tile('#d3c89f'), tile('#a89560'), step(-.70, -.15, line)), tile('#675a3a'), step(-.05, .65, line))
    bars = step(-.1, .95, np.sin(2 * math.pi * (z * 1.7 + .35 * n)) + .25 * n2) * step(-.35, .30, line) * (1 - .85 * flip) * (1 - .8 * head_); f1, _, i1 = T.cells(.060, 1., 1.3); dap = step(.40, .95, f1 + .25 * n2) * (i1 > .5) * step(-.55, -.2, line) * step(.75, .1, line) * (1 - flip) * (1 - .7 * head_)
    own = mix(own, tile('#cfc08c'), dap * .40) * (1 + .07 * n + .05 * n2)[:, None]
    d = skin(T, own, own, own, bars * .60, '#443b28', scale=.012, amp=.16, wrinkle=.22, feature=0, crack=0, grain=.12, mud_height=0, mouth_color='#a8655e', tooth=('#f1ead8', '#c0a57a'), iris=('#c49a3c', '#4a3410'), pupil=.34, rough=.44, mouth_edge=.007, form=.20); c, h = d['color'], d['height']
    c[:] = c * (1 + .20 * np.clip(1.5 * T.curv(.06), -1, 1) * T.skin * (1 - flip))[:, None]
    fine = T.noise(48, 4, stretch=(1, 1, .4), seed=6); c[:] = c * (1 + .06 * fine)[:, None]; scr = step(.70, .86, T.noise(6, 3, ridged=True, stretch=(.6, 1.6, .5), seed=12)) * step(.2, .5, T.noise(3, 3, seed=13)); c[:] = mix(c, rgb('#cfc6a4'), scr * .22 * T.skin); h += .0003 * fine
    edge = step(.10, .6, T.curv(.03)) * flip; c[:] = mix(c, rgb('#bfb184'), edge * .35); w = (1 - T.mouth) * T.skin
    c[:] = mix(c, rgb('#433a27'), step(.075, .046, np.linalg.norm((q - F32([.102, .026, .235])) * F32([1, 1, .7]), axis=1)) * head_ * w * .88)
    c[:] = c * (1 - .85 * step(.004, -.002, T.dist('nostril', False)) * T.skin)[:, None]; d['height'] *= step(-.003, .010, T.dist('almond', False))
    G = Sculpt(); g.sculpt(G, field_only=True); G.done(); occ = step(.055, .0, G.eval(T.P + T.N * .012)) * T.skin                       # contact with the tack, as in mount.py
    for L, k in g.strap_lines(): a, _ = g.along(L, T.P, k + .03); occ = np.maximum(occ, step(k + .022, k - .004, a))
    c[:] = c * (1 - .30 * occ)[:, None]; d['thin'] = np.clip(step(.45, .95, T.region('front3', 'rear3')) * .40 + step(-2.05, -2.3, z) * .3, 0, 1) * T.skin; return d

def clips(A):
    neck = NB; tail = ['tail1', 'tail2', 'tail3']
    def rider(p, give=0.):
        """Hands stay on the handles, elbows on the rider's body (see mount.py)."""
        for sd, sg in (('_l', 1), ('_r', -1)): m = V3(sg, 1, 1); G, X = p.world('hand' + sd); e = (ELBOW + (0, .25 * give, 0)) * m; w = WRIST * m; p.aim('forearm' + sd, frame(e - X, UPV) @ frame((ELBOW - WRIST) * m, UPV).T)
    def stroke(p, t, amp=1., up=6.):
        """Underwater flight: the blade starts high, sweeps down and back, bends against the water and is feathered on the way up; the hind pair follows a quarter beat later."""
        for n, ph, a in (('front', 0., 31.), ('rear', .27, 25.)):
            u = t - ph + .06 * math.sin(2 * math.pi * (t - ph)); f, v = math.cos(2 * math.pi * u), -math.sin(2 * math.pi * u); p.both(n + '1', 15 * v * amp, 9 * v * amp, a * f * amp + up); p.both(n + '2', 9 * v * amp, 0, -11 * v * amp); p.both(n + '3', 7 * v * amp, 0, -16 * v * amp)
    def trail(p, t, a=1.):
        for i, b in enumerate(tail): p.rot(b, 1.5 * a * wave(t, .25 + .1 * i), 4 * a * wave(t, .1 + .12 * i))
    def snake(p, t, a):                                                                   # a slow sideways wave runs up the neck; the head stays level and on course
        for i, b in enumerate(neck): p.rot(b, .25 * a * wave(t, .3 + .05 * i), 1.3 * a * wave(t, .08 * i))
        for b in neck[4:]: p.rot(b, -3.2)                                                  # the far end rises, so that the rider sees the head above the neck
        p.rot('head', 15, -4 * a * wave(t, .55), 0)
    def body(p, y, pitch, roll=0.): p.move('hips', 0, y + math.sin(math.radians(pitch)) * -.12, 0); p.rot('hips', pitch, 0, roll)
    def fly(p, t):
        w = lambda q: math.sin(2 * math.pi * t - q); p.rot('jaw', JAW_SHUT); body(p, .026 * w(.2), 1.5 * w(.1)); stroke(p, t); p.spread(['spine1', 'spine2'], -1.2 * w(.4)); p.spread(neck, 1 - 2.5 * w(.5)); p.rot('head', -1 + 2 * w(.8)); snake(p, t, 1.); p.scale('ribs', 1 + .015 * w(1), 1, 1); trail(p, t); rider(p, .026 * w(.2))
    def glide(p, t):
        p.rot('jaw', JAW_SHUT); body(p, .008 * wave(t, .1), .5 * wave(t, .2), .5 * wave(t, .05)); look = 7 * wave(t, .1) + 4 * wave(t, .3, 2); snake(p, t, .8); p.spread(neck, 1 + 1.2 * wave(t, .4), look * .6); p.rot('head', -1 - wave(t, .45), look * .4, -look * .3)
        for n, k in (('front', 1.), ('rear', .8)): s = wave(t, .15 if n == 'front' else .4); p.both(n + '1', 1.5 * s, -4 * k, 7 * k + 2 * s); p.both(n + '2', 0, 0, 1.5 * wave(t, .3)); p.both(n + '3', 1.5 * wave(t, .5, 2), 0, 3 + 1.5 * wave(t, .4))
        trail(p, t, 1.2); rider(p, .008 * wave(t, .1))
    def idle(p, t):
        br = wave(t, 0, 2); p.rot('jaw', JAW_SHUT + 3 * pulse(t, .42, .46, .5, .56)); body(p, .02 * wave(t), .8 * wave(t, .3), .8 * wave(t, .1)); stroke(p, t * 2, .35, 4.); look = 24 * pulse(t, .10, .22, .40, .52) - 22 * pulse(t, .56, .68, .84, .95); snake(p, t, 1.4); p.spread(neck, -4 + .5 * br, look); p.rot('head', 5, look * .4, -look * .15); p.scale('ribs', 1 + .02 * br, 1 + .01 * br, 1); trail(p, t, 1.3); rider(p, .02 * wave(t))
    def jump(p, t):                                                                        # one shot: a hard stroke, nose up, then level
        up = pulse(t, .0, .20, .50, .95); fly(p, t); p.rot('hips', -5 * up); p.spread(neck, -8 * up); p.rot('head', 3 * up); rider(p, .03 * up)
    def duck(p, t):                                                                        # one shot: flippers swept back, neck stretched down
        dn = pulse(t, .0, .16, .84, 1.); p.rot('jaw', JAW_SHUT); body(p, -.02 * dn, 3 * dn); stroke(p, t, 1 - .8 * dn, 6 * (1 - dn)); p.both('front1', 0, 40 * dn, 0); p.both('rear1', 0, 22 * dn, 0); p.spread(neck, 2 + 8 * dn); p.rot('head', -1 - 6 * dn); trail(p, t * 2); rider(p, -.02 * dn)
    A.meta.update(runSpeed=14.5, pov=R0.tolist(), stride=5.2); return dict(run=(1.1, 26, fly), fly=(1.5, 30, fly), glide=(4.0, 60, glide), idle=(6.4, 56, idle), jump=(.95, 24, jump), duck=(1.05, 26, duck))
