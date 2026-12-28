"""Brachiosaurus altithorax (skull after Giraffatitan), adult, 22 m along the spine. Humerus = femur = 2.0 m, shoulders above the hips, head about 13 m up."""
from _quad import *

META = dict(length=22, height=13.2, gait='quad', headSize=1.1)
VOXEL, VOXEL1 = .017, .036
DETAIL = .42; TEXEL_PUSH = .06; AO = (.22, 1.9)
HEAD, PITCH, OPEN, SCALE, JAW = (0, 12.72, 5.35), 20, 15, 1.12, (0, -.15, .05)
FACE = ((0, 12.65, 5.75), .85)
F = [(.98, 4.40, 2.30), (1.04, 2.46, 2.04), (.96, .98, 2.24), (.96, .24, 2.34)]
H = [(.86, 3.98, -2.05), (.98, 2.12, -1.68), (.94, .58, -1.98), (.94, .20, -1.74)]
TIPS = (.96, .06, 2.66), (.94, .07, -1.24)
UPB = (0, .7071, -.7071)                                      # one "up" hint that works for the level trunk and the vertical neck
TRUNK = [(0, 2.60, -9.9, .02, .02, .02), (0, 2.85, -9.0, .075, .08, .085), (0, 3.25, -7.8, .17, .18, .20, 2, .1), (0, 3.72, -6.5, .30, .31, .37, 2, .12), (0, 4.14, -5.2, .47, .47, .60, 2.1, .14), (0, 4.42, -4.1, .68, .63, .86, 2.2, .14), (0, 4.56, -3.0, .90, .78, 1.05, 2.2, .14), (0, 4.60, -2.0, 1.12, .94, 1.25, 2.2, .14),
         (0, 4.64, -.9, 1.32, 1.08, 1.46, 2.2, .12), (0, 4.78, .25, 1.42, 1.18, 1.58, 2.2, .12), (0, 5.00, 1.25, 1.34, 1.20, 1.56, 2.2, .12), (0, 5.34, 2.10, 1.06, 1.08, 1.34, 2.15, .10), (0, 5.88, 2.80, .74, .82, 1.02, 2.1, .06), (0, 6.65, 3.38, .54, .60, .74, 2.1)]
NECK = [(0, 7.75, 3.95, .42, .44, .54), (0, 9.0, 4.42, .345, .35, .42), (0, 10.3, 4.72, .30, .30, .35), (0, 11.4, 4.92, .27, .27, .30), (0, 12.15, 5.06, .24, .25, .26), (0, 12.62, 5.24, .20, .21, .21)]
BODY = TRUNK + NECK

