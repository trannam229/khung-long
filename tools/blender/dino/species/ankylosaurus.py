"""Ankylosaurus magniventris, adult, 7 m: low and very broad, osteoderm rows, two neck rings, horned armoured head, bone club on a stiff tail."""
from _quad import *

META = dict(length=7, height=1.9, gait='quad', headSize=.85)
VOXEL, VOXEL1 = .010, .017
DETAIL = .22; MASK = [1, .25, 0, 0, .2, .35, .12]
HEAD, PITCH, OPEN, SCALE, JAW = (0, 1.14, 1.92), 14, 14, 1.12, (0, -.13, .02)
FACE = ((0, 1.02, 2.32), .72)
F = [(.62, .98, .92), (.80, .56, .66), (.72, .22, .86), (.72, .08, .92)]
H = [(.56, 1.14, -.92), (.70, .64, -.62), (.66, .25, -.88), (.66, .09, -.76)]
TIPS = (.72, .03, 1.08), (.66, .03, -.56)
BODY = [(0, .86, -4.42, .05, .05, .05), (0, .87, -4.05, .085, .075, .08), (0, .88, -3.5, .105, .09, .10), (0, .92, -2.9, .15, .13, .15), (0, .98, -2.3, .24, .20, .24, 2.1), (0, 1.06, -1.75, .42, .30, .38, 2.2, .06), (0, 1.12, -1.2, .72, .42, .50, 2.3, .06), (0, 1.13, -.6, .94, .48, .58, 2.4, .04), (0, 1.12, .0, 1.02, .49, .62, 2.4, .04),
        (0, 1.10, .5, .95, .46, .58, 2.4, .04), (0, 1.08, .95, .74, .42, .50, 2.3, .04), (0, 1.08, 1.30, .52, .36, .41, 2.2), (0, 1.09, 1.62, .39, .29, .33, 2.2), (0, 1.10, 1.92, .31, .24, .27, 2.2)]
SP, NK, TL = [(1.14, -.35), (1.13, .15), (1.10, .65)], [(1.09, 1.14), (1.10, 1.55)], [(1.08, -1.45), (1.00, -2.05), (.94, -2.65), (.90, -3.25), (.88, -3.80)]
ROW = lambda z, j: float(np.interp(z, [b[2] for b in BODY], [b[j] for b in BODY]))
def osteoderms():
    """(centre angle from the spine, z, size, keel): rows that taper from the shoulders to the tail."""
    r = np.random.default_rng(2); out = []
    for a, s, k, z0, z1, n in ((13, .105, .5, 1.02, -1.55, 11), (36, .125, .7, .98, -1.60, 11), (59, .125, .8, .94, -1.50, 10)):
        for i in range(n): t = i / (n - 1); out.append((a + r.uniform(-2, 2), z0 + (z1 - z0) * (t + (.5 / n if a == 36 else 0)) + r.uniform(-.02, .02), s * (.80 + .35 * math.sin(math.pi * min(1, t * .9 + .2))) * r.uniform(.78, 1.2), k * r.uniform(.8, 1.25)))
    for a, s, k, n in ((22, .085, .7, 6), (68, .095, 1.1, 6)):
        for i in range(n): t = i / (n - 1); out.append((a, -1.85 - 1.25 * t, s * (1 - .45 * t), k))
    return out

