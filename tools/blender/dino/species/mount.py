"""The player's Pteranodon: the anatomy of pteranodon.py at 1.5x with a longer back, stouter neck and longer hind legs, plus the bones of saddle and rider.
Tack, gloves and sleeves are a second model on the same bones (mount_gear.py), so that hands get their own 2 mm voxels and a full texture. src/dino/mount.js joins both.
The rider's eye is EYE = R0; positions of tack and hands are given relative to it, x = left, y = up, z = ahead."""
from pteranodon import *
import pteranodon as pt

AN = Anatomy(k=1.5, back=1.3, neck=1.1, fat=1.18, leg=1.7, y=1.02, sweep=5, fray=1.)
R0 = V3(0, 2.31, -1.00)
META = dict(length=3.2, height=2.4, span=9.0, gait='flyer', headSize=1.1, detailNormal=.5, wet=0)
VOXEL, VOXEL1, TRIS = .0065, .02, (38000, 3000)
SHADOW_LOD1 = True
TEXEL_PUSH, AO, DETAIL, MASK, GLOW = .018, (.07, .5), .075, [1, .2, 0, 0, .2, .12, 0], [0] * 7
UV = pt.uv_regions(AN, 1.3)
s_ = AN.s
DENSE = [(s_(AN.HEAD), (.2, .3, .3), 1), (s_(AN.HEAD + (0, 0, .5)), (.12, .3, .65), .7), (s_(AN.HEAD + (0, .22, -.3)), (.08, .35, .6), 1), (V3(0, 1.7, .55), (.3, .35, .9), 1), (s_(AN.W), (.6, .2, .4), .8)]
FACE = (s_(AN.HEAD) + (0, .05, .1), .7)

# rider: left hand on its handle. Hand frame: A outwards along the grip, F ahead, U up
GRIP = R0 + V3(.170, -.268, .535); HA = unit(V3(1, -.16, -.20)); HF = unit(V3(0, -.10, 1) - HA * (V3(0, -.10, 1) @ HA)); HU = np.cross(HF, HA)
hand = lambda a, f, u: GRIP + HA * a + HF * f + HU * u
WRIST, ELBOW = hand(.004, -.098, .026), R0 + V3(.420, -.375, .080)
FINGER = [(-.0385, .0141, 1.), (-.0126, .0145, 1.05), (.0131, .0140, 1.), (.0374, .0127, .88)]          # place along the grip, gloved radius, length

def sculpt(S):
    a = AN
    with S.at(scale=a.k): trunk(S, a); leg(S, a); arm(S, a); head(S, a); details(S, a, 9); membranes(S, a, 64, 18)
    # coat only where it frames the saddle: shoulders, breast and the first third of the neck; the ridge of the neck stays scaly
    hair(S, a, 2600, length=(.022, .046), width=.0013, zone=lambda P, N: step(a.nz(.62), a.nz(.18), P[:, 2]) * step(.80, .35, N[:, 1]) * step(a.z(-.60), a.z(-.40), P[:, 2]) + .02)

def rig(K):
    rig_animal(K); K.bone('POV', 'root', R0); K.bone('saddle', 'spine1', (0, 1.72, -.55)); K.bone('hand_l', 'saddle', WRIST); K.bone('forearm_l', 'hand_l', WRIST)
    for i, (a, r, l) in enumerate(FINGER): K.bone(f'fg{i}_l', 'hand_l', hand(a, -.012, .045))
    K.bone('thumb_l', 'hand_l', hand(-.026, -.070, .022))
def rig_animal(K): pt.rig(K, AN)

