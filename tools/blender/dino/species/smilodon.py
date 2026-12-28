"""Smilodon populator, the largest sabre-toothed cat: 1.2 m at the shoulder, 2.1 m without the bobbed tail. Bear-like chest and forelegs, sloping back, short hind legs,
broad head with flat curved sabres. Short painted fur, hair cards (mammoth.hair_paint) on neck, cheeks, chest, belly line, elbows and tail. Sculpted 2.5 times life size (SCALE)."""
from _quad import *
from mammoth import hair_paint, lin

SCALE = .40
META = dict(length=2.4, height=1.25, gait='quad', headSize=.46, detailNormal=.12, detailColor=.1)
VOXEL, VOXEL1 = .0105, .018
DETAIL = .25; MASK = [.2, .2, 0, 0, .2, .35, .1]
HEAD, PITCH, OPEN, JAW = (0, 2.74, 2.02), 12, 24, (0, -.17, .13)
FACE = ((0, 2.58, 2.58), .68)
F0 = [(.40, 2.02, 1.28), (.47, 1.36, .84), (.44, .46, 1.00), (.44, .14, 1.12)]; F = [(x + .055, y, z) for x, y, z in F0]           # F0: before the forelegs were set wider apart
H = [(.26, 2.20, -1.42), (.42, 1.42, -.92), (.36, .66, -1.62), (.37, .14, -1.38)]
TIPS = (.495, .05, 1.42), (.37, .05, -1.10)
BODY = [(0, 2.08, -1.96, .18, .20, .30), (0, 2.07, -1.78, .34, .36, .50), (0, 2.07, -1.38, .44, .45, .60, 2.1), (0, 2.09, -.8, .43, .47, .56, 2.1), (0, 2.10, -.2, .49, .53, .63, 2.1), (0, 2.10, .4, .63, .65, .75, 2.1, .1), (0, 2.12, .92, .65, .75, .83, 2.1, .18), (0, 2.18, 1.34, .54, .58, .70, 2.1, .12), (0, 2.22, 1.62, .33, .36, .44)]
NECK = [(0, 2.36, 1.02, .48, .44, .54), (0, 2.50, 1.42, .50, .43, .55), (0, 2.63, 1.82, .44, .38, .49), (0, 2.71, 2.10, .36, .31, .40)]
TAIL = [(0, 2.24, -1.86, .115), (0, 2.12, -2.08, .095), (0, 1.94, -2.24, .080), (0, 1.76, -2.34, .062), (0, 1.66, -2.38, .036)]
WHISK = [(.150, -.105, .815), (.178, -.115, .755), (.170, -.150, .800), (.188, -.160, .735), (.172, -.190, .770), (.185, -.080, .700), (.125, -.100, .860), (.140, -.145, .850), (.195, -.120, .690), (.198, -.165, .670), (.186, -.200, .710), (.145, -.185, .835)]      # roots of the whiskers
EYE_AT, EYE_R, HS = (.166, .098, .530), .058, 1.12            # HS: size of the head

def sculpt(S):
    S.tube('body', BODY, 'body'); S.tube('neck', NECK, 'body', .22, cap=(.2, .1))
    S.tube('spine', [(0, 2.38, -1.7, .05), (0, 2.48, -1.3, .06), (0, 2.52, -.7, .06), (0, 2.60, -.1, .06), (0, 2.72, .5, .07), (0, 2.86, .95, .08), (0, 2.88, 1.4, .08)], 'body', .14); S.tube('epaxial', [(.10, 2.38, -1.5, .09), (.13, 2.44, -.7, .11), (.14, 2.54, 0, .11), (.15, 2.62, .6, .10)], 'body', .12)
    S.muscle('scapula', [(.44, 1.98, 1.34), (.54, 2.40, 1.12), (.26, 2.90, .80)], .17, 'body', .12, flat=.55, tendon=.55); S.muscle('trapezius', [(.12, 2.74, 1.70), (.24, 2.76, 1.20), (.20, 2.72, .55)], .16, 'body', .14, flat=.8, tendon=.5)
    S.muscle('brachioceph', [(.32, 2.55, 1.98), (.46, 2.28, 1.66), (.48, 1.92, 1.42)], .19, 'body', .12, flat=.8, tendon=.6); S.blob('pectoral', (.12, 1.72, 1.36), (.30, .30, .28), 'body', .22, pitch=15); S.blob('chest', (0, 1.74, 1.46), (.16, .30, .20), 'body', .2); S.blob('sternum', (0, 1.52, .90), (.26, .18, .50), 'body', .2)
    S.muscle('lat', [(.44, 1.90, .70), (.50, 2.10, .20), (.30, 2.34, -.60)], .08, 'body', .22, flat=.6, tendon=.35); S.blob('gut', (0, 1.72, -.30), (.34, .24, .70), 'body', .2); S.blob('hip', (.27, 2.32, -1.38), (.14, .13, .28), 'body', .16)
    S.tube('tail', TAIL, 'tail', .10)
    head(S); limbs(S); fur(S)

