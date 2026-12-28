"""Pteranodon longiceps, adult male, 6 m wingspan. Bone lengths (m): humerus .26, radius .37, wing metacarpal .60, phalanges .68 .53 .35 .18; beak tip to crest tip 1.4.
mount.py reuses everything here through Anatomy(k, ...): the same animal, larger, longer in the back and stronger in the neck.
Rest pose = gliding: wings spread, legs hanging. Folding the arm is a rotation about the wing's dorsal normal, see arm()."""
from types import SimpleNamespace as NS
from lib import *

FUZZ = 6                                              # material id of the hair blades
def ramp(a, b, t): t = np.clip(t, 0, 1)[:, None]; return rgb(a) * (1 - t) + rgb(b) * t      # two colours, (n,) blend
def lerp_path(P, n):
    """n points at equal arc length along a polyline."""
    P = np.array(P, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; x = np.linspace(0, t[-1], n); return np.stack([np.interp(x, t, P[:, i]) for i in range(3)], 1)

def frame(d, n): x = unit(d); z = unit(np.cross(x, n)); return np.stack([x, np.cross(z, x), z], 1)
UPV = V3(0, 1, 0)
TRAIL = [V3(.30, -.26, -.92), V3(.10, -.06, -1), V3(.06, .02, -1)]      # thigh, shin, foot in flight: knee down, sole up
class Anatomy:
    """All joints in unscaled metres (sculpt inside S.at(scale=k)); s(p) scales to model space."""
    def __init__(a, k=1., back=1., neck=1., fat=1., leg=1., y=1.10, sweep=0.):
        a.k, a.back, a.nk, a.fat, a.leg_k, a.y = k, back, neck, fat, leg, y; z = a.z; Y = y - 1.10
        a.S = V3(.135, y, 0); up = V3(0, .02, 0); fwd = lambda x, y_, z_: ry(-sweep) @ unit(V3(x, y_, z_))
        a.E = a.S + .26 * fwd(.93, .20, -.12); a.W = a.E + .37 * fwd(.80, .03, .60); a.M = a.W + .60 * fwd(.975, 0, .20)
        a.P1 = a.M + .68 * fwd(.985, .0, -.10); a.P2 = a.P1 + .53 * fwd(.95, 0, -.30); a.P3 = a.P2 + .35 * fwd(.87, 0, -.50); a.P4 = a.P3 + .18 * fwd(.76, 0, -.65)
        a.body = [(0, y - .012, z(-.74), .006), (0, y - .008, z(-.67), .015, .015, .016), (0, y - .008, z(-.60), .036, .036, .042), (0, y, z(-.48), .082, .078, .095, 2.1), (0, y, z(-.30), .110, .096, .130, 2.2), (0, y + .004, z(-.12), .148, .108, .165, 2.3, .1), (0, y + .008, z(.02), .165, .112, .182, 2.3, .12), (0, y + .016, .13, .138, .104, .162, 2.2, .1)]
        a.body = [(*r[:3], *[q * fat for q in r[3:6]], *r[6:]) for r in a.body]
        n = lambda t: .17 + (t - .17) * neck
        a.neck = [(0, y + .026, n(.24), .096, .084, .118), (0, y + .035, n(.36), .070, .066, .084), (0, y + .042, n(.52), .057, .057, .067), (0, y + .046, n(.68), .053, .053, .061), (0, y + .044, n(.82), .050, .050, .056), (0, y + .036, n(.94), .046, .046, .052)]
        a.neck = [(*r[:3], *[q * (1 + (fat - 1) * f) for q in r[3:]]) for r, f in zip(a.neck, (1., .9, .8, .7, .55, .4))]; a.nz = n
        a.HEAD, a.PITCH, a.OPEN = V3(0, y + .036, n(.95)), 7., 20.; a.JAW = V3(0, -.040, .005); a.EYE = V3(.0445, .020, .100)
        a.H = V3(.078, y - .035, z(-.46)); a.Kn = a.H + .22 * leg * unit(V3(.36, -.92, .15)); a.A = a.Kn + .32 * leg * unit(V3(.04, -.72, -.69)); a.B = a.A + leg * V3(.006, -.060, .075); a.T = a.B + leg * V3(.008, -.012, .110)
        X, a.aft = a.H, []                            # thigh and shin as trail_legs() holds them: rotation, new joint, rest joint
        for d, p, q in zip(TRAIL, (a.H, a.Kn), (a.Kn, a.A)): r = frame(d, V3(1, 0, 0)) @ frame(q - p, V3(1, 0, 0)).T; a.aft.append((r, X, p)); X = X + r @ (q - p)
        a.kneeT = mix(a.aft[1][1], X, .05)            # the wing skin ends here
    def z(a, z): return z * a.back if z < 0 else z
    def s(a, p): return np.array(p, float) * a.k
    def lead(a): return [a.S + (-.03, 0, .0), a.S, a.E, a.W, a.M, a.P1, a.P2, a.P3, a.P4]
    def arc(a): return np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array(a.lead()), axis=0), axis=1))]

BASE = Anatomy()
META = dict(length=2.0, height=1.2, span=6.0, gait='flyer', headSize=.75, detailNormal=.45)
VOXEL, VOXEL1, TRIS = .0048, .0085, (24000, 5000)
TEXEL_PUSH, AO, DETAIL, MASK = .012, (.05, .35), .055, [1, .2, 0, 0, .2, .10, 0]; GLOW = [0] * 7

# ---------------------------------------------------------------- sculpt
def head(S, a):
    with S.at(a.HEAD, a.PITCH):
        S.tube('skull', [(0, 0, -.035, .034, .040, .045), (0, .002, .03, .048, .054, .050, 2.2), (0, .002, .10, .0505, .060, .046, 2.3, .15), (0, 0, .18, .043, .052, .040, 2.4, .22), (0, -.004, .30, .031, .040, .031, 2.4, .25), (0, -.010, .45, .0225, .029, .023, 2.2, .25), (0, -.016, .62, .0150, .018, .0145), (0, -.020, .74, .0105, .0115, .0105), (0, -.023, .80, .0085, .0090, .0085)], 'head', .045)
        S.plate('crest', [(.24, .030), (.10, .066), (-.02, .125), (-.18, .200), (-.36, .275), (-.545, .335), (-.57, .325), (-.50, .270), (-.34, .165), (-.17, .070), (-.05, -.010), (.10, .010)], (0, 0, 0), 'head', rim=.0078, mid=.019, soft=.05, k=.035)
        S.tube('crest_rib', [(0, .070, .10, .010, .012), (0, .125, -.04, .012, .012), (0, .205, -.20, .010, .010), (0, .285, -.40, .007, .007), (0, .330, -.55, .004, .004)], 'head', .02)
        S.blob('brow', (.039, .049, .098), (.012, .009, .036), 'head', .018, yaw=-8); S.blob('cheek', (.040, -.020, .045), (.014, .024, .045), 'head', .03)
        S.blob('fenestra', (.052, .008, .235), (.018, .019, .072), None, .018, 'sub', yaw=-6); S.blob('nostril', (.036, .013, .36), (.012, .008, .036), None, .010, 'sub', yaw=-4)
        with S.at(a.JAW, a.OPEN):
            S.tube('jaw', [(0, -.002, -.030, .027, .016, .020), (0, -.004, .04, .042, .017, .029, 2.3), (0, -.003, .16, .0365, .0145, .028, 2.4), (0, 0, .32, .0255, .012, .022, 2.3), (0, .003, .50, .0165, .010, .016), (0, .006, .64, .0105, .0085, .0105), (0, .008, .745, .0082, .0080, .0082)], 'jaw', .012)
        S.muscle('adductor', [(.041, .010, .02), (.044, -.030, .035), (.036, -.068, .040)], .017, 'head', .02, tendon=.6)
        # mouth lining: palate groove in the beak, trough with a small tongue in the jaw
        S.tube('mouth', [(0, -.052, .045, .026, .016), (0, -.047, .16, .027, .014), (0, -.038, .32, .018, .010), (0, -.032, .52, .010, .007), (0, -.032, .60, .005, .004)], None, .004, 'sub')
        with S.at(a.JAW, a.OPEN):
            S.tube('mouth', [(0, .020, .035, .028, .018), (0, .018, .16, .028, .013), (0, .017, .32, .018, .011), (0, .017, .50, .010, .008), (0, .015, .58, .005, .005)], None, .004, 'sub')
            S.tube('tongue', [(0, .004, .05, .014, .008), (0, .006, .14, .012, .007), (0, .006, .22, .004, .004)], 'jaw', .006)
        E, e = a.EYE, .0165; L = unit(V3(.90, .10, .32)); yaw = math.degrees(math.atan2(L[0], L[2]))
        S.blob('orbit', E + L * .014, (.025, .023, .015), None, .014, 'sub', yaw=yaw); S.blob('lids', E, e * 1.16, 'head', .010)
        S.blob('almond', E + L * e * 1.15, (e * .86, e * .60, e * .75), None, .002, 'sub', yaw=yaw, roll=-6); S.blob('almond', E, e * 1.015, None, .001, 'sub'); S.ball(E, e, L, 'head', bulge=.07)