def sculpt(S):
    S.tube('body', BODY, 'body')
    S.blob('ilium', (.42, 1.42, -.95), (.40, .16, .70), 'body', .2, yaw=4); S.muscle('scapula', [(.66, .92, 1.10), (.84, 1.22, .85), (.66, 1.46, .30)], .17, 'body', .26, flat=.50, tendon=.45); S.blob('pectoral', (.24, .80, 1.05), (.42, .22, .36), 'body', .2, pitch=14); S.blob('gut', (0, .74, -.15), (.80, .26, .95), 'body', .25)
    S.muscle('neck_side', [(.50, 1.0, 1.15), (.34, 1.02, 1.55), (.25, 1.05, 1.95)], .19, 'body', .12, flat=.8, tendon=.6); S.muscle('cfl', [(.04, .86, -2.9), (.20, .92, -2.1), (.46, .94, -1.4), (.60, .92, -1.0)], .20, 'body', .1, flat=.7, belly=.7, tendon=.2)
    head(S); limbs(S); r = np.random.default_rng(7)
    for i in range(7): z = 1.22 + .10 * i; q, d = ROW(z, 3), ROW(z, 5); S.line('fold', [(q * math.sin(a), ROW(z, 1) - d * 1.05 * math.cos(a), z + .12 * math.cos(a)) for a in np.linspace(0, 1.5, 7)], -.009 * r.uniform(.6, 1.5), .024)
    for i in range(10): z = .55 - .13 * i; S.line('fold', [(ROW(z, 3) * .98, .98, z), (ROW(z, 3) * .90, .74, z + .03), (ROW(z, 3) * .6, .54, z + .08)], -.009 * r.uniform(.4, 1.6), .034)
    def place(a, z, sink):                                                              # point, normal and tilt on the armour deck
        t = math.radians(a); y, w, u = ROW(z, 1), ROW(z, 3), ROW(z, 4); p = V3(w * 1.02 * math.sin(t) ** .85, y + u * math.cos(t) ** .8, z); p = S.snap([p], .3)[0]; n = unit(V3(math.sin(t) / w, math.cos(t) / u, 0)); return p - n * sink, n, -math.degrees(math.atan2(n[0], n[1]))
    O = [(*place(a, z, s * .18), s, k) for a, z, s, k in osteoderms()]
    for p, n, roll, s, k in O:
        S.blob('osteo', p, (s * .82, s * .40, s * 1.08), 'body', s * .16, roll=roll); S.blob('osteo', p + n * s * .22 * k - (0, 0, s * .16), (s * .22, s * .46 * k + s * .1, s * .86), 'body', s * .30, roll=roll, pitch=8)
    for i, (z, s) in enumerate([(.90, .24), (.56, .28), (.21, .29), (-.14, .27), (-.48, .24), (-.80, .20), (-1.10, .16)]):       # flank spikes: broad blades pointing out and back
        p = S.snap([(ROW(z, 3), 1.16 + .05 * abs(i - 2), z)], .3)[0]; d = unit(V3(.93, .12, -.42)); S.tube('osteo', [(*(p - d * .07), s * .62, s * .26), (*(p + d * s * .30), s * .50, s * .19), (*(p + d * s * .85), s * .24, s * .09), (*(p + d * s * 1.12), s * .05, s * .03)], 'body', .035, up=(0, 1, 0), cap=(.03, .008))
    for z, s, w in ((1.52, .115, 1.), (1.20, .145, 1.)):                                # cervical half rings: fused keeled plates on a band
        S.tube('ring', [(*(place(a, z, .02)[0]), .035, .075) for a in np.linspace(0, 84, 8)], 'body', .04, up=(1, 1, 0))
        for a in (18, 48, 78): p, n, roll = place(a, z, s * .12); S.blob('osteo', p, (s * .95, s * .42, s), 'body', s * .2, roll=roll); S.blob('osteo', p + n * s * .30 - (0, 0, s * .25), (s * .26, s * .55, s * .85), 'body', s * .35, roll=roll, pitch=16)
    for q in range(120):                                                                 # scattered small studs between the big scutes
        a, z = r.uniform(6, 72), r.uniform(-1.5, 1.0); p, n, roll = place(a, z, .004)
        if min(np.linalg.norm(p - o[0]) / o[3] for o in O) < 1.12: continue
        s = r.uniform(.022, .040); S.blob('stud', p, (s, s * .6, s), 'body', s * .4, roll=roll)
    for z, s in ((-3.45, .055), (-3.72, .06)): S.blob('osteo', (.10, .90, z), (s, s * .9, s * 1.5), 'body', .03)
    # club: two big side knobs, two at the end, vertebral handle inside
    S.blob('club', (0, .86, -4.30), (.19, .125, .30), 'body', .08); S.blob('club', (.215, .855, -4.22), (.185, .135, .275), 'body', .07, yaw=-6, roll=-6); S.blob('club', (.125, .86, -4.55), (.125, .110, .150), 'body', .06, yaw=24)
    S.line('club_seam', [(.10, 1.0, -3.98), (.09, 1.0, -4.2), (.10, .99, -4.40), (.20, .95, -4.46), (.33, .88, -4.42)], -.014, .024); S.line('club_ridge', [(.30, .96, -4.02), (.37, .92, -4.20), (.33, .92, -4.40)], .016, .035)