def sculpt(S):
    S.tube('body', BODY, 'body', up=UPB)
    S.blob('ilium', (.52, 5.02, -2.0), (.46, .42, 1.25), 'body', .45, yaw=4); S.tube('epaxial', [(.0, 3.70, -6.6, .02), (.14, 4.46, -5.0, .17), (.26, 5.22, -3.0, .26), (.30, 5.55, -1.0, .29), (.30, 5.88, .8, .29), (.20, 6.34, 2.0, .31), (.0, 6.98, 2.85, .29), (.0, 8.0, 3.62, .22), (.0, 9.6, 4.30, .16), (.0, 11.2, 4.68, .12), (.0, 12.35, 4.98, .09)], 'body', .26, up=UPB)
    S.tube('ridge', [(0, 3.72, -6.5, .03), (0, 4.36, -5.2, .12), (0, 5.24, -3.0, .16), (0, 5.62, -.9, .18), (0, 5.96, .8, .19), (0, 6.42, 2.0, .20), (0, 7.05, 2.85, .18)], 'body', .22, up=UPB)      # closes the furrow over the spines
    S.muscle('scapula', [(1.02, 4.10, 2.62), (1.28, 4.95, 2.10), (1.02, 5.65, 1.05)], .34, 'body', .60, flat=.42, tendon=.35); S.muscle('trapezius', [(.30, 7.1, 3.12), (.56, 6.15, 2.45), (.62, 5.75, 1.3)], .34, 'body', .55, flat=.7, tendon=.35, up=UPB)
    S.blob('pectoral', (0, 4.02, 2.30), (1.02, .56, .62), 'body', .6, pitch=24); S.blob('gut', (0, 3.62, .0), (1.10, .62, 1.75), 'body', .5)
    S.muscle('neck_side', [(.66, 4.95, 2.45), (.56, 6.55, 3.45), (.36, 8.2, 4.18), (.20, 9.9, 4.66), (.10, 12.2, 5.08)], .27, 'body', .30, flat=.65, tendon=.35, belly=.35, up=UPB); S.muscle('throat', [(.0, 5.2, 3.25), (.0, 6.7, 4.05), (.0, 8.4, 4.62), (.0, 10.2, 4.94), (.0, 12.2, 5.16)], .20, 'body', .26, tendon=.5, up=UPB)
    S.muscle('cfl', [(.0, 3.88, -6.0), (.26, 3.98, -4.6), (.62, 3.95, -3.0), (.84, 3.65, -2.2)], .54, 'body', .34, flat=.70, belly=.74, tendon=.03)
    head(S); limbs(S); r = np.random.default_rng(5)
    for i, z in enumerate(np.arange(-1.15, 1.45, .32)): S.line('rib', [(.85, 5.55 + .10 * i, z - .12), (1.34, 4.95, z), (1.38, 4.20, z + .10), (.98, 3.40, z + .26)], .011 * r.uniform(.7, 1.3), r.uniform(.12, .16))
    T = np.array([[b[1], b[2], b[3], b[5]] for b in BODY]); seg = np.r_[0, np.cumsum(np.hypot(*np.diff(T[:, :2], axis=0).T))]
    def ring(s, a0, a1, amp, w):                                                        # crease around the neck / chest at arc length s
        y, z, rw, rd = [np.interp(s, seg, T[:, j]) for j in range(4)]; y2, z2 = [np.interp(s + .1, seg, T[:, j]) for j in range(2)]; t = unit(V3(0, y2 - y, z2 - z)); d = V3(0, -t[2], t[1]); S.line('fold', [V3(0, y, z) + d * rd * 1.05 * math.cos(a) + V3(rw * 1.1 * math.sin(a), 0, 0) + t * .10 * math.sin(3 * a + s * 5) * rw for a in np.linspace(a0, a1, 7)], amp, w)
    for s in np.arange(seg[12] + .3, seg[-1] - .3, .30): ring(s + r.uniform(-.09, .09), r.uniform(-.2, .3), r.uniform(1.0, 2.2), -.006 * r.uniform(.5, 1.5), .055)
    for s in np.arange(seg[1], seg[6], .55): ring(s + r.uniform(-.12, .12), .5, 2.4, -.007 * r.uniform(.5, 1.4), .06)
    for i in range(4): z = -1.10 + .20 * i; S.line('fold', [(1.02, 4.4 - .16 * i, z + .3), (1.32, 3.9 - .08 * i, z + .05), (1.12, 3.35, z - .05)], -.012 * r.uniform(.6, 1.4), .075)
    for i in range(2): z = 1.42 - .26 * i; S.line('fold', [(1.25, 4.7 - .2 * i, z + .05), (1.36, 4.1, z), (1.05, 3.45, z + .12)], -.012 * r.uniform(.6, 1.4), .075)
    for z in np.arange(-6.6, 2.4, .36): y = np.interp(z, T[:12, 1], T[:12, 0]) + np.interp(z, T[:12, 1], [b[4] for b in BODY[:12]]); S.blob('spine', (0, y - .015 + r.uniform(-.02, .02), z), V3(.08, .05, .15) * np.interp(z, [-6.6, -4], [.3, 1]), 'body', .2)