def arm(S, a):
    f = (0, 1, 0); S0, E, W, M = a.S, a.E, a.W, a.M; ue, uf, um = unit(E - S0), unit(W - E), unit(M - W); X = lambda p, q, t, d=(0, 0, 0): mix(p, q, t) + d
    S.tube('humerus', [(*X(S0, E, -.35), .084, .076, .092), (*X(S0, E, .15), .078, .066, .078), (*X(S0, E, .6), .056, .050, .055), (*E, .046, .042, .043)], 'arm', .055, up=f)
    S.muscle('deltoid', [X(S0, E, -.25, (-.02, .045, .03)), X(S0, E, .28, (0, .036, .040)), X(S0, E, .95, (0, .012, .022))], .052, 'arm', .04, up=f, tendon=.4); S.blob('crest_dp', X(S0, E, .30, (0, -.018, .058)), (.075, .040, .034), 'arm', .05)      # deltopectoral crest: the flight muscles end here
    S.muscle('biceps', [X(S0, E, .0, (0, -.03, .050)), X(S0, E, .6, (0, -.012, .044)), X(E, W, .20, (0, -.004, .020))], .040, 'arm', .035, up=f, tendon=.35); S.muscle('triceps', [X(S0, E, -.05, (0, .0, -.05)), X(S0, E, .5, (0, .004, -.042)), E + (0, .006, -.024)], .045, 'arm', .035, up=f, tendon=.4)
    S.tube('radius', [(*E, .046, .041, .043), (*X(E, W, .25), .046, .040, .044), (*X(E, W, .7), .032, .029, .031), (*W, .032, .027, .029)], 'arm', .03, up=f)
    S.muscle('extensor', [X(E, W, .0, (0, .012, .012)), X(E, W, .3, (0, .022, .012)), X(E, W, .85, (0, .010, .005))], .028, 'arm', .02, up=f, tendon=.3, belly=.35); S.muscle('flexor', [X(E, W, .02, (0, -.004, -.018)), X(E, W, .35, (0, -.006, -.020)), X(E, W, .9, (0, -.002, -.009))], .029, 'arm', .02, up=f, tendon=.3, belly=.35)
    S.blob('elbow', E + (.002, .006, -.028), (.026, .021, .028), 'arm', .025); S.blob('carpus', W + (0, .004, .002), (.040, .031, .035), 'arm', .024)
    S.tube('metacarpal', [(*W, .032, .027, .029), (*X(W, M, .15), .028, .024, .026), (*X(W, M, .6), .0225, .0205, .022), (*X(W, M, .93), .027, .024, .026), (*M, .032, .029, .031)], 'arm', .02, up=f)
    S.tube('tendon', [(*X(W, M, .02, (0, .021, .014)), .006), (*X(W, M, .5, (0, .018, .010)), .0055), (*X(W, M, .95, (0, .022, .010)), .006)], 'arm', .012, up=f)
    S.tube('pteroid', [(*(W + (-.005, .004, .02)), .013), (*(W + (-.09, .006, .075)), .0095), (*(W + (-.175, .006, .100)), .006)], 'arm', .014)
    S.blob('knuckle', M + (.012, .002, -.004), (.028, .025, .028), 'arm', .02)
    for i, (dx, l) in enumerate(((-.056, .054), (-.030, .064), (-.002, .070))):
        b = M + (dx, -.006, .018); c = b + l * unit(V3(.16 * (i - 1), -.10, 1)); d = c + l * .62 * unit(V3(.16 * (i - 1), -.42, 1)); S.tube(f'digit{i}', [(*b, .0140), (*mix(b, c, .5), .0105), (*c, .0118), (*d, .0088)], 'digits', .010)
        e = unit(d - c); S.horn([(*(d - e * .006), .0092), (*(d + e * .022 + (0, .005, 0)), .0080), (*(d + e * .046 + (0, -.006, 0)), .0050), (*(d + e * .060 + (0, -.028, 0)), .0006)], CLAW, 'digits_l', seg=6, rings=5)
        for t in (0, 1): q = (b, c)[t]; S.blob('digit_joint', q + (0, .003, 0), .0130, 'digits', .007)
    finger(S, a)

def finger(S, a):
    """Wing finger: a slender tapering tube with swollen joints, outside the field so that it stays round at any voxel size."""
    J = [a.M, a.P1, a.P2, a.P3, a.P4]; r = [.0265, .0210, .0152, .0098, .0034]; rows = []
    for i in range(4):
        for t in (0, .06, .16, .5, .84, .94) if i < 3 else (0, .1, .5, 1.):
            q = r[i] + (r[i + 1] - r[i]) * t; q *= 1.22 if t in (0, .94) and i < 3 or t == 0 else 1.06 if t == .06 else .92 if t == .5 else 1; rows.append((*mix(J[i], J[i + 1], t), q * 1.12, q * .92))
    n0 = len(S.extra); S.horn([(*p[:3], *(np.array(p[3:]))) for p in rows], SKIN, 'wing4_l', seg=8, rings=44); e = S.extra[n0]
    L = a.arc() * a.k; t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a.s([a.M, *J[1:]]), axis=0), axis=1))]; e['bone'] = [bone_mix(a, a.arc()[4] + q * (a.arc()[8] - a.arc()[4]), 1.) for q in e['aux'][:, 0]]

def bone_mix(a, s, soft):
    """Arm bone weights at arc length s (unscaled m) of the leading edge."""
    A = a.arc(); J = [A[1], A[2], A[3], A[4], A[5], A[6]]; names = ['wing1_l', 'wing2_l', 'wing3_l', 'wing4_l', 'wing5_l', 'wing6_l']; w = {}; g = 1.
    for i, b in enumerate(names):
        n = float(step(J[i + 1] - .045 * soft, J[i + 1] + .045 * soft, s)) if i < 5 else 0.; n = min(n, g); w[b] = g - n; g = n
    return {b: x for b, x in w.items() if x > 1e-3}