def head(S):
    with S.at(HEAD, PITCH, scale=SCALE):
        S.tube('skull', [(0, .0, -.12, .22, .135, .15, 2.4), (0, .0, .04, .285, .160, .185, 2.8), (0, .0, .20, .285, .165, .190, 2.9), (0, -.005, .35, .240, .155, .175, 2.9), (0, -.025, .48, .190, .130, .150, 2.8), (0, -.050, .57, .150, .102, .122, 2.5), (0, -.058, .610, .143, .094, .114, 2.4)], 'head', .05, cap=(.06, .095))
        S.tube('sq_horn', [(.21, .09, .02, .085, .085), (.285, .135, -.07, .062, .065), (.345, .175, -.17, .030, .032), (.368, .195, -.215, .010, .010)], 'head', .05); S.tube('qj_horn', [(.24, -.13, .09, .060, .085), (.305, -.175, .03, .046, .062), (.36, -.215, -.05, .020, .026), (.375, -.228, -.08, .008, .010)], 'head', .05)
        S.blob('supraorb', (.235, .105, .20), (.060, .040, .110), 'head', .05, yaw=-10, roll=-22); S.blob('cheekb', (.235, -.09, .22), (.045, .055, .12), 'head', .06, yaw=-12)
        r = np.random.default_rng(3)
        for x, z, s in ((.0, .10, .075), (.10, .04, .062), (.11, .17, .070), (.0, .25, .072), (.10, .31, .062), (.0, .39, .060), (.085, .43, .050), (.0, .505, .046), (.18, .33, .046), (.17, .10, .050), (.06, .55, .034), (.145, .46, .036), (.0, -.04, .06), (.12, -.07, .055)):
            y = np.interp(z, [0, .3, .5, .62], [.150, .150, .100, .045]) - .30 * x * x / .3; S.blob('capute', (x, y, z), (s * 1.0, s * .42, s * 1.05), 'head', .014, pitch=np.interp(z, [.3, .6], [2, 20]), roll=-x * 60, yaw=r.uniform(-30, 30))
        with S.at(JAW, OPEN): S.tube('jaw', [(0, -.045, -.05, .165, .055, .075, 2.4), (0, -.055, .10, .215, .060, .090, 2.6), (0, -.055, .26, .190, .055, .085, 2.6), (0, -.050, .40, .150, .050, .075, 2.5), (0, -.045, .51, .120, .043, .062, 2.4), (0, -.043, .55, .112, .040, .057, 2.3)], 'jaw', .02, cap=(.04, .085))
        S.muscle('adductor', [(.20, -.05, .06), (.205, -.16, .09), (.15, -.26, .08)], .075, 'head', .05, flat=.6, tendon=.6)
        S.tube('mouth', [(0, -.200, .18, .145, .035, .05, 2.6), (0, -.205, .33, .140, .060, .055, 2.8), (0, -.210, .47, .108, .060, .055, 2.8), (0, -.215, .58, .078, .050, .055, 2.6), (0, -.218, .635, .050, .038, .05, 2.4)], None, .010, 'sub', cap=(.04, .04))
        with S.at(JAW, OPEN): S.tube('mouth', [(0, .008, .14, .150, .04, .045, 2.6), (0, .008, .28, .132, .042, .048, 2.8), (0, .010, .42, .098, .042, .045, 2.8), (0, .012, .52, .070, .038, .038, 2.6), (0, .014, .57, .045, .03, .032, 2.4)], None, .010, 'sub', cap=(.04, .04)); S.tube('tongue', [(0, -.030, .14, .08, .025, .03), (0, -.026, .32, .068, .022, .025), (0, -.022, .48, .030, .012, .02)], 'jaw', .014)
        eye(S, (.246, .022, .235), .035, (.92, .06, .38), brow=.9); S.blob('nostril', (.118, -.045, .585), (.028, .026, .034), None, .016, 'sub', yaw=35); S.line('nostril_rim', [(.15, -.08, .55), (.14, -.01, .55), (.11, .0, .60), (.08, -.02, .63)], .008, .014); S.line('beak_edge', [(.15, .0, .50), (.165, -.06, .505), (.155, -.13, .51)], -.007, .013)