def head(S):
    with S.at(HEAD, PITCH, scale=HS):
        S.tube('skull', [(0, .04, -.12, .22, .20, .24), (0, .07, .08, .290, .235, .29, 2.1), (0, .07, .27, .320, .250, .30, 2.2), (0, .05, .43, .290, .235, .27, 2.3), (0, .01, .57, .200, .185, .235, 2.3, .25), (0, -.025, .70, .165, .155, .205, 2.4, .25), (0, -.045, .80, .150, .140, .180, 2.4, .2), (0, -.06, .865, .115, .110, .150, 2.3, .1)], 'head', .08, cap=(.12, .05))
        with S.at(JAW, OPEN): S.tube('jaw', [(0, -.05, -.06, .20, .12, .14, 2.2), (0, -.09, .14, .215, .10, .15, 2.3), (0, -.085, .36, .165, .085, .125, 2.3), (0, -.075, .52, .122, .075, .135, 2.3), (0, -.070, .64, .104, .070, .155, 2.3), (0, -.065, .720, .075, .055, .130, 2.1)], 'jaw', .025, cap=(.06, .035))
        S.muscle('temporal', [(.10, .27, .02), (.20, .22, .18), (.25, .08, .34)], .10, 'head', .09, flat=.8); S.muscle('zygoma', [(.27, -.03, .16), (.300, -.045, .34), (.235, -.03, .50)], .075, 'head', .07, flat=.75, tendon=.5)
        S.muscle('masseter', [(.27, -.06, .30), (.275, -.22, .20), (.20, -.36, .10)], .125, 'head', .09, flat=.65, tendon=.55); S.muscle('masseter2', [(.20, -.24, .22), (.20, -.32, .14), (.14, -.38, .02)], .10, 'jaw', .08, flat=.7, tendon=.55)
        S.tube('bridge', [(0, .225, .46, .070, .05), (0, .140, .61, .062, .05), (0, .090, .74, .064, .046), (0, .052, .85, .070, .038)], 'head', .06)
        # broad whisker pads that carry the roots of the sabres
        S.blob('pad', (.094, -.128, .765), (.098, .100, .135), 'head', .05, yaw=-12); S.blob('pad', (.112, -.145, .655), (.090, .095, .13), 'head', .06, yaw=-10)
        S.tube('mouth', [(0, -.255, .20, .13, .04, .06, 2.4), (0, -.250, .40, .125, .055, .06, 2.6), (0, -.245, .56, .108, .055, .06, 2.6), (0, -.243, .70, .094, .055, .06, 2.6), (0, -.243, .815, .070, .045, .06, 2.4)], None, .010, 'sub', cap=(.06, .035))
        with S.at(JAW, OPEN): S.tube('mouth', [(0, .035, .14, .125, .06, .055, 2.4), (0, .035, .34, .100, .06, .060, 2.6), (0, .035, .50, .072, .06, .055, 2.6), (0, .035, .64, .058, .06, .045, 2.4)], None, .010, 'sub', cap=(.06, .03)); S.tube('tongue', [(0, -.03, .10, .075, .03, .04), (0, -.018, .32, .068, .025, .03), (0, -.012, .48, .052, .018, .025), (0, -.008, .59, .030, .012, .018)], 'jaw', .015)
        eye(S, EYE_AT, EYE_R, (.46, .10, .88), brow=.7, open_=(.38, .42), tilt=16)
        S.line('tear', [(.118, .055, .60), (.104, .015, .655), (.098, -.02, .70)], -.006, .014)
        # broad nose leather, comma nostrils, groove of the lip
        S.blob('nose', (0, .006, .882), (.086, .044, .036), 'head', .018, pitch=-24); S.blob('nose_wing', (.058, -.006, .872), (.032, .034, .036), 'head', .016)
        S.blob('nostril', (.036, -.016, .922), (.018, .013, .030), None, .008, 'sub', yaw=18); S.blob('nostril', (.062, -.022, .900), (.020, .007, .024), None, .006, 'sub', yaw=40, roll=25); S.line('philtrum', [(0, -.045, .915), (0, -.10, .915), (0, -.17, .90)], -.012, .012, False)
        S.line('lip', [(.030, -.215, .885), (.085, -.228, .845), (.138, -.235, .74), (.165, -.232, .60), (.180, -.220, .45), (.190, -.205, .32)], .006, .014, False)
        for k, (x, y, z) in enumerate(WHISK[:6]): o = unit(V3(1, .10 - .13 * (k % 3) - .05 * k, -.38 - .08 * k)); l = .34 + .05 * (k % 3); q = V3(x - .02, y, z); horn(S, [(*q, .0032, .0032), (*(q + o * l * .5 + (0, .012, 0)), .0024, .0024), (*(q + o * l + (0, -.03, 0)), .001, .001)], 7, 'head', 4, 4, up=(0, 1, 0)); S.extra.pop()      # whiskers, near model only
        # ears: short rounded cups, set wide
        with S.at((.235, .205, .05), -10, 34, -34): S.blob('ear', (0, .07, 0), (.112, .126, .048), 'ear', .06); S.blob('cup', (.004, .088, .054), (.080, .092, .056), None, .022, 'sub')
        sab = [(.108, -.10, .735, .030, .062), (.122, -.24, .750, .030, .060), (.128, -.38, .746, .0265, .054), (.126, -.50, .722, .021, .043), (.120, -.60, .684, .013, .026), (.114, -.665, .650, .002, .003)]
        horn(S, sab, TOOTH, 'head', 14, 16, up=UP, boost=2.); S.extra[-1]['keep'] = True
        T = lambda x, y, z, l, r, b, bk=.0, f=1.5: S.horn([(x, y, z, r, r * f), (x, y - l * .5, z - bk * .4, r * .75, r * f * .75), (x, y - l, z - bk, .002, .002)], TOOTH, b, up=(0, 0, 1), seg=6, rings=4)
        for x, z, l in ((.018, .845, .062), (.050, .836, .070), (.080, .812, .080)): T(x, -.200, z, l, .015, 'head', .012, 1.1)
        for z, l in ((.56, .045), (.47, .060), (.38, .055)): T(.110, -.205, z, l, .014, 'head', .0, 2.6)
        with S.at(JAW, OPEN):
            for x, z, l in ((.016, .690, .050), (.040, .680, .055), (.066, .655, .090)): T(x, -.005, z, -l, .013, 'jaw', .010, 1.1)
            for z, l in ((.46, .045), (.37, .058), (.28, .058)): T(.082, -.012, z, -l, .013, 'jaw', .0, 2.8)