def head(S):
    with S.at(HEAD, PITCH, scale=SCALE):
        S.tube('skull', [(0, .0, -.14, .14, .15, .17, 2.1), (0, .01, .04, .195, .175, .215, 2.2, .05), (0, .02, .20, .205, .185, .235, 2.3, .10), (0, .0, .36, .175, .165, .215, 2.4, .14), (0, -.045, .52, .168, .130, .180, 2.6, .10), (0, -.075, .68, .172, .110, .160, 2.8, .05), (0, -.092, .78, .160, .092, .140, 2.6), (0, -.098, .845, .156, .088, .135, 2.4)], 'head', .12, cap=(.08, .115))
        S.blob('arch', (0, .175, .29), (.072, .150, .185), 'head', .11, pitch=18); S.muscle('arch_side', [(.10, .10, .12), (.085, .19, .30), (.07, .02, .52)], .045, 'head', .07, tendon=.6)
        S.muscle('temporal', [(.12, .12, -.08), (.17, .05, .04), (.185, -.10, .12)], .075, 'head', .07, flat=.8); S.blob('fossa', (.20, .02, .37), (.05, .06, .08), None, .06, 'sub', yaw=-10); S.blob('fossa2', (.245, -.02, .06), (.04, .07, .05), None, .06, 'sub')
        with S.at(JAW, OPEN): S.tube('jaw', [(0, -.05, -.06, .135, .07, .085, 2.2), (0, -.065, .10, .165, .07, .10, 2.4), (0, -.065, .32, .145, .062, .095, 2.5), (0, -.055, .50, .150, .062, .092, 2.6), (0, -.045, .68, .148, .056, .088, 2.5), (0, -.042, .79, .142, .052, .080, 2.3)], 'jaw', .02, cap=(.04, .105))
        S.muscle('adductor', [(.17, -.02, .06), (.18, -.16, .10), (.14, -.31, .10)], .085, 'head', .06, flat=.7, tendon=.6)
        S.muscle('cheek2', [(.165, -.06, .20), (.168, -.20, .205), (.130, -.31, .19)], .060, 'head', .05, flat=.7, tendon=.7)
        S.muscle('lipflap', [(.160, -.15, .20), (.158, -.185, .36), (.148, -.200, .54)], .036, 'head', .03, tendon=.7)
        S.tube('mouth', [(0, -.235, .18, .12, .04, .06, 2.4), (0, -.24, .34, .128, .075, .07, 2.8), (0, -.245, .52, .118, .075, .07, 2.8), (0, -.25, .68, .110, .068, .07, 2.8), (0, -.255, .80, .090, .058, .07, 2.6), (0, -.258, .87, .062, .045, .06, 2.4)], None, .010, 'sub', cap=(.05, .05))
        with S.at(JAW, OPEN): S.tube('mouth', [(0, .015, .14, .115, .05, .05, 2.4), (0, .015, .32, .112, .05, .055, 2.8), (0, .015, .50, .104, .05, .055, 2.8), (0, .015, .66, .100, .05, .05, 2.8), (0, .02, .78, .072, .045, .045, 2.4)], None, .010, 'sub', cap=(.04, .06)); S.tube('tongue', [(0, -.035, .14, .07, .03, .03), (0, -.030, .36, .072, .028, .03), (0, -.028, .56, .055, .022, .03), (0, -.025, .66, .03, .015, .02)], 'jaw', .015)
        S.line('lip', [(.18, -.225, .24), (.165, -.225, .44), (.155, -.225, .62), (.138, -.225, .78), (.095, -.22, .90), (.03, -.215, .955), (0, -.215, .96)], .010, .020, False)
        for a in np.linspace(.0, 1.0, 11):                                              # chisel teeth around the front of the jaws, half hidden by the lips
            q = np.interp(a, [0, .3, 1], [.035, .105, .125]); z = np.interp(a, [0, .3, .5, 1], [.905, .84, .74, .46]); y = -.207; h = .024 - .006 * a; q *= .93; z *= .965; S.horn([(q, y + .012, z, .017, .013), (q * .99, y - h * .5, z, .019, .012), (q * .97, y - h, z - .005, .015, .004), (q * .97, y - h - .003, z - .005, .001, .001)], TOOTH, 'head', up=(1, 0, 0) if a > .3 else UP, seg=6, rings=3)
            with S.at(JAW, OPEN): z2 = z - .085; S.horn([(q * .93, -.045, z2, .015, .012), (q * .92, -.004, z2, .016, .010), (q * .90, .016 - .008 * a, z2, .012, .004), (q * .90, .018 - .008 * a, z2, .001, .001)], TOOTH, 'jaw', up=(1, 0, 0) if a > .3 else UP, seg=6, rings=3)
        eye(S, (.162, .058, .215), .046, (.94, .08, .30), brow=0, open_=(.44, .36)); S.blob('brow', (.128, .150, .205), (.040, .020, .095), 'head', .05, yaw=-6)
        S.blob('nostril', (.106, .050, .525), (.018, .026, .040), None, .028, 'sub', pitch=35, yaw=-20); S.line('nostril_rim', [(.12, .00, .47), (.115, .08, .47), (.10, .09, .53), (.09, .05, .59)], .008, .016)

