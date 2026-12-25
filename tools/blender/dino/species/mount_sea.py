"""The player's sea mount: a long-necked plesiosaur (elasmosaurid), 6.9 m. It wears the tack and the rider of mount.py (mount_gear.glb), so trunk, neck base and every bone the
tack is skinned to come from there: hips, spine1, spine2, ribs, neck1-4, saddle, hands, POV. New are the head, four flippers and the tail. Origin and eye as in mount.py."""
from mount import AN, R0, WRIST, ELBOW, FINGER, hand, s_
from pteranodon import trunk, frame, UPV, rig as ptero_rig
from lib import *

HEAD, PITCH, OPEN, JAW, JAW_SHUT, HS = V3(0, 1.50, 3.56), 4, 20, V3(0, -.058, .010), -19.5, .72         # HS: size of the head
META = dict(length=6.9, height=2.4, span=3.6, gait='swim', headSize=.65, detailNormal=.4, wet=.6)
VOXEL, VOXEL1, TRIS, SHADOW_LOD1, DETAIL = .0065, .02, (26000, 3000), True, .10
TEXEL_PUSH, AO, GLOW = .018, (.07, .5), [0] * 7
FF = [V3(.215, 1.505, .02), V3(.62, 1.47, .15), V3(1.16, 1.44, .13), V3(1.72, 1.40, -.20)]              # shoulder, elbow region, mid blade, tip
RF = [V3(.170, 1.455, -1.12), V3(.50, 1.40, -1.32), V3(.90, 1.34, -1.66), V3(1.26, 1.29, -2.12)]
TAIL = [(0, 1.50, -1.05, .150, .150, .190), (0, 1.505, -1.35, .125, .125, .150), (0, 1.515, -1.68, .088, .092, .104), (0, 1.525, -2.00, .056, .064, .068), (0, 1.535, -2.32, .030, .040, .040), (0, 1.545, -2.56, .012, .014, .014)]
NECK = [(0, 1.596, 1.05, .066, .066, .074), (0, 1.590, 1.42, .080, .080, .090), (0, 1.608, 1.75, .075, .075, .084), (0, 1.622, 2.15, .069, .069, .077), (0, 1.602, 2.60, .064, .064, .071), (0, 1.562, 3.05, .059, .059, .065), (0, 1.515, 3.45, .056, .055, .062), (0, 1.50, 3.60, .056, .053, .060)]
ny = lambda z: float(np.interp(z, [q[2] for q in NECK], [q[1] for q in NECK]))
FACE = (HEAD + (0, 0, .21), .46)

def sculpt(S):
    with S.at(scale=AN.k): trunk(S, AN)
    S.tube('neck', NECK, 'body', .06); S.tube('tail', TAIL, 'body', .10); S.blob('gut', (0, 1.36, -.42), (.27, .15, .62), 'body', .14); S.blob('pelvis', (.13, 1.40, -1.06), (.13, .10, .24), 'body', .10, yaw=10)
    zt = np.linspace(-1.86, -2.74, 16); t = (zt + 1.86) / -.88; m = np.interp(zt, [-2.74, -1.68], [1.548, 1.515]); q = np.sin(np.clip(t, 0, 1) * math.pi) ** .8
    S.plate('fin', [*zip(zt, m + .20 * q * (.5 + .5 * t) + .006), *list(zip(zt, m - .12 * q - .006))[::-1]], (0, 0, 0), 'body', rim=.008, mid=.020, soft=.12, k=.04)
    for n, (a, b, m, e), c in (('front', FF, 1.), ('rear', RF, .84)):
        S.tube(n, [(*(a - (.09, 0, 0)), .135 * c, .105, .105), (*mix(a, b, .45), .140 * c, .074, .074), (*b, .158 * c, .052, .052), (*mix(b, m, .5), .158 * c, .040, .040), (*m, .134 * c, .031, .031), (*mix(m, e, .55), .092 * c, .022, .022), (*e, .026 * c, .011, .011)], n, .07, cap=(.06, .04))
        d = unit(e - b); s = np.cross((0, 1, 0), d)
        for o in (-.092, -.046, .0, .046, .092): S.line('ray', [p + s * o * k * c + (0, .04, 0) for p, k in ((mix(a, b, .75), .85), (b, 1.), (mix(b, m, .6), 1.), (m, .82), (mix(m, e, .6), .45))], .0024, .020)
        S.muscle(n + '_m', [a + (-.08, .06, .01), mix(a, b, .35) + (0, .042, 0), mix(a, b, .95) + (0, .018, 0)], .085, n, .06, flat=1.2, tendon=.4, belly=.3)
        for i in range(4): p = mix(a, b, .15 + .14 * i); S.line('fold', [p + (.012 * math.sin(i), .11 * math.cos(g), .13 * math.sin(g)) for g in np.linspace(-1.3, 1.3, 6)], -.0028, .014)
    for i, z in enumerate(np.arange(.50, 3.45, .125)): S.line('fold', [(.11 * math.sin(g), max(1.58, ny(z)) - .11 * math.cos(g), z + .03 * math.cos(g)) for g in np.linspace(-.3, 1.7 + .3 * (i % 2), 7)], -.0030, .015)
    head(S)