def paw(S, n, c, d, w, tip, dew=0):
    """Cat paw: short pastern, four rounded toes with raised knuckles, claws drawn in."""
    c, d, tip = map(np.array, (c, d, tip)); l = tip[2] - d[2]
    S.tube(n + '_pad', [(*(c + (0, .06, -.01)), w * .52, w * .56), (*mix(c, d, .55), w * .74, w * .66), (d[0], d[1] * 1.05, d[2] + .02, w * .96, w * .70, w * .74), (d[0], d[1] * .85, d[2] + l * .30, w * .95, w * .5)], n, w * .5, up=UP, cap=(.04, .05)); S.blob('heel', (d[0], d[1] * .55, d[2] - w * .25), (w * .74, d[1] * .55, w * .52), n, w * .35)
    for i, (x, f, s) in enumerate(((-.66, .70, .94), (-.23, .95, 1.), (.23, .93, 1.), (.66, .64, .94))):
        r = w * .40 * s; p = V3(d[0] + x * w, 0, d[2]); q = p + V3(x * w * .12, 0, l * f); S.tube('toe', [(*(p + (0, d[1] * .95, l * .05)), r * .9, r * .9), (*(mix(p, q, .50) + (0, d[1] * 1.0, 0)), r, r * 1.02), (*(mix(p, q, .84) + (0, d[1] * .66, 0)), r * 1.0, r * 1.0), (*(q + (0, d[1] * .50, 0)), r * .80, r * .76)], n, r * .30, up=(0, 1, 0)); S.blob('toepad', mix(p, q, .80) + (0, r * .30, 0), (r * .8, r * .36, r * .95), n, r * .3)
    if dew: S.blob('dew', (c[0] - w * .52, c[1] - .13, c[2] + .06), (.045, .085, .060), n, .05, pitch=-20)