WEB = {'wing1_l': 'web2_l', 'wing2_l': 'web2_l', 'wing3_l': 'web3_l', 'wing4_l': 'web4_l', 'wing5_l': 'web5_l', 'wing6_l': 'web6_l'}
PRO = {'wing1_l': 'pro1_l', 'wing2_l': 'pro2_l'}      # skin ahead of elbow and forearm; web() draws it in, or it stands beside the rider's hands as a blade
def trail(a, u):
    """Free edge of the main membrane at share u of the arm's arc length: from the knee of the outstretched leg in one hollow curve to the wing finger, then a slim tip."""
    L, A = np.array(a.lead()), a.arc(); e = A[-1]; T = a.kneeT; f = lambda q: T[2] + (-.352 - T[2]) * q
    out = [[np.interp(e - d, A, L[:, i]) - w * c for i, w in ((0, .10), (2, 1.))] for d, c in ((1.05, .57), (.70, .43), (.40, .27), (.20, .145), (.08, .060), (0, .014))]      # distance from the tip, chord there (never 0: the last row needs a normal)
    return pchip(np.array([0, .30, .66, .96, 1.30, e - 1.05, e - .70, e - .40, e - .20, e - .08, e]), np.array([(T[0], T[2]), (.34, f(.33)), (.64, f(.68)), (.93, f(.89)), (1.26, -.352), *out]), np.array([u * e]))[0]
def wing_grid(a, nu, nv):
    L = lerp_path(a.lead(), nu); G = np.zeros((nu, nv, 3)); Ls = a.arc()[-1]
    for i in range(nu):
        u = i / (nu - 1); x, z = trail(a, u); s = u * Ls; y1 = a.y - .060 + .050 * float(step(.8, 2.8, s)) + (a.kneeT[1] - a.y + .060) * float(step(.62, .0, s)); y1 = mix(y1, L[i][1], float(step(.80, 1., u))); T = V3(x, y1, z); c = np.linalg.norm(T - L[i])
        for j in range(nv):
            v = j / (nv - 1); p = mix(L[i], T, v); cam = math.sin(math.pi * v ** .75) * .062 * c + (.006 * math.sin(s * 9 + v * 4) + .002 * math.sin(s * 24 - v * 5)) * v * (1.25 - v) * 2.2 * min(1, c * 2); p[1] += cam; p[0] -= .055 * math.sin(math.pi * v) * float(step(.16, .0, s)); G[i, j] = p      # the root lies inside flank and thigh
    return G
def pro_grid(a, nu, nv):
    top = [a.neck[0][:3] + V3(a.neck[0][3] * .75, .02, .0), a.S + (.12, .025, .190 * (.6 + .4 * a.nk)), a.W + (-.175, .006, .098), a.W + (-.02, .004, .045), mix(a.W, a.M, .35) + (0, 0, .016), mix(a.W, a.M, .75) + (0, 0, .012)]
    F = lerp_path(np.array(top), nu * 4); F = pchip(np.linspace(0, 1, len(top)), np.array(top, float), np.linspace(0, 1, nu)); B = lerp_path([a.S + (-.03, 0, 0), a.S, a.E, a.W, mix(a.W, a.M, .75)], nu); G = np.zeros((nu, nv, 3))
    for i in range(nu):
        c = np.linalg.norm(F[i] - B[i])
        for j in range(nv): v = j / (nv - 1); p = mix(B[i], F[i], v); p[1] += math.sin(math.pi * v) * .10 * c; G[i, j] = p
    return G