def limbs(S):
    a, b, c, d = F
    S.tube('uparm', [(.92, 4.85, 2.30, .34, .46, .52), (*a, .37, .47, .50), (1.03, 3.40, 2.17, .35, .40, .42), (*b, .315, .33, .355)], 'arm', .32, up=UP, cap=(.4, .2)); S.muscle('deltoid', [(1.12, 5.0, 2.52), (1.24, 3.95, 2.42), (1.14, 2.9, 2.24)], .25, 'arm', .3, flat=.62, tendon=.4); S.muscle('triceps', [(1.08, 4.75, 1.62), (1.18, 3.65, 1.62), (1.08, 2.45, 1.78)], .28, 'arm', .2, flat=.62, tendon=.4)
    S.blob('olecranon', (1.04, 2.48, 1.79), (.15, .24, .12), 'arm', .15); S.tube('forearm', [(*b, .31, .32, .335), (1.0, 1.70, 2.14, .285, .295, .305), (*c, .245, .245, .25), (.96, .50, 2.31, .27, .27, .27)], 'arm', .15, up=UP); S.muscle('extensor', [(1.10, 2.42, 2.20), (1.05, 1.80, 2.32), (.98, 1.12, 2.42)], .155, 'arm', .12, flat=.8, tendon=.4)
    foot(S, 'arm', c, d, .345, .355, .32, [(-62, 1.25)], .14, claw=.8)
    for t in (-38, -14, 12, 38, 64): q = math.radians(t); S.tube('digit', [(.96 + .20 * math.sin(q), .78, 2.26 + .18 * math.cos(q), .06), (.96 + .28 * math.sin(q), .42, 2.32 + .28 * math.cos(q), .065), (.96 + .31 * math.sin(q), .09, 2.34 + .32 * math.cos(q), .08)], 'arm', .12)
    a, b, c, d = H
    S.tube('thigh', [(.82, 4.25, -2.05, .42, .74, .78, 2.1), (.92, 3.55, -1.90, .47, .72, .76, 2.1), (.97, 2.75, -1.76, .38, .48, .54, 2.1), (*b, .31, .33, .38)], 'leg', .35, up=UP, cap=(.4, .2)); S.muscle('quad', [(.92, 4.2, -1.30), (1.10, 3.2, -1.20), (1.04, 2.15, -1.38)], .34, 'leg', .2, flat=.7, tendon=.45); S.muscle('hamstring', [(.88, 4.0, -2.85), (1.04, 3.05, -2.40), (.99, 2.0, -2.0)], .35, 'leg', .22, flat=.68, tendon=.4)
    S.blob('patella', (1.0, 2.18, -1.38), (.17, .21, .11), 'leg', .16); S.tube('shin', [(*b, .35, .355, .41), (.96, 1.40, -1.83, .335, .335, .38), (*c, .305, .30, .285), (.94, .34, -1.84, .33, .33, .38)], 'leg', .15, up=UP); S.muscle('gastroc', [(.98, 2.05, -1.95), (.96, 1.45, -2.12), (.94, .66, -2.02)], .25, 'leg', .20, flat=.85, tendon=.2, belly=.35)
    foot(S, 'leg', c, d, .405, .53, .55, [(-34, 1.15), (-6, 1.1), (20, .95), (46, .6)], .125, claw=.5)
    S.blob('wrist', (.96, .93, 2.24), (.305, .26, .325), 'arm', .06); S.blob('ankle', (.94, .74, -1.93), (.365, .36, .37), 'leg', .08); S.blob('heel', (.94, .24, -1.98), (.36, .30, .345), 'leg', .08)      # level the step where the foot pad starts
    r = np.random.default_rng(8)
    for (x, y, z), w, n, J in ((F[1], .31, 4, F), (H[1], .37, 4, H)):
        for i in range(n): yy = y + (i - n / 2) * .16; zz = np.interp(yy, [J[2][1], J[1][1], J[0][1]], [J[2][2], J[1][2], J[0][2]]); S.line('fold', [(x + w * 1.05 * math.sin(q), yy + .05 * math.cos(q * 2 + i), zz + w * 1.05 * math.cos(q)) for q in np.linspace(-.2, 2.8, 7)], -.010 * r.uniform(.5, 1.5), .050)