def limbs(S):
    a, b, c, d = F0
    with S.at((.055, 0, 0)):
        S.tube('uparm', [(.36, 2.10, 1.26, .21, .26, .30), (.43, 1.78, 1.14, .235, .265, .30), (*b, .190, .200, .220), (.475, 1.12, .88, .186, .206, .190), (.46, .78, .94, .148, .156, .150), (*c, .126, .130, .134)], 'arm', .14, up=UP, cap=(.15, .08))
        S.muscle('deltoid', [(.43, 2.22, 1.22), (.55, 1.86, 1.22), (.51, 1.46, 1.02)], .18, 'arm', .09, flat=.62, tendon=.4); S.muscle('triceps', [(.40, 2.10, .72), (.52, 1.74, .60), (.49, 1.42, .68)], .18, 'arm', .17, flat=.62, tendon=.5, belly=.5); S.blob('olecranon', (.475, 1.42, .66), (.07, .09, .07), 'arm', .07)
        S.muscle('extensor', [(.54, 1.42, .92), (.54, 1.10, 1.00), (.47, .62, 1.05)], .12, 'arm', .06, flat=.8, tendon=.35, belly=.35); S.muscle('flexor', [(.43, 1.32, .76), (.44, 1.02, .78), (.43, .58, .90)], .095, 'arm', .06, flat=.85, tendon=.35, belly=.35); S.blob('wrist', (.44, .50, .90), (.055, .055, .045), 'arm', .05)
        paw(S, 'arm', c, d, .222, TIPS[0], 1)
    a, b, c, d = H
    S.tube('thigh', [(.23, 2.16, -1.46, .22, .34, .34), (.33, 1.82, -1.24, .24, .36, .36), (*b, .175, .195, .22)], 'leg', .13, up=UP, cap=(.15, .12)); S.tube('shin', [(*b, .165, .180, .20), (.40, 1.14, -1.16, .145, .150, .190), (.37, .84, -1.47, .108, .105, .125), (*c, .098, .105, .115)], 'leg', .16, up=UP, cap=(.1, .08))
    S.muscle('quad', [(.30, 2.18, -1.10), (.43, 1.78, -.92), (.42, 1.42, -.78)], .17, 'leg', .10, flat=.65, tendon=.4); S.muscle('hamstring', [(.24, 2.12, -1.78), (.36, 1.68, -1.52), (.39, 1.18, -1.22)], .21, 'leg', .16, flat=.70, tendon=.42); S.blob('patella', (.425, 1.45, -.76), (.07, .08, .05), 'leg', .06)
    S.muscle('gastroc', [(.41, 1.38, -1.08), (.40, 1.14, -1.32), (.365, .82, -1.60)], .125, 'leg', .10, flat=.8, tendon=.25, belly=.35); S.tube('achilles', [(.375, .98, -1.52, .045), (.36, .70, -1.71, .050)], 'leg', .08); S.blob('hock', (.36, .68, -1.72), (.055, .075, .06), 'leg', .05)
    S.tube('metatarsus', [(*c, .096, .102, .110), (.365, .42, -1.53, .102, .092, .098), (.37, .24, -1.46, .115, .095, .10)], 'leg', .06, up=UP); paw(S, 'leg', (.37, .26, -1.46), d, .172, TIPS[1])