def membranes(S, a, nu=46, nv=13):
    """Wing sheets, drawn as they are spread in flight. The inner part hangs on the thigh, which rests folded: unskin() takes it back to the rest pose."""
    Ls = a.arc()[-1]; R, x1, x0 = a.aft[0]
    def w_main(u, v, z):
        s = u * Ls; b = max(float(step(.50 + .34 * v, .0, s) * (.35 + .65 * v)), float(step(.10, .0, s))); k = float(step(.0, .22, v)) * (1 - b); W = {}
        for n, x in bone_mix(a, s, 1.6).items():
            W[n] = W.get(n, 0) + x * (1 - b) * (1 - k / max(1 - b, 1e-6)); W[WEB[n]] = W.get(WEB[n], 0) + x * k
        h, t = float(step(a.z(-.10), a.z(-.42), z)), float(step(a.H[2] + .22, a.H[2] - .26, z)); W.update(spine2=b * (1 - h), hips=b * h * (1 - t), thigh_l=b * h * t)
        W = dict(sorted(W.items(), key=lambda x: -x[1])[:4]); q = sum(W.values()); return {n: x / q for n, x in W.items() if x > .004}
    def unskin(G):
        N = unit(np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1))); W = {}; n, m = G.shape[:2]
        for i in range(n):
            for j in range(m):
                w = W[i, j] = w_main(i / (n - 1), j / (m - 1), G[i, j][2]); q = w.get('thigh_l', 0); A = np.linalg.inv(np.eye(3) * (1 - q) + q * R); G[i, j] = A @ (G[i, j] - q * (x1 - R @ x0)); N[i, j] = unit(A @ N[i, j])
        return G, N, lambda u, v: W[round(u * (n - 1)), round(v * (m - 1))]
    def w_pro(u, v):
        s = u * (a.arc()[3] + .75 * .60); W = {}; b = float(step(.36, .0, s)); q = bone_mix(a, s, 1.6)
        for n, x in q.items(): k = float(step(.0, .22, v)) * (n in PRO); W[n] = x * (1 - b) * (1 - k); W[PRO.get(n, n)] = W.get(PRO.get(n, n), 0) + x * (1 - b) * k
        W['spine2'] = b * (1 - .5 * v); W['neck1'] = b * .5 * v; return {n: x for n, x in W.items() if x > .004}
    for lod, (n, m) in enumerate(((nu, nv), (19, 6))):
        n0 = len(S.extra); G, N, w = unskin(wing_grid(a, n, m)); S.sheet(G, w, thick=.0032); S.extra[-2]['N'], S.extra[-1]['N'] = N.reshape(-1, 3), -N.reshape(-1, 3); S.sheet(pro_grid(a, n // 2 + 1, max(5, m // 2)), w_pro, thick=.0032, boost=.98)
        for e in S.extra[n0:]: e['lod'] = lod

def leg(S, a):
    S.tube('rump', [(0, a.y - .025, a.z(-.50), .080 * a.fat, .040 * a.fat, .075 * a.fat), (0, a.y - .022, a.z(-.60), .050 * a.fat, .026 * a.fat, .045 * a.fat), (0, a.y - .010, a.z(-.70), .016, .010, .016)], 'body', .05)
    f = (0, 0, 1); q = a.leg_k; H, K, A, B, T = a.H, a.Kn, a.A, a.B, a.T; X = lambda p, r, t, d=(0, 0, 0): mix(p, r, t) + d
    S.tube('thigh', [(*X(H, K, -.05), .036 * q, .046 * q, .046 * q), (*X(H, K, .30), .048 * q, .060 * q, .064 * q), (*X(H, K, .75), .036 * q, .040 * q, .043 * q), (*K, .029 * q, .032 * q, .032 * q)], 'leg', .05, up=f)
    S.muscle('quad', [X(H, K, .10, (.004, .008, .030)), X(H, K, .46, (.016, .010, .034)), X(H, K, .95, (.002, .004, .018))], .036 * q, 'leg', .03, tendon=.4, belly=.42); S.muscle('hamstring', [X(H, K, .12, (.002, -.010, -.034)), X(H, K, .5, (.012, -.014, -.036)), X(K, A, .10, (.002, .0, -.022))], .038 * q, 'leg', .03, tendon=.35, belly=.42)
    S.tube('shin', [(*K, .029 * q, .031 * q, .032 * q), (*X(K, A, .28), .028 * q, .027 * q, .036 * q), (*X(K, A, .7), .0190 * q, .019 * q, .021 * q), (*A, .0205 * q, .021 * q, .022 * q)], 'leg', .025, up=f)
    S.muscle('gastroc', [X(K, A, .0, (.002, .004, -.020)), X(K, A, .32, (.004, .006, -.028)), X(K, A, .85, (0, .004, -.012))], .030 * q, 'leg', .02, flat=.9, tendon=.25, belly=.36); S.blob('ankle', A + (0, .0, -.004), (.024 * q, .023 * q, .024 * q), 'leg', .02)
    S.tube('foot', [(*A, .0200 * q, .020 * q, .021 * q), (*X(A, B, .6), .0225 * q, .016 * q, .018 * q), (*B, .027 * q, .014 * q, .015 * q)], 'leg', .018, up=f)
    for i in range(4):
        d = V3((i - 1.5) * .25 + .06, -.05, 1); b = B + q * V3((i - 1.5) * .0125, .001, 0); c = b + q * (.092 + .016 * (i in (1, 2))) * unit(d); S.tube(f'toe{i}', [(*b, .0100 * q), (*mix(b, c, .55), .0078 * q), (*c, .0068 * q)], 'toes', .010)
        S.horn([(*(c - unit(d) * .004), .0066 * q), (*(c + unit(d) * .018 * q + (0, .002 * q, 0)), .0052 * q), (*(c + unit(d) * .040 * q + (0, -.012 * q, 0)), .0006)], CLAW, 'toes_l', seg=6, rings=4)

def trunk(S, a):
    y, z = a.y, a.z; F = a.fat
    S.tube('body', [*a.body, *a.neck], 'body')
    S.tube('epaxial', [(.018, y + .055 * F, z(-.55), .018), (.036 * F, y + .080 * F, z(-.30), .028), (.046 * F, y + .092 * F, z(-.02), .034), (.040 * F, y + .092 * F, .14, .032), (.026, y + .085, a.nz(.32), .024), (.018, y + .078, a.nz(.50), .018)], 'body', .035)
    S.blob('pectoral', (.070 * F, y - .085 * F, .055), (.080 * F, .085 * F, .130), 'body', .08); S.blob('keel', (0, y - .165 * F, .08), (.022, .040, .11), 'body', .05); S.muscle('scapula', [(.062 * F, y + .090 * F, z(-.16)), (.100 * F, y + .075 * F, z(-.03)), (.120 * F, y + .02, .035)], .030, 'body', .04, flat=.8, tendon=.6)
    S.blob('hip', (.055 * F, y - .005, z(-.47)), (.045 * F, .065 * F, .105), 'body', .06); S.blob('belly', (0, y - .07, z(-.28)), (.085 * F, .080 * F, .20), 'body', .08)
    S.muscle('neck_side', [(.085 * F, y - .01, .10), (.062, y + .015, a.nz(.32)), (.044, y + .035, a.nz(.62)), (.034, y + .036, a.nz(.90))], .030, 'body', .03, flat=.7, tendon=.6); S.muscle('throat', [(.0, y - .085 * F, .16), (.0, y - .038, a.nz(.42)), (.0, y - .012, a.nz(.74)), (0, y - .010, a.nz(.93))], .024, 'body', .035, tendon=.6)

def details(S, a):
    S.tube('sternum', [(0, a.y - d * a.fat, q, w, h) for q, d, w, h in ((-.04, .140, .044, .036), (.08, .142, .046, .036), (.15, .122, .048, .040), (.21, .084, .040, .034), (.25, .054, .026, .018))], 'body', .03)      # breastbone: without it the keel ends in a knob. It stops short of the collar strap of mount_gear
    y, z = a.y, a.z; rows = [*a.body, *a.neck]; Z = [b[2] for b in rows]
    for i, t in enumerate((.225, .285, .345, .415, .49, .57, .65, .73, .81)):
        q = a.nz(t); R = np.interp(q, Z, [b[3] for b in rows]); w = .010 + .006 * (i % 2); S.line('fold', [(R * math.sin(g), np.interp(q, Z, [b[1] for b in rows]) + R * 1.05 * math.cos(g), q + .012 * math.cos(g * 2)) for g in np.linspace(.9, 2.9, 7)], -.0020, w * 1.6)
    for i, t in enumerate((-.34, -.27, -.20, -.13)): R = np.interp(z(t), Z, [b[3] for b in rows]); S.line('rib', [(R * .85, y + .05, z(t) + .03), (R, y - .01, z(t)), (R * .9, y - .08, z(t) + .015), (R * .5, y - .14, z(t) + .05)], .0025, .018)

def hair(S, a, n, seed=2, length=(.030, .060), width=.0019, zone=None):
    """Pycnofibres that stand off the silhouette: tapering blades, 3 triangles each, normals of the skin below. zone(P, N) -> keep probability."""
    r = np.random.default_rng(seed); rows = np.array([(*q[:3], q[3], q[4] if len(q) > 4 else q[3]) for q in [*a.body, *a.neck]]); m = n * 6; q = r.uniform(rows[2, 2], rows[-1, 2], m); g = r.uniform(.05, 2.4, m); c = lambda j: np.interp(q, rows[:, 2], rows[:, j])
    P = np.c_[c(3) * np.sin(g), c(1) + c(4) * np.cos(g), q]; T = Sculpt(); T.__dict__.update({**S.__dict__}); T.done(); P, N = T.project(a.s(P), .08 * a.k, .003 * a.k, 6); P, N = P / a.k, N.astype(float)
    ok = (r.random(m) < (zone(P, N) if zone else 1.)) & (P[:, 0] > .003) & (np.abs(T.eval(P * a.k)) < .002 * a.k); P, N = P[ok][:n], N[ok][:n]; n = len(P); L = r.uniform(*length, n)[:, None]; d = unit(V3(0, 0, -1) + r.normal(0, .22, (n, 3))); d = unit(d - N * (d * N).sum(1, keepdims=True)); sd = np.cross(N, d); lift = r.uniform(.12, .5, n)[:, None]; w = width * r.uniform(.7, 1.3, n)[:, None]
    b = P - N * .002; mid = P + d * L * .5 + N * L * lift * .45; tip = P + d * L * .97 + N * L * lift * .62 + V3(0, -1, 0) * L * .10; V = np.stack([b - sd * w, b + sd * w, mid - sd * w * .8, mid + sd * w * .8, tip], 1).reshape(-1, 3); k = np.arange(n)[:, None] * 5
    F = np.concatenate([k + [0, 2, 1], k + [1, 2, 3], k + [2, 4, 3]]); fn = np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]]); F = F if fn @ N[0] > 0 else F[:, ::-1]
    var = np.clip((N[:, 1] * .5 + .5) * 12 + r.normal(0, 1.3, n), 0, 11).astype(int); uv = np.stack([np.array([(0, 0), (0, .008), (.02, .0005), (.02, .0075), (.04, .004)]) + (0, x * .02) for x in var]).reshape(-1, 2); aux = np.stack([np.array([(0, 0), (0, 0), (.5, 0), (.5, 0), (1, 0)]) + (0, (x + .5) / 12) for x in var]).reshape(-1, 2)
    S._piece(a.s(V), F, uv, aux, FUZZ, 'auto', 1., N=np.repeat(unit(N + d * .25), 5, 0)); S.extra[-1]['lod'] = 0

def sculpt(S, a=BASE):
    with S.at(scale=a.k): trunk(S, a); leg(S, a); arm(S, a); head(S, a); details(S, a); membranes(S, a)
    hair(S, a, 900, zone=lambda P, N: step(a.nz(.80), a.nz(.35), P[:, 2]) * .9 + .1)