def rig(K):
    J = V3(*HEAD) + rot(PITCH) @ V3(*JAW) * SCALE
    rig_quad(K, (4.62, -2.05), [(4.65, -1.0), (4.78, .3), (5.02, 1.4)], [(5.45, 2.25), (6.10, 2.98), (7.05, 3.58), (8.15, 4.12), (9.35, 4.50), (10.5, 4.76), (11.5, 4.94)], HEAD, (J, J + rot(PITCH + OPEN) @ V3(0, 0, 1)), [(4.52, -3.2), (4.28, -4.6), (3.90, -5.95), (3.46, -7.2), (3.02, -8.5)], BODY[0][:3], F, H, TIPS, ((.7, 4.3, .2), (1.15, 1.6, 1.9)), soft=.20, head_soft=.035)
TRIS = (30000, 5600); KEEP_DENSE, DENSE_BASE = True, .10
DENSE = [((0, 12.5, 5.9), (.45, .85, 1.0), .96), ((.08, 12.25, 6.25), (.28, .30, .30), 1), ((.11, 12.57, 5.92), (.09, .09, .09), 1), ((.2, 12.7, 5.6), (.14, .14, .14), 1), ((0, 10.3, 4.7), (.6, 2.2, .7), .30), ((.96, .2, 2.4), (.5, .5, .55), .35), ((.94, .2, -1.6), (.5, .5, .65), .35)]
UV = quad_uv(5, 3, 7, F, H, head=1.7)