def rig(K):
    R = rot(PITCH); J = V3(*HEAD) + R @ V3(*JAW) * HS
    rig_quad(K, (2.18, -1.38), [(2.28, -.80), (2.32, -.15), (2.30, .50)], [(2.36, 1.12), (2.55, 1.62)], HEAD, (J, J + rot(PITCH + OPEN) @ V3(0, 0, 1)), [(2.22, -1.88), (2.00, -2.20)], TAIL[-1][:3], F, H, TIPS, ((.30, 1.95, .1), (.50, .62, .85)), throat=('neck1', (0, 2.05, 1.70), (.40, .40, .42)), soft=.07)
    body = K.chains['body'][0]; K.chain('body', body[2:], (0, 2.1, -1.96), HEAD, .07, .5); K.chain('tail', body[1::-1], (0, 2.27, -1.80), TAIL[-1][:3], .05, .5)
    e = V3(*HEAD) + R @ V3(.235, .205, .05) * HS; K.bone('ear_l', 'head', e); K.chain('ear', ['ear_l'], e, e + (.08, .25, 0), .035)
TRIS, BODY_MIN = (29500, 6400), .46
KEEP_DENSE, DENSE_BASE = True, .16
DENSE = [((0, 2.60, 2.68), (.40, .46, .68), .85), ((.185, 2.72, 2.62), (.13, .13, .13), 1), ((0, 2.50, 2.95), (.18, .2, .18), 1), ((.27, 2.98, 2.15), (.2, .22, .17), .7), ((.49, .16, 1.24), (.28, .24, .34), .75), ((.37, .16, -1.26), (.24, .24, .34), .75)]
UV = [(*r[:3], 2.3 if r[0] == 'head' else 1.6) if r[0] in ('head', 'jaw') else r for r in quad_uv(2, 3, 2, F, H, throat=True)] + [('ear', ['ear_l'], None, 1.6)]
AY = lambda z: np.interp(z, [-2, -1.3, -.2, .9, 1.4, 1.8, 2.2], [2.12, 2.08, 2.10, 2.12, 2.26, 2.55, 2.66]); AR = lambda z: np.interp(z, [-2, -1.3, -.2, .9, 1.8, 2.2], [.3, .48, .55, .72, .42, .36])
R0 = rot(PITCH); local_ = lambda P: (np.asarray(P) - np.array(HEAD)) @ R0 / HS