def limbs(S):
    a, b, c, d = F
    S.tube('uparm', [(.60, 1.06, .92, .19, .22, .25), (*a, .19, .22, .24), (.72, .76, .77, .165, .18, .19), (*b, .135, .145, .155)], 'arm', .14, up=UP, cap=(.15, .08)); S.muscle('deltoid', [(.72, 1.10, 1.02), (.84, .84, .90), (.80, .60, .76)], .125, 'arm', .15, flat=.65, tendon=.45); S.muscle('triceps', [(.70, 1.04, .62), (.83, .80, .50), (.81, .56, .52)], .14, 'arm', .08, flat=.65, tendon=.45)
    S.blob('olecranon', (.81, .58, .53), (.065, .075, .055), 'arm', .06); S.tube('forearm', [(*b, .130, .135, .145), (.76, .39, .76, .118, .122, .130), (*c, .112, .112, .118)], 'arm', .06, up=UP); S.muscle('extensor', [(.83, .56, .75), (.79, .40, .85), (.74, .26, .92)], .07, 'arm', .05, flat=.8, tendon=.5)
    foot(S, 'arm', c, d, .150, .170, .14, [(-46, .9), (-16, 1.05), (14, 1.05), (44, .9), (72, .7)], .054, claw=.34)
    a, b, c, d = H
    S.tube('thigh', [(.52, 1.22, -.92, .22, .33, .34, 2.1), (.60, 1.00, -.80, .24, .32, .33, 2.1), (.67, .80, -.70, .20, .24, .26, 2.1), (*b, .150, .165, .18)], 'leg', .15, up=UP, cap=(.15, .08)); S.muscle('quad', [(.60, 1.20, -.60), (.74, .92, -.50), (.73, .64, -.50)], .16, 'leg', .09, flat=.7, tendon=.5); S.muscle('hamstring', [(.56, 1.10, -1.24), (.68, .86, -1.02), (.70, .58, -.80)], .16, 'leg', .1, flat=.68, tendon=.45)
    S.tube('shin', [(*b, .142, .148, .165), (.68, .44, -.76, .128, .130, .15), (*c, .118, .118, .126)], 'leg', .06, up=UP); S.muscle('gastroc', [(.70, .62, -.74), (.68, .44, -.88), (.66, .28, -.98)], .11, 'leg', .06, flat=.85, tendon=.4, belly=.35)
    foot(S, 'leg', c, d, .165, .20, .155, [(-34, 1.05), (0, 1.1), (34, 1.0)], .062, claw=.36)
    r = np.random.default_rng(8)
    for (x, y, z), w, n, J in ((F[1], .145, 5, F), (F[2], .118, 4, F), (H[1], .16, 5, H), (H[2], .125, 4, H)):
        for i in range(n): yy = y + (i - n / 2) * .042; zz = np.interp(yy, [J[2][1], J[1][1], J[0][1]], [J[2][2], J[1][2], J[0][2]]); S.line('fold', [(x + w * math.sin(q), yy + .015 * math.cos(q * 2 + i), zz + w * math.cos(q)) for q in np.linspace(-.1, 2.7, 7)], -.007 * r.uniform(.5, 1.5), .016)

def rig(K):
    J = V3(*HEAD) + rot(PITCH) @ V3(*JAW) * SCALE
    rig_quad(K, (1.14, -.90), SP, NK, HEAD, (J, J + rot(PITCH + OPEN) @ V3(0, 0, .8)), TL, BODY[0][:3], F, H, TIPS, None, soft=.07, head_soft=.03)
    K.bone('ribs', 'spine2', (.45, .95, -.1)); K.soft('ribs', (.45, .85, -.1), (.65, .55, .85), .7, ['spine1', 'spine2', 'spine3'])
TRIS = (30000, 5800); KEEP_DENSE = True
DENSE = [((0, 1.0, 2.35), (.42, .36, .55), .9), ((.28, 1.12, 2.18), (.08, .08, .08), 1), ((.18, .87, -4.32), (.32, .2, .42), .5), ((.45, 1.45, -.3), (.62, .35, 1.6), .35)]
UV = quad_uv(5, 3, 2, F, H, head=1.5)