def paint(T):
    z, y = T.P[:, 2], T.P[:, 1]; up = T.up; body = 1 - T.region('head', 'jaw'); s = mix(z, y * 1.05 - 3.2, step(4.6, 7.4, y - .35 * (z - 2.2))); n = T.noise(.45, 4)
    # warm taupe back with a hint of paler bars, dusty cream throat and belly
    bar = np.sin(2 * math.pi * (s * .62 + .9 * T.noise(.35, 3, seed=1))); pat = step(-.3, 1.2, bar + 1.7 * T.noise(.9, 5, gain=.6, seed=2)) * step(-.55, .1, up + .25 * n + .5 * step(6.4, 7.5, y)) * step(2.2, 3.6, y)
    W = T.wrinkles; T.wrinkles = lambda *a, **k: .55 * W(*a, **k)                      # fine elephant creases: relief only, no dark rings
    d = skin(T, '#534b41', '#7e7366', '#b5a793', pat * .24, '#948471', scale=.034, wrinkle=1.6, form=.22, feature=.10, mud='#7a6850', mud_height=.70, crack=.30, grain=.20, claw=('#28231e', '#6e6251'), iris=('#94642e', '#2c170a'), pupil=.34, rough=.70); c = d['color']
    dap = step(.22, .42, T.noise(2.3, 4, seed=6)) * body; c[:] = mix(c, c * F32([1.30, 1.27, 1.22]), dap * .55) 
    L = local(T, HEAD, PITCH, SCALE); h = T.region('head') * T.skin; arch = step(.05, -.02, T.dist('arch', False) + .04 * T.noise(9, 3)) * h; c[:] = mix(c, rgb('#a06a4a') * (1 + .4 * T.noise(10, 4))[:, None], arch * .45)
    c[:] = mix(c, rgb('#6b6256') * (1 + .3 * T.noise(9, 3))[:, None], h * step(-.5, .5, up) * .55); muzzle = step(.50, .72, L[:, 2] + .06 * T.noise(8, 3)) * np.clip(h + T.region('jaw') * T.skin, 0, 1) * (1 - T.mouth); c[:] = mix(c, rgb('#5b5147') * (1 + .5 * T.noise(16, 3))[:, None], muzzle * .55); d['height'] *= 1 - .62 * np.clip(h + T.region('jaw'), 0, 1)
    c[:] = mix(c, c * .10, step(.012, -.010, T.dist('nostril', False)) * T.skin); r = np.linalg.norm((L - F32([.165, .058, .215])) / F32([.10, .07, .13]), axis=1) + .4 * T.noise(10, 3); c[:] = mix(c, c * .55, step(1.25, .5, r) * h * .6); d['height'] *= step(-.01, .03, T.dist('almond', False)) * .999 + .001
    lipline(T, d, .020); lids(T, d, .051); return d
def DETAIL_AT(V): return 1 - .35 * step(5.45, 6.1, V[:, 2])

def base(p): p.rot('jaw', -OPEN - .5)
def clips(A):
    def call(p, t, spine, neck, tail):
        base(p); up = pulse(t, .02, .20, .26, .42); out = pulse(t, .24, .42, .74, .97); sh = math.sin(2 * math.pi * 7 * t) * pulse(t, .34, .44, .64, .78)
        p.move('hips', 0, -.05 - .03 * out, -.06 * up + .08 * out); p.spread(spine, 1.2 * up - 1.6 * out); p.spread(neck, -7 * up + 9 * out, 9 * out + .8 * sh); p.rot('head', 6 * up - 26 * out, 3 * out, 2 * sh); p.rot('jaw', 24 * out + 1.5 * sh); p.scale('ribs', 1 + .035 * up - .015 * out, 1 + .03 * up, 1)
        for i, b in enumerate(tail): p.rot(b, -1.5 * out, 4 * math.sin(2 * math.pi * 1.5 * t - i * .7) * out)
        A.stand(p)
    return quad_clips(A, F, H, TIPS, 3, 7, 5, base,
        walk=dict(T=2.5, duty=.68, L=1.95, lift=.20, phases=dict(leg_l=0, arm_l=.23, leg_r=.5, arm_r=.73), bob=.03, sway=.13, roll=1.6, yaw=2.2, nod=3.2, drop=.16, narrow=.20, tail_yaw=20, scap=.11, jaw=.3, fold=10),
        run=dict(T=1.62, duty=.60, L=2.30, lift=.30, phases=dict(leg_l=0, arm_l=.20, leg_r=.5, arm_r=.70), bob=.045, sway=.10, roll=1.8, yaw=2.6, nod=4.5, drop=.28, narrow=.26, tail_yaw=16, tail_up=8, scap=.12, jaw=1, fold=16),
        idle=dict(sway=.09, look=34, graze=26, tail=30), call=call, idle_t=11., call_t=3.4)