# ---------------------------------------------------------------- coat
def coat(P, N):
    """Sandy ochre, soft broken rosettes that turn into bars on the legs; pale belly, throat and muzzle; dark ear backs and tail tip."""
    P, N = F32(P), F32(N); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; C = lambda h: np.tile(rgb(h), (len(P), 1)); n = fbm(P * 1.3, 3); n2 = fbm(P * 5 + 9, 3); q = local_(np.c_[x, y, z]); hd = step(-.10, .12, q[:, 2]) * step(2.1, 2.3, y)
    v = np.clip(mix((y - AY(z)) / AR(z), N[:, 1], .45) - .45 * step(1.2, 1.9, z) * np.clip(N[:, 2], 0, 1) + .25 * n, -1.2, 1.2); leg = step(1.75, 1.35, y)                                                                                     # 1 back .. -1 belly
    c = mix(mix(C('#bba079'), C('#a07c4f'), step(-.75, -.20, v)), C('#7b5936'), step(.05, .95, v)); lg = mix(C('#997548'), C('#a88f6a'), np.clip(step(.7, .2, y) * .8 + step(.0, -.7, N[:, 0]) * .7, 0, 1)); c = mix(c, lg, leg)
    w = P + F32(np.stack([n, n2, n], 1)) * .10; f, e, i = voronoi(w * F32([3.9, 3.9, 2.9]), .8); g = fbm(P * 4.2 + 3, 2); ring = step(.20, .32, f) * step(.52, .40, f) * step(-.22, .10, g) + .55 * step(.24, .10, f); ros = np.clip(ring, 0, 1) * step(-.55, -.05, v) * (1 - leg) * step(1.9, 1.3, z)
    bar = step(.25, .85, np.sin(2 * math.pi * (y * 2.6 + .5 * n + .25 * z)) + .5 * n2) * step(.45, .8, y) * step(1.85, 1.5, y) * step(-.5, .2, N[:, 0]) * np.clip(step(.55, .85, z) + step(-.75, -1.05, z), 0, 1); c = mix(c, C('#5d4128'), np.clip(ros * .52 + bar * .46 * (y < 1.9), 0, 1)); c = mix(c, C('#4a3524'), step(1.95, 1.75, y) * (z < -2.12) * .9)
    # head: brown brow and bridge, pale cheeks, lips, chin and spots over the eyes
    h = mix(C('#a8855a'), C('#80603b'), step(-.02, .16, q[:, 1] + .03 * n2)); h = mix(h, C('#bfab8a'), step(-.09, -.17, q[:, 1] + .03 * n2 + .10 * step(.62, .85, q[:, 2]) * -1)); h = mix(h, C('#6d4d2e'), step(.12, .30, q[:, 1]) * step(.18, .04, x) * step(.62, .40, q[:, 2]) * step(.1, .5, np.sin(q[:, 2] * 46 + 4 * n2)) * .45)
    st = np.abs(q[:, 1] + .02 + .32 * (q[:, 2] - .42) + .05 * n); h = mix(h, C('#5d4128'), step(.030, .008, st) * step(.50, .42, q[:, 2]) * step(.10, .20, q[:, 2]) * .55); e = np.linalg.norm(q - (EYE_AT[0], EYE_AT[1] + .085, EYE_AT[2]), axis=1); h = mix(h, C('#c0a57c'), step(.080, .02, e) * .5)
    return np.clip(mix(c, h, hd) * (1 + .12 * n + .14 * n2)[:, None], 0, 1)

def fur(S):
    J = Sculpt(); J.__dict__.update({**S.__dict__}); J.done(); E = V3(*HEAD) + R0 @ V3(*EYE_AT) * HS
    def flow(p):
        x, y, z = p; q = local_(p)
        if q[2] > -.05 and y > 2.2: return V3(.25, -.55, -1) if q[1] < .12 else V3(.1, .2, -1)
        if y < 1.75 and x > .15: return V3(0, -1, -.35)
        return V3(0, -.25 - .75 * float(step(1.0, 1.7, z)) * float(step(2.9, 2.3, y)), -1 + .55 * float(step(1.3, 1.9, z)) * float(step(2.7, 2.2, y)))
    def long(P):
        """Length of the hair: ruff, cheeks, chest, belly line, elbows, tail; short elsewhere."""
        P = np.atleast_2d(P); x, y, z = P[:, 0], P[:, 1], P[:, 2]; q = local_(P); g = lambda c, r: step(1.1, .45, np.linalg.norm((P - c) / r, axis=1)); l = np.full(len(P), .08); m = np.maximum
        l = m(l, .32 * g((.30, 2.45, 1.75), (.40, .62, .42))); l = m(l, .28 * g((.05, 1.78, 1.52), (.42, .44, .36))); l = m(l, .16 * step(-.50, -.80, (y - AY(z)) / AR(z)) * step(1.25, 1.42, y) * step(1.0, .6, z) * step(-.78, -.48, z)); l = m(l, .17 * g((.54, 1.34, .60), (.16, .26, .13))); l = np.where(z < -2.0, .20, l)
        hd = step(-.05, .1, q[:, 2]) * step(2.1, 2.3, y); return mix(l, .27 * step(.34, .10, q[:, 2]) * step(.14, -.04, q[:, 1]), hd)
    size = lambda P: np.interp(long(P), [.12, .18, .30], [.044, .048, .052])
    def keep(P, N):
        q = local_(P); y = P[:, 1]; hd = (q[:, 2] > -.02) & (y > 2.2); ok = (long(P) > .125 + .03 * np.sin(P[:, 0] * 37 + P[:, 1] * 41 + P[:, 2] * 29)) & np.where(hd, (q[:, 2] < .36) & (np.linalg.norm(P - E, axis=1) > .17), y > .62 + .06 * np.sin(P[:, 0] * 31 + P[:, 2] * 23)); return ok & (J.eval(P, 'ear') > .015) & (np.abs(J.part('mouth', P)[0]) > .035) & ((J.eval(P, 'jaw') > .02) | (q[:, 2] < .34)) & ~((N[:, 1] < -.9) & (y > 1.2) & (y < 1.7))
    def card(p, n, r):
        l = float(long(p)[0]) * r.uniform(.85, 1.15); t = flow(p) + r.normal(0, .07, 3); d = unit(t - n * (t @ n)); lift = r.uniform(.02, .06) + .20 * (l - .11)
        nn = unit(n - d * (n @ d))
        while lift < .8 and J.eval(np.array([p + unit(d + nn * lift) * l * q for q in (.4, .7, 1.)])).min() < .006: lift += .06
        d = unit(d + nn * lift); c = lin(coat(p[None], n[None])[0]) * r.uniform(.94, 1.06); return dict(p=p - n * .006, d=d, n=unit(n - d * (n @ d)), l=l, w=(.030 + .20 * l) * r.uniform(.85, 1.15), var=7, c=c * 1.12, c2=c * r.uniform(1.22, 1.36), curve=-.08, N=n)
    feathers(S, tufts(S, size, card, keep, h=.045, tries=7), lod=0, segs=1, sides=1)
    feathers(S, [dict(c, w=c['w'] * 1.9, l=c['l'] * 1.15) for c in tufts(S, lambda P: size(P) * 2.3, card, lambda P, N: keep(P, N) & (long(P) > .15), h=.05, tries=9)], lod=1, segs=1, sides=1)