PAL = dict(PALETTE, membrane='#594a40', arm='#362b26', edge='#4a3e35', back='#40372d', flank='#7a634c', belly='#bfa884', pattern='#2a231d', crest='#a34c28', crest2='#33211c', fuzz='#4c3b2c', fuzz_tip='#a08460')
def paint(T):
    import mount_gear as g
    d = pt.paint(T, AN, PAL, scale=.0100, fuzz=.75); c, h = d['color'], d['height']; k = AN.k; z = T.P[:, 2] / k
    # the ridge of back and neck keeps its scales, larger and paler towards the midline
    rid = T.coat * step(.55, .85, T.up) * T.skin; ds, de, di = T.cells(.017, warp=.35); dome = step(0, .16, de) * (.55 + .45 * ds); col = rgb('#6a5a48') * (.62 + .45 * dome + .30 * (di - .5) + .35 * T.noise(3, 4))[:, None]; col = mix(col, rgb('#2f2821'), step(.1, .6, T.noise(5, 4, seed=3)) * .55)
    c[:] = mix(c, col, rid * .92); h[:] = mix(h, .0030 * dome + .0012 * T.noise(30, 3), rid); d['rough'][:] = mix(d['rough'], .72 - .18 * dome, rid)
    # contact with the tack: shade and flattened hair
    G = Sculpt(); g.sculpt(G, field_only=True); G.done(); occ = step(.055, .0, G.eval(T.P + T.N * .012)) * T.skin
    for L, w in g.strap_lines(): q, _ = g.along(L, T.P, w + .03); occ = np.maximum(occ, step(w + .022, w - .004, q))
    c[:] = c * (1 - .62 * occ)[:, None]; m = T.mat != MEMBRANE; h[:] = np.where(m, h * (1 - .7 * step(.5, 1, occ)), h); return d