# ---------------------------------------------------------------- rig
def rig(K, a=BASE):
    K.tip = a.s(a.P4) - a.s(a.P2)
    s = a.s; y, z = a.y, a.z; b = lambda n, p, h: K.bone(n, p, s(h)); b('root', None, (0, 0, 0)); b('hips', 'root', (0, y, z(-.47))); b('spine1', 'hips', (0, y, z(-.24))); b('spine2', 'spine1', (0, y, z(-.06))); b('ribs', 'spine2', (0, y - .03, z(-.10)))
    p = 'spine2'
    for i, t in enumerate((.20, .38, .56, .74), 1): b(f'neck{i}', p, (0, float(np.interp(a.nz(t), [r[2] for r in a.neck], [r[1] for r in a.neck])), a.nz(t))); p = f'neck{i}'
    b('head', p, a.HEAD); b('jaw', 'head', a.HEAD + rot(a.PITCH) @ a.JAW); b('throat', 'neck3', (0, y - .01, a.nz(.70))); b('tail1', 'hips', (0, y, z(-.62)))
    for i, (h, q) in enumerate(((a.S, 'spine2'), (a.E, 'wing1_l'), (a.W, 'wing2_l'), (a.M, 'wing3_l'), (a.P1, 'wing4_l'), (a.P2, 'wing5_l')), 1): b(f'wing{i}_l', q, h)
    for i, h in ((2, a.E), (3, a.W), (4, a.M), (5, a.P1), (6, a.P2)): b(f'web{i}_l', f'wing{i}_l', h)
    b('pro1_l', 'wing1_l', a.S); b('pro2_l', 'wing2_l', a.E)
    b('digits_l', 'wing3_l', a.M + (-.028, -.006, .012)); b('thigh_l', 'hips', a.H); b('shin_l', 'thigh_l', a.Kn); b('foot_l', 'shin_l', a.A); b('toes_l', 'foot_l', a.B)
    K.chain('body', ['tail1', 'hips', 'spine1', 'spine2', 'neck1', 'neck2', 'neck3', 'neck4'], s(a.body[0][:3]), s(a.HEAD), .035 * a.k, .5); K.chain('head', ['head'], s(a.HEAD), s(a.HEAD + (0, 0, .8)), .022 * a.k); K.chain('jaw', ['jaw'], K.pos['jaw'], s(a.HEAD + (0, -.25, .7)), .007 * a.k)
    K.chain('arm', ['wing1_l', 'wing2_l', 'wing3_l'], s(a.S), s(a.M), .040 * a.k, .30); K.chain('digits', ['digits_l'], s(a.M), s(a.M + (0, 0, .1)), .006 * a.k); K.chain('leg', ['thigh_l', 'shin_l', 'foot_l'], s(a.H), s(a.B), .035 * a.k, .30); K.chain('toes', ['toes_l'], s(a.B), s(a.T), .008 * a.k)
    K.soft('pro2_l', s(a.W + (-.175, .006, .105)), s((.17, .08, .13)), 1., ['wing2_l'])      # the pteroid follows the skin it carries
    K.soft('ribs', s((.07, y - .06, z(-.10))), s((.14, .16, .26)), .6, ['spine1', 'spine2']); K.soft('throat', s((0, y - .03, a.nz(.70))), s((.06, .07, .17)), .6, ['neck2', 'neck3', 'neck4'])

def uv_regions(a, face=2.2):
    s = a.s; return [('trunk', ['tail1', 'hips', 'spine1', 'spine2', 'ribs'], None), ('neck', ['neck1', 'neck2', 'neck3', 'neck4', 'throat'], None, 1.35), ('head', ['head'], None, face), ('jaw', ['jaw'], None, face), ('arm', ['wing1_l', 'wing2_l', 'wing3_l', 'pro2_l'], (0, -1, 0), 1.35, [s(a.S), s(a.E), s(a.W), s(a.M)]),
                     ('digits', ['digits_l'], (0, -1, 0), 1.2), ('leg', ['thigh_l', 'shin_l', 'foot_l'], (-1, 0, 0), .9, [s(a.H), s(a.Kn), s(a.A), s(a.B)]), ('toes', ['toes_l'], (0, -1, 0), .9)]
UV = uv_regions(BASE)
DENSE = [(BASE.HEAD + (0, 0, .10), (.10, .14, .20), 1), (BASE.HEAD + (0, 0, .5), (.08, .2, .42), .6), (BASE.HEAD + (0, .22, -.3), (.05, .22, .40), 1), (BASE.M, (.12, .06, .12), .8), (BASE.B, (.08, .08, .12), .6)]
FACE = (BASE.HEAD + (0, -.02, .16), .42)

# ---------------------------------------------------------------- paint
def veins(Ls, seed=3, res=1100):
    """Blood vessels of the wing drawn as branching walks in (span, chord) space -> images of (vein depth 0..1). 1 unit = 1 m of an unscaled wing."""
    H = int(.62 * res); W = int(Ls * res); r = np.random.default_rng(seed); im = np.zeros((H, W), np.float32); R = 7; g = np.arange(-R, R + 1); gx, gy = np.meshgrid(g, g)
    def walk(x, y, h, w, depth):
        L = 0
        while w > .00045 and 0 < x < Ls and -.01 < y < .62:
            h += r.normal(0, .10) + .010 * math.sin(L * 40); x += math.cos(h) * .0016; y += math.sin(h) * .0016; w *= .9982; L += .0016; i, j = int(y * res), int(x * res)
            if R < i < H - R and R < j < W - R: s = np.exp(-((gx + j - x * res) ** 2 + (gy + i - y * res) ** 2) / (w * res) ** 2) * min(1, .35 + w * 260); p = im[i - R:i + R + 1, j - R:j + R + 1]; np.maximum(p, s, out=p)
            if r.random() < .016 and depth < 5: a = r.choice([-1, 1]) * r.uniform(.35, .85); walk(x, y, h + a, w * r.uniform(.55, .85), depth + 1); h -= a * .25
            h += (math.pi / 2 - .45 - h) * .004
    for x in np.sort(r.uniform(.03, Ls - .05, 34)): walk(x, .012, r.uniform(.5, 1.7), r.uniform(.0013, .0032), 0)
    return im
def bilinear(im, y, x):
    H, W = im.shape[:2]; y, x = np.clip(y, 0, H - 1.001), np.clip(x, 0, W - 1.001); i, j = y.astype(int), x.astype(int); f, g = y - i, x - j
    if im.ndim > 2: f, g = f[:, None], g[:, None]
    return (im[i, j] * (1 - g) + im[i, j + 1] * g) * (1 - f) + (im[i + 1, j] * (1 - g) + im[i + 1, j + 1] * g) * f