def paint(T):
    P = T.P; q = F32(local_(P)); q[:, 0] = np.abs(q[:, 0]); y = P[:, 1]; d = skin(T, '#5a4636', '#7a624b', '#a58d72', scale=.020, amp=.25, wrinkle=.35, feature=0, crack=0, grain=.12, form=.22, mud='#7d6a52', mud_height=.16, iris=('#d8a23c', '#8a5714'), pupil=.17, rough=.7, mouth_color='#a95f5b', tooth=('#cfc09c', '#8f6f42'), mouth_edge=.010); c = d['color']; w = T.skin * (1 - T.mouth); head = T.region('head', 'jaw', 'ear')
    # short fur: fine streaks along the lie of the hair (back over the body, down the legs, chest and forehead)
    leg = np.clip(T.region('arm*', 'leg*') * step(2.1, 1.6, y) + step(.55, .8, np.abs(T.N[:, 2])), 0, 1); s = lambda f, o, sd: mix(T.noise(f, o, stretch=(1.3, 1.3, .13), seed=sd), T.noise(f, o, stretch=(1.3, .13, 1.3), seed=sd), leg); k = .55 * s(16, 3, 3) + .75 * s(46, 3, 5)
    no = np.minimum(T.dist('nose', False), T.dist('nose_wing', False)); leather = step(.010, -.004, no + .003 * T.noise(30, 2)) * step(.845, .872, q[:, 2]) * step(.075, .045, q[:, 1] + .02) * w; pads = step(.055, .02, y) * step(-.2, -.7, T.N[:, 1]); f = np.clip(1 - leather - pads, 0, 1) * w
    c[:] = mix(c, coat(P, T.N) * (.90 + .26 * k)[:, None], f); d['height'] = mix(d['height'], .0065 * k, f); d['rough'] = mix(d['rough'], .84, f)
    ear = T.region('ear') * w; cup = step(.012, -.004, T.dist('cup', False)); c[:] = mix(c, rgb('#3d2d20') * (1 + .35 * k)[:, None], ear * (1 - cup) * .85); c[:] = mix(c, mix(rgb('#7a5a48')[None], rgb('#d9c7a6')[None], step(-.2, .5, k)[:, None]), ear * cup * .8)
    c[:] = mix(c, rgb('#6a4038') * (1 + .5 * T.noise(24, 3))[:, None], leather); d['rough'] = mix(d['rough'], .38, leather); d['height'] = mix(d['height'], .003 * T.noise(60, 3), leather); c[:] = mix(c, rgb('#4a3a32'), pads * w * .9); c[:] = mix(c, c * .10, step(.004, -.004, T.dist('nostril', False)) * T.skin)
    er = np.linalg.norm((q - F32(EYE_AT)) * F32([1, 1.15, 1]), axis=1) + .008 * k; c[:] = mix(c, rgb('#2a1d15'), step(.086, .062, er) * w * .92); c[:] = mix(c, rgb('#33241a'), step(.022, .004, T.dist('tear')) * w * .55); c[:] = mix(c, rgb('#3a2a1e'), step(.015, .006, np.min([np.linalg.norm(q - F32(a), axis=1) for a in WHISK], 0)) * w * .75); c[:] = mix(c, rgb('#5a3b30'), step(.012, .002, T.dist('philtrum')) * w * .7)
    d['height'] *= step(-.006, .016, T.dist('almond', False)); lipline(T, d, .022, .85); lids(T, d, EYE_R * HS, .30); m = T.mat == 7; c[m] = rgb('#cdc3b0'); d['rough'][m] = .5; d['height'][m] = 0
    return hair_paint(T, d, 6.5, .5)