# ---------------------------------------------------------------- motion
def clips(A):
    a = AN; neck = ['neck1', 'neck2', 'neck3', 'neck4']; A.leg('leg', ['thigh', 'shin', 'foot'], ['toes'], s_(a.B), s_(a.T)); wl, wr = Wing(a, 1), Wing(a, -1)
    for l in A.legs.values(): l.floor = .02             # the rest pose hangs in the air
    def rider(p, give=0., pull=0.):
        """Hands stay on the handles, elbows on the rider's body: the forearm swings about the wrist. give = saddle moving up into the arms (m)."""
        for sd, sg in (('_l', 1), ('_r', -1)):
            m = V3(sg, 1, 1); G, X = p.world('hand' + sd); e = (ELBOW + (0, .25 * give, -.02 * pull)) * m; w = WRIST * m; p.aim('forearm' + sd, frame(e - X, UPV) @ frame(e * 0 + (ELBOW - WRIST) * m, UPV).T)
    def body(p, y=0., z=0., pitch=0., roll=0.): p.move('hips', 0, y + math.sin(math.radians(pitch)) * -.12, z); p.rot('hips', pitch, 0, roll)
    def fly(p, t):
        shut(p, a); c, s, f = fly_pose(p, t, amp=1.05, mean=8, billow=1.5); w = lambda q: math.sin(2 * math.pi * t - q); body(p, .028 * w(.2), .012 * w(1.2), 1.6 * w(.1)); trail_legs(p, w(.5)); p.spread(['spine1', 'spine2'], -1.2 * w(.4)); p.spread(neck, 3 - 4.5 * w(.5)); p.rot('head', 2 + 4 * w(.8)); p.scale('ribs', 1 + .02 * s, 1, 1); rider(p, .028 * w(.2))
    def glide(p, t):
        shut(p, a, .5 * wave(t)); glide_pose(p, t, dihedral=8, flutter=1.15); body(p, .008 * wave(t, .1), 0, .5 * wave(t, .2), .5 * wave(t, .05)); trail_legs(p, .6 * wave(t, .3)); look = 7 * wave(t, .1) + 4 * wave(t, .3, 2); p.spread(neck, 3 + 1.2 * wave(t, .4), look * .6); p.rot('head', 2 - wave(t, .45), look * .4, -look * .3); rider(p, .008 * wave(t, .1))
    def hand_on(p, w, x, y, z, lean, out=.10, fold=160., open_=0., n=None, back=0., swing=0., up=0., rise=.62):
        """Knuckle at (x, y, z), metacarpal tilted by lean degrees (+ = top leans back, hand reaching ahead)."""
        q = math.radians(lean); w.stand(p, V3(w.sg * x, y, z), V3(-w.sg * out * .3, -math.cos(q), math.sin(q)), n=n if n is not None else V3(w.sg, .10, .15), pole=V3(w.sg, -.25 + .45 * up, -.60), fold=fold, open_=open_, back=unit(mix(V3(w.sg * .16, rise, -.78 - swing), V3(w.sg * .92, .22, -.42), back))); p.aim('digits' + w.sd, rot(20 - lean * .4, 18 * w.sg, 0))
    X0, Y0, REST = .52, .045, 1.53
    def feet(p, dz, dy, pitch=0., toe=0.):
        for i, l in enumerate(A.legs.values()): plant(p, l, dz=dz + (.10 if i else 0), dy=dy + .02 - l.ball[1], pitch=pitch, toe=toe, dx=(.24 - abs(l.ball[0])) * np.sign(l.ball[0]))
    def idle(p, t):
        br = wave(t, 0, 2); shut(p, a, 1 + wave(t, .1, 2)); body(p, .006 * br, 0, -5 + .4 * br, .6 * wave(t, .1)); p.scale('ribs', 1 + .03 * br, 1 + .012 * br, 1); p.scale('throat', 1 + .04 * wave(t, .1, 4)); look = 26 * pulse(t, .10, .22, .40, .52) - 22 * pulse(t, .56, .68, .84, .95)
        p.rot('neck1', -7); p.rot('neck2', -4, look * .3); p.rot('neck3', 6, look * .3); p.rot('neck4', 8, look * .2); p.rot('head', 4 + 5 * pulse(t, .26, .3, .34, .4), look * .3, -look * .15)
        for w in (wl, wr): hand_on(p, w, X0, Y0, .28, 6)
        feet(p, .35 - s_(a.B)[2] + s_(a.H)[2], 0.); rider(p, .006 * br)
    # gallop: both hands strike nearly together, vault over the metacarpals, hind feet land under the belly. One stride = 5.2 m (the game bobs the camera at speed / 5.2)
    V, STR = 14.5, 5.2; T_ = STR / V; DF, DH = .29, .20; LF, LH = STR * DF, STR * DH; ZF, ZH, LEAN = .14, -.84, 34
    A.meta['runSpeed'] = V
    def cyc(q, duty, L, lift):
        """Contact point offset along the ground: linear in stance, eased return with lift in the air. -> z, y, share of swing"""
        q %= 1
        if q < duty: return L / 2 - L * q / duty, 0., 0.
        u = (q - duty) / (1 - duty); m = -L * (1 - duty) / duty; e = u * u * (3 - 2 * u); z = (1 + 2 * u) * (1 - u) ** 2 * (-L / 2) + u * (1 - u) ** 2 * m + e * L / 2 + u * u * (u - 1) * m; return z, lift * math.sin(math.pi * u ** .85) ** 1.2, u
    def run(p, t):
        g = lambda q, n=1: math.sin(2 * math.pi * (n * t - q)); shut(p, a, 3 + 1.5 * g(.1)); body(p, .035 * g(.02) - .02, .03 * g(.3), -4 + 4.2 * g(.60), 1.2 * g(.2)); p.spread(['spine1', 'spine2'], 5 * g(.95)); p.rot('neck1', -3 - 4 * g(.66)); p.rot('neck2', -1 - 3 * g(.70)); p.rot('neck3', 3 + 2 * g(.76)); p.rot('neck4', 5 + 2 * g(.8)); p.rot('head', 1 + 3.5 * g(.86)); p.scale('ribs', 1 + .025 * g(.3), 1, 1)
        for w, o in ((wl, 0.), (wr, .07)):
            z, y, u = cyc(t - o, DF, LF, .46); air = math.sin(math.pi * u); lean = LEAN * z / (LF / 2) if u == 0 else LEAN * z / (LF / 2) * (1 - air) + (-38 + 88 * float(step(.25, .85, u))) * air
            hand_on(p, w, X0 + .10 * air, Y0 + y, ZF + z, lean, swing=.25 * z / LF, up=air, n=V3(w.sg, .10 + .15 * air, .15), rise=.50 - .30 * z / LF)      # finger lower while the hand is ahead: its tip must stay under the rider's eye
        for i, l in enumerate(A.legs.values()):
            z, y, u = cyc(t - .47 - .06 * i, DH, LH, .30); air = math.sin(math.pi * u); plant(p, l, dz=ZH - l.ball[2] + z, dy=y + .02 - l.ball[1], pitch=(-6 + 30 * (.5 - z / LH)) if u == 0 else 24 + 40 * air * (1 - u), dx=(.26 - abs(l.ball[0])) * np.sign(l.ball[0]), toe=18 * air)
        rider(p, .04 * g(.02), g(.3))
    def jump(p, t):
        """One shot, 0.95 s = the player's air time: vault off the hands, wings half open at the top, reach for the ground."""
        up = pulse(t, .0, .16, .55, .92); land = pulse(t, .62, .86, .94, 1.0); o = pulse(t, .06, .30, .62, .92); shut(p, a, 4 * o); body(p, .03 * up - .03 * land, .02 * up, -4 - 6 * pulse(t, .0, .14, .3, .55) + 7 * land); p.rot('neck1', -4 + 5 * o); p.rot('neck2', -2 + 3 * o); p.rot('neck3', 3 - 2 * o); p.rot('neck4', 5 - 3 * o); p.rot('head', 1 + 3 * land)
        for w in (wl, wr):
            z = mix(-.35, .75, float(step(.25, .92, t))); hand_on(p, w, X0 + .62 * o, Y0 + .40 * o, .30 + z * 1. + .15 * o, -26 * (1 - float(step(.1, .5, t))) + 34 * land + 10 * o, out=.1 - 2.6 * o, back=o, open_=.6 * o, rise=.50 - .25 * z, n=V3(w.sg, .10 + 1.1 * o, .15))
        for i, l in enumerate(A.legs.values()): plant(p, l, dz=-.62 - l.ball[2] - .35 * o + .25 * land, dy=.28 * o + .02 - l.ball[1], pitch=20 + 34 * o, dx=(.26 - abs(l.ball[0])) * np.sign(l.ball[0]), toe=20 * o)
        rider(p, .05 * up - .04 * land)
    def duck(p, t):
        """One shot, 1.05 s = three strides kept low: neck stretched flat. The game lowers the whole animal with the eye (0.74 m), so here the ground comes up by LOW instead of the body going down: the feet follow by half of it, the hands not at all. Out of the rider's sight, and a wrist raised to shoulder height makes the elbow IK flip."""
        dn = pulse(t, .0, .16, .84, 1.); q = 3 * t; run(p, q % 1); low = .68 * dn; p.move('hips', 0, -.04 * dn, .03 * dn); p.rot('hips', 3.5 * dn); p.rot('neck1', 12 * dn); p.rot('neck2', 3 * dn); p.rot('neck3', -6 * dn); p.rot('neck4', -6 * dn); p.rot('head', -4 * dn)
        for w, o in ((wl, 0.), (wr, .07)):
            z, y, u = cyc(q - o, DF, LF, .18); air = math.sin(math.pi * u); lean = LEAN * z / (LF / 2) if u == 0 else LEAN * z / (LF / 2) * (1 - air) + (-38 + 88 * float(step(.25, .85, u))) * air; hand_on(p, w, X0 + .1 * air, Y0 + y, ZF + z, lean, swing=.25 * z / LF, up=.5 * air * (1 - dn), rise=.62 - .52 * dn, n=V3(w.sg, .10 + .15 * air + .25 * dn, .15))
        for i, l in enumerate(A.legs.values()): z, y, u = cyc(q - .47 - .06 * i, DH, LH, .22); air = math.sin(math.pi * u); plant(p, l, dz=ZH - l.ball[2] + z, dy=y + .5 * low + .02 - l.ball[1], pitch=(-6 + 30 * (.5 - z / LH)) if u == 0 else 24 + 40 * air * (1 - u), dx=(.26 - abs(l.ball[0])) * np.sign(l.ball[0]), toe=18 * air)
        rider(p, -.05 * dn, 0)
    slips(A, run, V, T_, DF, DH, (wl, wr)); A.meta['pov'] = R0.tolist(); A.meta['stride'] = STR
    return dict(run=(T_, 20, run), fly=(1.1, 26, fly), glide=(4.0, 72, glide), idle=(6.4, 56, idle), jump=(.95, 24, jump), duck=(3 * T_, 54, duck))

def slips(A, run, V, T, duty, hind, wings):
    """Knuckles in contact must move back at ground speed."""
    worst = 0
    for w, o in zip(wings, (0., .07)):
        a = None
        for i in range(49):
            t = o + duty * i / 48; p = Pose(A.K); run(p, t % 1); G, X = p.world('wing4' + w.sd); z = X[2] + V * T * (t - o); a = z if a is None else a; worst = max(worst, abs(z - a), abs(X[1] - .045))
    w2 = 0
    for i, l in enumerate(A.legs.values()):
        a = None
        for j in range(49): t = .47 + .06 * i + hind * j / 48; p = Pose(A.K); run(p, t % 1); G, X = p.world(l.b[2]); b = X + G @ (l.ball - l.h); z = b[2] + V * T * (t - .47); a = z if a is None else a; w2 = max(w2, abs(z - a))
    print(f'  run: {V} m/s, knuckle slip {worst * 100:.2f} cm, hind foot slip {w2 * 100:.2f} cm')