def paint_membrane(T, d, a, pal):
    """Thin skin: stiffening fibres, branching vessels (faint on the surface, clear only against the light: `thin`), folds along arm and free edge, mottling, scars. Two sheets share the ids; the front one (propatagium) has eid of the second pair."""
    m = T.mat == MEMBRANE
    if not m.any(): return
    T.P[m] -= T.N[m] * .0016 * a.k                    # both sides of a sheet share texels: use the mid surface, or their 3 mm offset ends up in the normal map
    Ls = a.arc()[-1]; ids = np.unique(T.M['eid'][T.tri][m]); front = np.isin(T.M['eid'][T.tri][m], ids[len(ids) // 2:]); u, v = T.aux[m, 0], T.aux[m, 1]; s = np.where(front, u * (a.arc()[3] + .45), u * Ls); chord = np.interp(s, [0, .4, .8, 1.3, 2., 2.6, Ls], [.55, .55, .55, .5, .44, .30, .02]); t = np.where(front, .05 + v * .20, v * chord)
    P = T.P[m] / a.k; q = lambda f, g, o=3, seed=0, rid=False: fbm(np.c_[s * f + seed, t * g + seed * 2.3, np.full(len(s), seed * 5.1)], o, .5, rid)
    x = s - t * np.interp(s, [0, 1.2, Ls], [.10, .6, 2.6]); fib = lambda f, seed: fbm(np.c_[x * f, t * 4 + seed, x * 0 + seed * 3.], 3, .5)      # stiffening fibres fan out towards the wing tip
    f1, f2 = fib(80, 1), fib(210, 2); ve = bilinear(a.vein, t * 1100, s * 1100); near = step(.16, .0, t)
    crease = np.clip(q(26, 5, 3, 4, True), 0, 1) ** 2 * (.10 + .8 * near); pore = fbm(P * 420, 2)
    blot = q(5, 7, 4, 9); big = q(1.6, 2.6, 4, 23); fold = q(3.2, 13, 3, 21) * (.12 + .7 * step(.24, .02, t) + .3 * step(.80, 1., v)); base = mix(np.tile(rgb(pal['membrane']), (len(s), 1)), rgb(pal['arm']), np.clip(step(.13, .0, t) * .60 + step(.0, .6, blot) * .12, 0, 1)); base = mix(base, rgb(pal['edge']), step(.80, 1., v) * .55 * ~front); base = mix(base, rgb(pal['flank']), step(.42, .16, s) * .8)
    base = base * (1 + .10 * blot + .16 * big + .12 * f1 + .07 * f2 + .12 * fold - .08 * crease)[:, None]; spots = step(.40, .6, fbm(P * 34, 3)) * .15; base = mix(base, base * F32([.70, .64, .60]), spots)
    base = mix(base, rgb(pal['vein']), np.clip(ve, 0, 1) * .20); halo = np.clip(bilinear(a.halo, t * 1100 / 4, s * 1100 / 4), 0, 1); base = base * (1 - halo[:, None] * F32([.04, .07, .06]))
    scar = np.zeros(len(s), np.float32)
    for s0, t0, s1, t1, w in ((.86, .17, 1.02, .30, .0035), (.90, .15, 1.07, .27, .0025), (1.52, .10, 1.60, .29, .003), (2.02, .08, 2.17, .15, .0025)):   # healed cuts: pale, shiny, a little raised
        d1 = np.array([s1 - s0, t1 - t0]); h = np.clip(((s - s0) * d1[0] + (t - t0) * d1[1]) / (d1 @ d1), 0, 1); r_ = np.hypot(s - s0 - h * d1[0], t - t0 - h * d1[1]) + .0025 * q(30, 30, 2, 31); scar = np.maximum(scar, step(w * 1.6, w * .3, r_ / (.35 + .65 * np.sin(math.pi * np.clip(h, .04, .96)))) * ~front)
    base = mix(base, rgb('#c0a78f'), scar * .20)
    d['color'][m] = np.clip(base, 0, 1); d['rough'][m] = np.clip(.62 + .05 * f1 + .10 * crease + .08 * blot + .08 * big - .05 * ve - .12 * scar, .40, .97); d['height'][m] = a.k * (.00030 * ve + .00050 * f1 + .00014 * f2 + .0070 * fold + .0006 * scar - .0008 * crease + .0007 * q(20, 20, 3, 13) + .00008 * pore); d['thin'] = np.zeros(len(T.P), np.float32); d['thin'][m] = np.clip(.74 - .45 * ve - .35 * near + .12 * f1 + .10 * blot + .10 * big - .2 * spots - .2 * scar, .05, 1)

PALETTE = dict(back='#57442f', flank='#8c6f4c', belly='#d2bd97', pattern='#3b2d20', membrane='#8f6844', arm='#54412f', edge='#694c36', vein='#5c2f22', crest='#c4572a', crest2='#54291c', beak='#d9c49a', beak_tip='#6b5a48')
def prepare(a):
    a.vein = veins(a.arc()[-1]); h, w = a.vein.shape; h, w = h // 4 * 4, w // 4 * 4; q = a.vein[:h, :w].reshape(h // 4, 4, w // 4, 4).mean((1, 3))
    for _ in range(6): q = (q + np.roll(q, 1, 0) + np.roll(q, -1, 0) + np.roll(q, 1, 1) + np.roll(q, -1, 1)) / 5
    a.halo = q * 3
def coat_colour(pal, shade): return mix(ramp(pal['belly'], pal['flank'], step(-.70, .0, shade)), rgb(pal['back']), step(-.10, .60, shade))      # countershading
def paint(T, a=BASE, pal=PALETTE, scale=.0095):
    k = a.k; prepare(a); P = T.P / k; n = T.noise(6 / k, 4); up = T.up; names = T.S.names; T.S.names = [x if x != 'mouth' else 'gape' for x in names]   # the lining is painted here, skin()'s own is scaled for a T. rex mouth
    head_, jaw = T.region('head'), T.region('jaw'); hj = np.clip(head_ + jaw, 0, 1); z = P[:, 2]
    band = np.sin(2 * math.pi * (z * 6.5 + 1.1 * T.noise(4 / k, 3, seed=1))); pat = step(.2, .8, band + .8 * T.noise(12 / k, 4, seed=2)) * step(-.1, .5, up + .3 * n) * (1 - hj) * .40
    d = skin(T, pal['back'], pal['flank'], pal['belly'], pat, pal['pattern'], scale=scale * k, wrinkle=.6, feature=.2, crack=.12, mud='#8a7358', mud_height=.10 * k, iris=('#d98a1c', '#5a2a06'), pupil=.26, claw=('#1d1917', '#6b5c4c')); c, h = d['color'], d['height']; sk = T.skin; T.S.names = names; T.mouth = np.where(sk, step(.0045 * k, .0015 * k, T.dist('mouth', False)), 0) * hj
    # pycnofibres: a short dense coat combed backwards, on body, neck, upper arms and thighs
    arm_ = T.region('wing1', 'wing2', 'wing3', 'pro2', 'digits'); lim = T.region('shin', 'foot', 'toes'); coat = np.clip((1 - arm_ * step(.24, .46, P[:, 0] + .03 * n) * 1.4) * (1 - hj) * (1 - lim) * step(a.nz(1.), a.nz(.90), z + .02 * n), 0, 1) * sk; T.coat = coat
    flow = P + np.stack([T.noise(9 / k, 2, seed=s) for s in (3, 4, 5)], 1) * .02; hr = fbm(flow * F32([230, 230, 22]), 3, .55); f, _, i = voronoi(flow * F32([120, 120, 26])); lk = np.clip(1 - f * f * 1.4, 0, 1)      # strands, and the locks they lie in
    cf = coat_colour(pal, mix(up + .35 * n, .15 + .2 * n, np.clip(T.region('thigh'), 0, 1))); cf = mix(cf, rgb(pal['pattern']), pat); cf = cf * (1 + .22 * hr + .20 * (i - .5) + .16 * (lk - .6) + .12 * n + .22 * T.form)[:, None]
    c[:] = mix(c, cf, coat); h[:] = mix(h, h * .10 + (.0011 * hr + .0011 * lk) * k, coat); d['rough'][:] = mix(d['rough'], .84 - .10 * hr, coat)
    # head: horny beak, coloured crest with growth lines, dark mask through the eye
    R = rot(a.PITCH); q = (P - F32(a.HEAD)) @ F32(R); cr = step(.050, .085, q[:, 1]) * step(.14, .02, q[:, 2]) * head_ * sk; e = q[:, 0:1] * 0; along = -q[:, 2] * .85 + q[:, 1] * .5
    gl = fbm(np.c_[(q[:, 1] * .85 + q[:, 2] * .52) * 95, along * 7, q[:, 0] * 3], 4); bars = step(.0, .55, np.sin(along * 34 + 2.2 * T.noise(7 / k, 3, seed=8)) + .5 * gl); cc = mix(np.tile(rgb(pal['crest']), (len(P), 1)), rgb(pal['crest2']), np.clip(bars * .72 + step(.40, .62, along) * .8, 0, 1)); cc = cc * (1 + .30 * gl + .2 * n)[:, None]
    c[:] = mix(c, cc, cr * .92); h[:] = mix(h, .0011 * k * gl, cr); d['rough'][:] = mix(d['rough'], .46 + .15 * gl, cr)
    bk = np.clip(step(.17, .30, q[:, 2] + .03 * n) * head_ + step(.13, .25, q[:, 2] + .2 * -q[:, 1] + .03 * n) * jaw, 0, 1) * sk * (1 - cr); fl = fbm(np.c_[q[:, 0] * 130, q[:, 1] * 130, q[:, 2] * 7], 4); cb = mix(np.tile(rgb(pal['beak']), (len(P), 1)), rgb(pal['beak_tip']), np.clip(step(.45, .85, q[:, 2] + .06 * n) + .45 * step(.015, .04, q[:, 1]) + .25 * step(.1, .5, fl), 0, 1)); cb = cb * (1 + .28 * fl)[:, None]
    wet = rgb('#8f4e47') * (.8 + .4 * T.noise(30 / k, 3) + .2 * n)[:, None] * (.55 + .45 * T.ao)[:, None]; w = 1 - T.mouth; c[:] = mix(c, wet, T.mouth); d['rough'][:] = mix(d['rough'], .38, T.mouth); c[:] = mix(c, cb, bk * .95 * w); h[:] = mix(h, .0007 * k * fl, bk * w); d['rough'][:] = mix(d['rough'], .40 + .2 * np.abs(fl), bk * w)
    r = np.linalg.norm((q - F32(a.EYE)) / F32([.05, .026, .060]), axis=1) + .5 * T.noise(45 / k, 3); c[:] = mix(c, c * F32([.44, .38, .36]), step(1.2, .5, r) * hj * sk * .8); wa = step(1.5, .8, np.linalg.norm((q - F32(a.EYE) - F32([0, .036, 0])) / F32([.05, .012, .045]), axis=1)) * sk; c[:] = mix(c, rgb('#c4682e') * (1 + .5 * T.noise(60 / k, 3)[:, None]), wa * .75)
    # arms: darker, drier skin towards the hand
    c[:] = mix(c, rgb(pal['arm']) * (1 + .22 * T.noise(22 / k, 4) + .30 * T.form - .16 * (.5 - .5 * up))[:, None], np.maximum(arm_ * step(.20, .50, P[:, 0]) * .85, lim * .86) * sk); h[:] = h * (1 - .60 * np.maximum(arm_ * step(.2, .5, P[:, 0]), lim) * sk); m = (T.M['eid'][T.tri] >= 0) & (T.mat == SKIN); c[m] = rgb(pal['arm']) * .92 * (1 + .25 * T.noise(22 / k, 4)[m] + .15 * T.noise(150 / k, 2)[m])[:, None]; d['rough'][m] = .6; h[m] *= .22
    paint_membrane(T, d, a, pal)
    m = T.mat == FUZZ
    if m.any(): t, var = T.aux[m, 0], np.floor(T.aux[m, 1] * 12) / 12; g = fbm(np.c_[t * 3, var * 50, t * 0], 2); c[m] = coat_colour(pal, var * 2.2 - 1.) * (.86 + .20 * t + .14 * g)[:, None]; d['rough'][m] = .8; h[m] = 0
    return d

# ---------------------------------------------------------------- motion
class Wing:
    """Folded forelimb by IK (ground) for one side; flight uses plain rotations."""
    def __init__(w, a, sg):
        m = V3(sg, 1, 1); w.a, w.sg, w.sd = a, sg, '_l' if sg > 0 else '_r'; J = [a.s(x) * m for x in (a.S, a.E, a.W, a.M, a.P1, a.P2, a.P3)]; w.J = J; w.l = [np.linalg.norm(q - p) for p, q in zip(J, J[1:])]; w.R = [frame(q - p, UPV) for p, q in zip(J, J[1:])]
    def stand(w, p, M, mc, n=None, pole=None, fold=164., curl=(8, 5), open_=0., back=None):
        """Knuckle at M, metacarpal pointing along mc, n = where the wing's upper side faces (outwards when folded), fold = wing finger flexion in degrees; back = finger direction in the world instead."""
        sg = w.sg; n = unit(V3(sg, .15, .1) if n is None else n); b = lambda i: f'wing{i}{w.sd}'; G, X = p.world('spine2'); S = X + G @ (w.J[0] - p.K.pos['spine2']); mc = unit(mc); W = M - mc * w.l[2]; d = W - S; D = np.linalg.norm(d); l1, l2 = w.l[0], w.l[1]; lim = (l1 + l2) * .985
        if D > lim: d = d * lim / D; D = lim; W = S + d
        D = max(D, abs(l1 - l2) * 1.05); u = unit(d); ca = np.clip((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1); q = V3(sg * .5, .25, -1) if pole is None else pole; q = unit(q - u * (q @ u)); E = S + u * l1 * ca + q * l1 * math.sqrt(1 - ca * ca)
        dirs = [E - S, W - E, M - W]; hs = [unit(n + V3(0, .5, 0)), n, n]
        for i, (dr, h) in enumerate(zip(dirs, hs)): p.aim(b(i + 1), frame(dr, h) @ (w.R[i] * (1, 1, 1)).T)
        ax = unit(n - mc * (n @ mc)); R = _exp_deg(ax * sg, fold); p.aim(b(4), R @ frame(mc, n) @ w.R[2].T @ _rest(w, 2, 3) if back is None else frame(back, n) @ w.R[3].T); s = 'l' if sg > 0 else 'r'
        for i, c in zip((5, 6), curl): p.R[b(i)] = np.eye(3); p.rot(b(i), 0, c * sg, 0)
        web(p, open_, [w.sd]); return E, W
from lib import _exp
def _exp_deg(ax, d): return _exp(unit(ax) * math.radians(d))
def _rest(w, i, j): return np.eye(3)
def web(p, open_, sides=('_l', '_r')):
    """Gathers the membrane against the bones: 1 spread .. 0 folded."""
    for s in sides:
        for i, k in ((2, .13), (3, .06), (4, .045), (5, .05), (6, .08)):       # squeeze the chord, and turn it so that the front edge stays on the slanting bone
            K = p.K; h = K.pos[f'web{i}_l']; e = {2: 'wing3_l', 3: 'wing4_l', 4: 'wing5_l', 5: 'wing6_l'}.get(i); d = K.pos[e] - h if e else getattr(K, 'src', K).tip; k += (1 - k) * open_
            p.R[f'web{i}{s}'] = np.eye(3); p.rot(f'web{i}{s}', 0, math.degrees(math.atan2(-d[2], d[0])) * (1 - k) * (1 if s == '_l' else -1), 0); p.scale(f'web{i}{s}', 1, 1 + .5 * (k - 1), k)
        for b, e in (('pro1', 'wing2_l'), ('pro2', 'wing3_l')):                # the skin ahead of the arm lies down on its bone, whose far end stays in place
            d = p.K.pos[e] - p.K.pos[b + '_l']; k = .04; p.R[b + s] = np.eye(3); p.rot(b + s, 0, math.degrees(math.atan2(-d[2], d[0]) - math.atan2(-k * d[2], d[0])) * (1 if s == '_l' else -1), 0); p.scale(b + s, math.hypot(d[0], d[2]) / math.hypot(d[0], k * d[2]), .3, k)

def fly_pose(p, t, amp=1., mean=9., fold=1., billow=1., tip=1.):
    """One wing beat. Downstroke 0 .. .55 (wing spread, tips lag upwards, leading edge pitched down), upstroke folds elbow, wrist and finger."""
    th = math.pi * t / .55 if t < .55 else math.pi + math.pi * (t - .55) / .45; c, s = math.cos(th), math.sin(th); lag = lambda q: math.sin(th - q); f = max(0, -s) ** 1.3 * fold; dn = max(0, s)
    p.both('wing1', 9 * dn - 9 * f, 7 * c + 17 * f, mean + 27 * amp * c); p.both('wing2', 2 * lag(.3), -2 - 15 * f, 5 * amp * math.cos(th - .35) + 4 * tip * lag(.3)); p.both('wing3', 5 * lag(.4), 1 + 24 * f, 6 * tip * lag(.45) - 6 * f)
    p.both('wing4', 6 * lag(.6), 2 + 34 * f - 4 * dn, 10 * tip * lag(.7) - 6 * f); p.both('wing5', 4 * lag(.8), 3 + 7 * f, 9 * tip * lag(1.0)); p.both('wing6', 0, 4 + 5 * f, 8 * tip * lag(1.25))
    for i, k, q in ((2, 1., .5), (3, 1.1, .7), (4, 1., .95), (5, .9, 1.2), (6, .8, 1.45)): p.both(f'web{i}', billow * k * (11 * lag(q) + 2 * math.sin(2 * th - q * 2)), 0, 0); [p.scale(f'web{i}{sd}', 1, 1 + billow * .9 * lag(q - .2), 1 - .22 * f) for sd in ('_l', '_r')]
    return c, s, f
def glide_pose(p, t, dihedral=9., flutter=1.):
    a, b = wave(t), wave(t, .23); p.both('wing1', .8 * b, -1 + 1. * wave(t, .4), dihedral + 1.6 * a); p.both('wing2', .5 * wave(t, .3, 2), 0, 1.0 * wave(t, .1)); p.both('wing3', .8 * b, 1, -1.5 + 1.2 * wave(t, .15)); p.both('wing4', 0, 2, 2 + 1.6 * wave(t, .2)); p.both('wing5', 0, 2, 3 + 1.6 * wave(t, .27)); p.both('wing6', 0, 3, 3 + 2 * wave(t, .33, 2))
    for i, k in ((2, .8), (3, 1.), (4, 1.1), (5, 1.3), (6, 1.5)):
        for sd, o in (('_l', 0), ('_r', .37)): p.rot(f'web{i}{sd}', flutter * k * (1.4 * wave(t, .13 * i + o, 3) + 1.1 * wave(t, .19 * i + o, 7) + .55 * wave(t, .29 * i + o, 13))); p.scale(f'web{i}{sd}', 1, 1.15 + .22 * flutter * wave(t, .16 * i + o, 5), 1)
def trail_legs(p, s=0.):
    """Legs stretched back almost straight, soles up, as a rudder."""
    P = p.K.pos
    for sd, sg in (('_l', 1), ('_r', -1)):
        c = [P[b + sd] for b in ('thigh', 'shin', 'foot', 'toes')]; lat = V3(sg, 0, 0); d = [q * (sg, 1, 1) + V3(0, k * s, 0) for q, k in zip(TRAIL, (-.01, .02, .05))]
        for b, a, e, t in zip(('thigh', 'shin', 'foot'), c, c[1:], d): p.aim(b + sd, frame(t, lat) @ frame(e - a, lat).T)
        p.rot('toes' + sd, 28 + 4 * s)
def shut(p, a, x=0.): p.rot('jaw', -a.OPEN - 1.6 + x)

def clips(A, a=BASE):
    k = a.k; neck = ['neck1', 'neck2', 'neck3', 'neck4']; A.leg('leg', ['thigh', 'shin', 'foot'], ['toes'], a.s(a.B), a.s(a.T)); wl, wr = Wing(a, 1), Wing(a, -1); P = 34.; Hy = .57
    def standing(p, t, br, dz=0.):
        """All fours on a ledge: back sloping, neck in an S, wing fingers folded up beside the body."""
        shut(p, a); p.move('hips', .008 * wave(t, .1), Hy - a.y + .006 * br + dz, 0.); p.rot('hips', -P + .8 * br); p.spread(['spine1', 'spine2'], -6); p.rot('neck1', -22); p.rot('neck2', 6); p.rot('neck3', 26); p.rot('neck4', 24); p.rot('head', 14)
        for w, sg in ((wl, 1), (wr, -1)): w.stand(p, V3(sg * .33, .028, .10), V3(sg * .10, -1, .10), n=V3(sg, .12, .25), pole=V3(sg * .35, .55, -1), back=unit(V3(sg * .15, .72, -.68))); p.aim('digits' + w.sd, rot(14, 24 * sg, 0))
        for l in A.legs.values(): plant(p, l, dz=.30 - a.B[2] + a.z(-.46) , dx=(.13 - a.B[0]) * np.sign(l.ball[0]), dy=.013 - a.B[1], yaw=10 * np.sign(l.ball[0]))
        p.both('toes', 4)
    def idle(p, t):
        br = wave(t, 0, 2); standing(p, t, br); p.scale('ribs', 1 + .035 * br, 1 + .02 * br, 1 + .01 * br); p.scale('throat', 1 + .05 * wave(t, .1, 4)); look = 34 * pulse(t, .06, .16, .34, .44) - 28 * pulse(t, .50, .60, .80, .92); nod = 10 * pulse(t, .2, .24, .27, .32) - 8 * pulse(t, .62, .66, .72, .78)
        p.spread(neck, 0, look * .62, 0); p.rot('head', nod, look * .38, -look * .14); p.rot('jaw', 5 * pulse(t, .22, .24, .26, .29) + 1.5 + 1.5 * wave(t, .1, 2))
        for sd in ('_l', '_r'): p.rot('wing5' + sd, 1.5 * wave(t, .2, 2))
    def fly(p, t):
        shut(p, a); c, s, f = fly_pose(p, t); p.move('hips', 0, -.045 * math.cos(2 * math.pi * t - .5), 0); p.rot('hips', 2.5 * math.sin(2 * math.pi * t - .3) - 2); trail_legs(p, wave(t, .1)); p.spread(neck, -4 - 3 * math.sin(2 * math.pi * t - .6)); p.rot('head', 7 + 2.5 * math.sin(2 * math.pi * t - .9)); p.rot('tail1', 4 * wave(t, .2)); p.scale('ribs', 1 + .02 * s, 1 + .01 * s, 1)
    def glide(p, t):
        shut(p, a, .6 * wave(t)); glide_pose(p, t); p.rot('hips', -2 + .8 * wave(t, .2)); trail_legs(p, .6 * wave(t, .3)); look = 9 * wave(t, .1); p.spread(neck, -4 + wave(t, .4), look * .6); p.rot('head', 7 - wave(t, .45), look * .4, -look * .3)
    def call(p, t):
        o = pulse(t, .16, .30, .72, .95); r = pulse(t, .0, .18, .3, .5); sh = math.sin(2 * math.pi * 11 * t) * pulse(t, .26, .34, .62, .76); standing(p, t, .5 * r, .02 * o); p.spread(neck, 10 * r - 22 * o, 0, 3 * sh); p.rot('head', 6 * r - 10 * o, 0, 3 * sh); p.rot('jaw', 27 * o + 3 * sh); p.scale('throat', 1 + .14 * o + .04 * sh); p.scale('ribs', 1 + .07 * r - .03 * o, 1 + .04 * r, 1)
        for w, sg in ((wl, 1), (wr, -1)): w.stand(p, V3(sg * (.33 + .04 * o), .028, .10), V3(sg * .10, -1, .10), n=V3(sg, .12, .25), pole=V3(sg * .55, .75, -1), back=unit(V3(sg * (.15 + .5 * o), .72, -.68 + .1 * o + .05 * sh)), open_=.16 * o); p.aim('digits' + w.sd, rot(14, 24 * sg, 0))
    return dict(idle=(7.0, 70, idle), fly=(1.1, 22, fly), glide=(4.0, 64, glide), call=(2.4, 40, call))