# ---------------------------------------------------------------- clips
now = [0, '']                                           # base() runs first in every clip: the gallop bends the spine there, before the feet are planted
def base(p):
    p.rot('jaw', -OPEN + .3)
    if now[1] == 'run': b = math.cos(2 * math.pi * (now[0] - .90)); p.rot('hips', -15 * b + 2); p.spread(['spine1', 'spine2', 'spine3'], 27 * b - 2); p.move('hips', 0, .02 * b, 0)      # b = 1: gathered, hind feet reach past the forefeet; -1: stretched
def clips(A):
    def call(p, t, spine, neck, tail):
        base(p); up = pulse(t, .02, .16, .24, .36); out = pulse(t, .20, .36, .72, .96); sh = math.sin(2 * math.pi * 9 * t) * pulse(t, .34, .42, .62, .76)
        p.move('hips', 0, -.05 * out, -.06 * up + .10 * out); p.rot('hips', 1.5 * out); p.spread(spine, -2 * up + 4 * out); p.spread(neck, -8 * up + 11 * out, 0, 1.2 * sh); p.rot('head', 6 * up - 25 * out, 1.2 * sh, 1.5 * sh + 3 * out); p.rot('jaw', 6 * up + 68 * out + 1.5 * sh); p.scale('ribs', 1 + .05 * up - .02 * out, 1 + .04 * up, 1)
        for i, b in enumerate(tail): p.rot(b, 14 * out, 6 * math.sin(2 * math.pi * 3 * t - i) * out)
        A.stand(p)
    o = quad_clips(A, F, H, TIPS, 3, 2, 2, base,
        walk=dict(T=1.05, duty=.64, L=2.18, lift=.22, phases=dict(leg_l=0, arm_l=.23, leg_r=.5, arm_r=.73), bob=.030, sway=.06, roll=3.0, yaw=4.5, nod=2.0, drop=.13, narrow=.20, tail_yaw=16, scap=.085, jaw=.4, low=13, fold=46, heel=(-8, 26)),
        run=dict(T=.44, duty=.22, L=2.24, lift=.42, phases=dict(leg_l=0, leg_r=.09, arm_l=.46, arm_r=.54), bob=0, sway=.02, roll=1.2, yaw=1.0, nod=0, drop=.20, bound=.11, rock=4, rock_at=.60, narrow=.24, tail_yaw=8, tail_up=34, scap=.11, jaw=6, low=6, fold=66, heel=(-10, 36)),
        idle=dict(sway=.045, breath=.022, look=20, graze=0, tail=26), call=call, call_t=2.4)
    def add(n, fn):
        def f(p, t):
            now[:] = t, n; fn(p, t); now[1] = ''; e = dict(idle=14 * max(0, wave(t, .05, 3)) ** 4 - 10 * max(0, wave(t, .45, 4)) ** 6, walk=0, run=-24, call=-46 * pulse(t, .06, .26, .74, .97))[n]; p.both('ear', .5 * e, -e * .5, 0)
        return f
    return {n: (a, b, add(n, f)) for n, (a, b, f) in o.items()}