def paint(T):
    z, y = T.P[:, 2], T.P[:, 1]; up = T.up; body = 1 - T.region('head', 'jaw'); n = T.noise(1.1, 4)
    # red-brown hide with dark cross bands on the back, sandy underside, bone-coloured keratin on every scute
    band = step(.05, .6, np.sin(2 * math.pi * (z * 1.0 + .35 * T.noise(.8, 3, seed=1))) + .9 * T.noise(2.0, 4, seed=2)) * step(-.3, .3, up + .3 * n) * body
    d = skin(T, '#4a3528', '#7a5a40', '#b99a72', band * .62, '#231a15', scale=.024, wrinkle=1.2, feature=.95, mud='#5a4431', mud_height=.30, crack=.25, claw=('#1f1a16', '#5a4c3b'), iris=('#9a6a26', '#301a08'), pupil=.30, rough=.68); c = d['color']
    L = local(T, HEAD, PITCH, SCALE); h = np.clip((T.region('head') + T.region('jaw')) * T.skin, 0, 1) * (1 - T.mouth)
    o = np.maximum.reduce([step(.014, -.008, T.dist(k, False)) * w for k, w in (('osteo', 1.), ('stud', .8), ('capute', .75), ('sq_horn', .95), ('qj_horn', .95), ('supraorb', .7), ('ring', .5))]) * T.skin; f = T.noise(14, 4); pit = T.noise(34, 3, ridged=True); ridge = step(.05, .5, T.c2)
    k = mix(mix(np.tile(rgb('#6d5a45'), (len(z), 1)), rgb('#b59b74'), step(-.2, .5, f + .5 * T.noise(4, 3, seed=4))), rgb('#cdb68e'), ridge * .45); c[:] = mix(c, k * (1 + .35 * f - .22 * step(.3, .8, pit))[:, None] * (.62 + .45 * np.clip(T.ao, 0, 1))[:, None], o * .82); d['rough'] = mix(d['rough'], .50 + .22 * np.abs(f) + .1 * step(.3, .8, pit), o * .9); d['height'] = mix(d['height'], .0035 * f - .0030 * step(.25, .8, pit), o * .85)
    cl = step(.03, -.01, T.dist('club', False)) * T.skin * step(-3.86, -3.98, z); c[:] = mix(c, mix(rgb('#5b4a39')[None], rgb('#a68e6b')[None], step(-.3, .4, f + .4 * T.noise(3, 3))[:, None]) * (1 + .4 * f - .35 * step(.2, .8, pit))[:, None], cl * .88); d['rough'] = mix(d['rough'], .55 + .2 * np.abs(f), cl); d['height'] = mix(d['height'], .006 * f - .006 * step(.2, .8, pit), cl)
    beak = step(.500, .525, L[:, 2] + .01 * T.noise(20, 2) - .05 * step(-.18, -.26, L[:, 1])) * h; g = T.noise(9, 4, stretch=(4, 1, 4)); c[:] = mix(c, rgb('#33291f') * (1 + .8 * g)[:, None], beak * .9); d['rough'] = mix(d['rough'], .42 + .2 * np.abs(g), beak); d['height'] = mix(d['height'], .002 * g, beak)
    r = np.linalg.norm((L - F32([.246, .022, .235])) / F32([.07, .05, .10]), axis=1) + .4 * T.noise(16, 3); c[:] = mix(c, c * .4, step(1.25, .5, r) * h * .85); c[:] = mix(c, c * .10, step(.008, -.006, T.dist('nostril', False)) * T.skin); d['height'] *= step(-.008, .02, T.dist('almond', False)) * .999 + .001
    c[:] = np.clip(c, 0, 1) ** .88                                                  # lift the dark tones: the player mostly sees the animal against the sun
    lipline(T, d, .014); lids(T, d, .039); return d
def DETAIL_AT(V): L = (V - F32(HEAD)) @ F32(rot(PITCH)) / SCALE; return 1 - .90 * step(.47, .53, L[:, 2])

def base(p): p.rot('jaw', -OPEN - 1.5)
def clips(A):
    def call(p, t, spine, neck, tail):
        base(p); up = pulse(t, .02, .18, .24, .36); out = pulse(t, .22, .36, .74, .97); sh = math.sin(2 * math.pi * 9 * t) * pulse(t, .34, .42, .64, .78); s = math.sin(2 * math.pi * 1.6 * (t - .30)) * pulse(t, .26, .40, .72, .95)
        p.move('hips', .04 * s, -.02 - .03 * out, -.04 * up); p.rot('hips', 0, 8 * s, -2 * s); p.spread(spine, 1 * up - 1 * out, -9 * s, 2 * s); p.spread(neck, 8 * up - 12 * out, 1.5 * sh - 6 * s); p.rot('head', 5 * up - 14 * out, 1.5 * sh, 3 * sh); p.rot('jaw', 22 * out + 2 * sh); p.scale('ribs', 1 + .05 * up - .02 * out, 1 + .04 * up, 1)
        for i, b in enumerate(tail): p.rot(b, -5 * out if i < 2 else 0, 17 * math.sin(2 * math.pi * 1.6 * (t - .30) - .22 * i) * pulse(t, .26, .40, .72, .95))     # the club swings as one stiff lever
        A.stand(p)
    return quad_clips(A, F, H, TIPS, 3, 2, 5, base,
        walk=dict(T=1.30, duty=.67, L=.74, lift=.09, phases=dict(leg_l=0, arm_l=.25, leg_r=.5, arm_r=.75), bob=.010, sway=.05, roll=2.6, yaw=4, nod=2.4, drop=.035, narrow=.08, tail_yaw=26, scap=.09, jaw=.3),
        run=dict(T=.56, duty=.48, L=.90, lift=.13, phases=dict(leg_l=0, arm_l=.44, leg_r=.5, arm_r=.94), bob=-.018, sway=.035, roll=2.6, yaw=4.5, nod=2.5, drop=.06, narrow=.10, tail_yaw=22, tail_up=10, scap=.11, jaw=2.5),
        idle=dict(sway=.035, look=20, graze=12, tail=40), call=call)