SK = [(-.06, .078), (.04, .116), (.15, .122), (.26, .092), (.38, .058), (.52, .042), (.68, .033), (.80, .027), (.85, .016)]
half = lambda z: float(np.interp(z, [q[0] for q in SK], [q[1] for q in SK]))
def head(S):
    with S.at(HEAD, PITCH, scale=HS):
        S.tube('skull', [(0, .0, -.06, .078, .074, .084), (0, .010, .04, .116, .084, .092, 2.3), (0, .010, .15, .122, .084, .084, 2.4, .12), (0, .000, .26, .092, .066, .064, 2.4, .18), (0, -.014, .38, .058, .044, .046, 2.3, .15), (0, -.024, .52, .042, .032, .034, 2.3), (0, -.031, .68, .033, .025, .027, 2.3), (0, -.036, .80, .027, .019, .021, 2.2), (0, -.039, .85, .016, .012, .014)], 'head', .05, cap=(.04, .014))
        with S.at(JAW, OPEN):
            S.tube('jaw', [(0, -.012, -.06, .066, .034, .042, 2.3), (0, -.018, .05, .094, .032, .046, 2.4), (0, -.016, .18, .086, .026, .040, 2.5), (0, -.010, .30, .058, .021, .030, 2.4), (0, -.004, .46, .039, .017, .024, 2.3), (0, .000, .64, .029, .014, .019, 2.2), (0, .002, .77, .023, .012, .015), (0, .003, .81, .013, .008, .010)], 'jaw', .016, cap=(.035, .012))
        # jaw muscles bulge behind the eyes and leave a low crest between them: this is what the rider looks at
        S.muscle('temporal', [(.050, .058, -.05), (.066, .068, .06), (.050, .056, .17)], .040, 'head', .03, flat=1.2, tendon=.5); S.tube('crest', [(0, .070, -.08, .014), (0, .094, .03, .016), (0, .092, .13, .014), (0, .070, .24, .010), (0, .045, .34, .006)], 'head', .025)
        S.muscle('adductor', [(.100, .01, .0), (.102, -.05, .05), (.084, -.105, .07)], .032, 'head', .04, flat=.65, tendon=.6)
        S.tube('mouth', [(0, -.072, .10, .070, .018, .024, 2.6), (0, -.068, .22, .064, .022, .024, 3), (0, -.062, .36, .036, .018, .022, 2.8), (0, -.057, .54, .026, .013, .020, 2.6), (0, -.056, .72, .019, .009, .018, 2.5)], None, .006, 'sub', cap=(.025, .012))
        with S.at(JAW, OPEN):
            S.tube('mouth', [(0, .014, .09, .062, .022, .018, 2.6), (0, .014, .20, .056, .022, .024, 3), (0, .014, .34, .034, .022, .020, 2.8), (0, .015, .52, .024, .018, .015, 2.6), (0, .015, .70, .017, .014, .011, 2.5)], None, .006, 'sub', cap=(.025, .012)); S.tube('tongue', [(0, -.008, .10, .030, .010, .012), (0, -.006, .24, .024, .008, .011), (0, -.004, .36, .010, .005, .007)], 'jaw', .007)
        eyelids(S, (.093, .034, .225), .0300, (.86, .36, .36), brow=0, slit=.60, orbit=.72); S.tube('brow', [(.076, .060, .140, .010), (.094, .064, .210, .011), (.076, .042, .290, .006)], 'head', .018)
        S.blob('nostril', (.044, .020, .365), (.009, .009, .018), None, .007, 'sub', yaw=-10)
        for i, z in enumerate(np.linspace(.815, .19, 22)):
            l = (.034 if i < 15 else .026) * (1 + .25 * math.sin(i * 2.4)); x = half(z) * .84; y = float(np.interp(z, [.15, .36, .52, .82], [-.060, -.048, -.048, -.048])); r = .0022 + .06 * l; S.horn([(x, y + .004, z, r), (x + .005, y - l * .5, z + .004, r * .8), (x + .003, y - l, z, .0010)], TOOTH, 'head', up=(0, 0, 1), seg=5, rings=3)
        with S.at(JAW, OPEN):
            for i, z in enumerate(np.linspace(.785, .19, 21)):
                l = (.032 if i < 14 else .024) * (1 + .25 * math.sin(i * 3.)); x = float(np.interp(z, [.05, .18, .30, .46, .64, .81], [.094, .086, .058, .039, .029, .013])) * .84; r = .0022 + .06 * l; S.horn([(x, .002, z, r), (x + .006, .008 + l * .5, z + .004, r * .8), (x + .006, .008 + l, z, .0010)], TOOTH, 'jaw', up=(0, 0, 1), seg=5, rings=3)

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
    # dark slate back that breaks into marbled bars on neck and flanks, cream belly
    bars = step(.10, .75, np.sin(2 * math.pi * (z * 2.3 + .30 * n)) + .7 * n2) * step(-.55, .0, up) * step(.95, .45, up) * (1 - .8 * flip) * (1 - .7 * head_); f1, _, i1 = T.cells(.075, 1., .9); spot = step(.40, .85, f1) * (i1 > .5) * step(.55, -.1, up) * step(-.95, -.35, up)
    d = skin(T, '#22333c', '#4f676c', '#d8d3bd', np.clip(np.maximum(bars * .60, spot * .55 * (1 - head_)), 0, 1), '#18242a', scale=.016, amp=.24, wrinkle=.45, feature=0, crack=.12, mud_height=0, mouth_color='#a0625c', tooth=('#efe7d2', '#a88a5a'), iris=('#a98a32', '#3a2c10'), pupil=.34, rough=.44, mouth_edge=.007); c, h = d['color'], d['height']
    f2, _, i2 = T.cells(.030, 1., 1.6); pale = step(.45, .95, f2 + .35 * n2) * (i2 > .62) * step(-.30, .30, T.noise(1.6, 3, seed=21)) * step(-.1, .5, up + .4 * n) * T.skin; c[:] = mix(c, rgb('#8fa8a6') * (1 + .3 * n2)[:, None], pale * .45)
    fine = T.noise(48, 4, stretch=(1, 1, .4), seed=6); c[:] = c * (1 + .14 * fine)[:, None]; scr = step(.62, .80, T.noise(6, 3, ridged=True, stretch=(.6, 1.6, .5), seed=12)) * step(.1, .5, T.noise(3, 3, seed=13)); c[:] = mix(c, rgb('#a9b7b2'), scr * .28 * T.skin); h += .0005 * fine
    edge = step(.10, .6, T.curv(.03)) * flip; c[:] = mix(c, rgb('#93a8a6'), edge * .40); q = (P - F32(HEAD)) @ F32(rot(PITCH)) / HS; q[:, 0] = np.abs(q[:, 0]); w = (1 - T.mouth) * T.skin
    c[:] = mix(c, rgb('#d8d0b4') * (1 + .15 * fine)[:, None], step(-.030, -.055, q[:, 1] + .012 * n2) * head_ * w * .8); c[:] = mix(c, rgb('#10181c'), step(.080, .045, np.linalg.norm((q - F32([.093, .034, .225])) * F32([1, 1, .7]), axis=1)) * head_ * w * .75)
    c[:] = c * (1 - .85 * step(.004, -.002, T.dist('nostril', False)) * T.skin)[:, None]; d['height'] *= step(-.003, .010, T.dist('almond', False))
    G = Sculpt(); g.sculpt(G, field_only=True); G.done(); occ = step(.055, .0, G.eval(T.P + T.N * .012)) * T.skin                       # contact with the tack, as in mount.py
    for L, k in g.strap_lines(): a, _ = g.along(L, T.P, k + .03); occ = np.maximum(occ, step(k + .022, k - .004, a))
    c[:] = c * (1 - .62 * occ)[:, None]; d['thin'] = np.clip(step(.45, .95, T.region('front3', 'rear3')) * .40 + step(-2.05, -2.3, z) * .3, 0, 1) * T.skin; return d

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
