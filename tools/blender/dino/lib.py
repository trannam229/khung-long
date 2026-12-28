"""Dinosaur toolkit: anatomy as data -> implicit sculpt -> low-poly + baked maps -> skeleton, clips -> GLB.

    B=/Applications/Blender.app/Contents/MacOS/Blender
    $B -b --factory-startup -P tools/blender/dino/lib.py -- <species> <stage>[,<stage>...]
Stages (cache in assets-src/work/dino/<species>/, each runs alone once the earlier ones are cached):
    view    clay contact sheet -> .shots/dino/<species>_clay.jpg   (iterate here; args: views=side,q34,front,face,face_side,face_front,face_top,top,rear,under h=.018)
    mesh    low-poly LOD0 + LOD1, UVs, weights -> mesh.npz
    bake    base colour, normal, ORM -> tex/*.jpg                   (args: res=1024 for a quick pass)
    export  rig + clips + GLB -> public/models/dino/<species>.glb, <species>.lod1.glb
    all     mesh,bake,export
Check in the browser: /dev/dino.html?id=<species>&view=side|34|face|jaw|profile|eye|foot&clip=walk&sheet=8 (contact sheet; posts move at ground speed), &lod=1.

Coordinates everywhere: glTF model space in metres. +X = the animal's LEFT, +Y up, +Z forward, origin on the ground
between the feet. Describe only the left half and the midline: the field is mirrored (|x|), `_l` bones become `_r`.

species/<id>.py defines
    META   dict     extras for the GLB (walkSpeed, runSpeed are filled in by the clips)
    sculpt(S)       calls on Sculpt S, see below
    rig(K)          calls on Rig K: bones, chains, soft bones
    paint(T)        returns dict(color=(n,3) sRGB, rough=(n,), height=(n,) metres[, mask=...]); start from skin(T, ...)
    clips(A)        returns {name: (duration_s, n_keys, fn(pose, t01))}; use the gait helpers at the bottom
    UV     [(region, [bones], cut_dir or None, scale=1, axis_points)]: texture islands by dominant bone. cut_dir = side of a closed tube
           where the seam runs (limbs (-1,0,0) = inner side, toes (0,-1,0)); axis_points = joints of a bent limb; scale 1.5 = more texels.
    optional: TRIS=(20000, 4500) LOD0/LOD1 triangle budgets, VOXEL=.016 VOXEL1=.02 mesher cell (about length / 1000 and length / 700; thinner than the lips, or the closed mouth shows daylight),
              DENSE=[(centre, radius xyz, weight 0..1)] where triangles matter (face, eye, hands); KEEP_DENSE=True to make that work (Blender keeps LOW weights: without the flag these areas get fewer triangles, kept so older species rebuild unchanged), DENSE_BASE=.15 weight elsewhere, DENSE_FACTOR=1 how strongly, FACE=(centre, radius) for view=face,
              TEXEL_PUSH=.03 max distance low-poly texel -> true surface, AO=(near, far) metres, DETAIL=.3 metres per repeat of the
              micro-scale tile, MASK=[detail strength per material id], GLOW=[back-light glow 0..1 per material id],
              DETAIL_AT(V) -> (n,) 0..1 extra detail strength per vertex (smooth beak on a scaly head). Scale all of these with the animal (T. rex is 12 m).
              SHADOW_LOD1=True: LOD1 is only a shadow caster: skin and membranes without maps and clips.
              SCALE=.2: small animals are sculpted at a T. rex-like size and shrunk at export (speeds too), so every default above still fits.
Helpers for species: theropod_leg(S, ...), eyelids(S, ...), feathers(S, cards) / tufts(...) / feather_paint(T, d) (see velociraptor.py); paint() may return thin=(n,) 0..1 for
back-lit skin inside the sculpt (sails).
Read species/tyrannosaurus.py first: it is the worked example. species/_test.py exercises quadruped legs, plates, horns and membranes.
Numbers that work: carve the mouth with parts named 'mouth' AFTER skull and jaw are joined; sculpt with the jaw open ~24 deg and close it
in base(); keep walls >= 2 voxels thick; blends k ~ 1/3 of the smaller radius; end muscles inside the body (deeper than k) or they leave a step.
Extra material ids >= 6 are free (leather, cloth...): colour them in paint() with m = T.mat == 6.

Sculpt: S.tube(name, rows, chain, k)   generalised cylinder, the workhorse. rows = [x,y,z, r] | [x,y,z, w,h] |
            [x,y,z, w, up, down[, n[, taper]]]. w = half width (side), up/down = half height along the `up` hint
            (body: up=+Y; limbs: pass up=(0,0,1) so up = front, down = back), n = superellipse exponent (2 ellipse,
            3+ boxy), taper > 0 = narrower towards `up`. k = blend radius with everything before it (m): small k
            keeps a visible muscle border, large k melts.
        S.muscle(name, a, b, r, chain)  spindle between two points (or a list of points); S.blob = ellipsoid;
        S.plate = polygon with lens thickness (osteoderm plates, frills, fins).
        op='sub' carves (eye sockets, nostrils, mouth), S.line(name, pts, amp, width) embosses a ridge (amp>0) or a
        groove (amp<0); its points snap to the surface, so rough positions are enough. op='guide' changes nothing but can be read when painting: T.dist(name) -> distance to its axis.
        with S.at(origin, pitch=deg, scale=1): ...   local frame (skull, jaw). Pitch > 0 = nose down.
        S.horn(...), S.ball(...), S.sheet(...)  separate low-poly pieces (teeth, claws, horns, eyes, membranes).
Rig:    every bone's rest rotation is identity, so local axes == glTF axes: +X rotation = nose down / tail up,
        +Y = turn left, +Z = roll, left side up (right-hand rule). No bone rolls to think about.
        K.bone(name, parent, head); K.chain(name, [bones in order], end0, end1, soft) must match `chain` of the parts;
        K.soft(bone, centre, radii, strength) steals weight around a blob (rib cage breathing, throat, belly).
        A bone no part refers to (e.g. 'POV' on the mount) is exported as a plain animated node.
Clips:  A.leg(name, [upper, lower, foot], [toe roots], ball, tip) registers left + right legs. gait(A, T, duty, L, lift, phases, ...) returns
        (clip function, ground speed) for any number of legs, feet locked: put the speed in A.meta['walkSpeed' | 'runSpeed'].
        In your own clips pose bones with p.rot / p.both / p.spread, then call A.stand(p) last so the feet stay planted.
        export asserts the foot slip and prints it. Flyers and swimmers simply skip A.leg and gait.
Texels: T.P T.N positions/normals, T.up = N.y, T.ao, T.curv(r) (convex > 0), T.region('head','jaw') = summed bone weight,
        T.mat (SKIN, CLAW, TOOTH, EYE, MOUTH, MEMBRANE), T.aux (horn: along 0..1, angle; ball: radius 0..1, angle;
        sheet: u, v), T.dist(part), T.noise(freq, oct, gain, ridged, stretch), T.cells(size) scales, T.wrinkles(freq).
"""

import sys, os, re, math, ctypes, subprocess, time, json, struct
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../../..')
SKIN, CLAW, TOOTH, EYE, MOUTH, MEMBRANE = range(6); FEATHER = 9
V3 = lambda *a: np.array(a, np.float64)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t):
    t = np.asarray(t); return a + (b - a) * (t[..., None] if np.ndim(a) > np.ndim(t) or np.ndim(b) > np.ndim(t) else t)
def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
def rx(d): c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(d): c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(d): c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def rot(x=0, y=0, z=0): return ry(y) @ rx(x) @ rz(z)

# ---------------------------------------------------------------- C kernels
def _load():
    src, so = HERE + '/field.c', ROOT + '/assets-src/work/dino/field.dylib'
    if not os.path.exists(so) or os.path.getmtime(so) < os.path.getmtime(src):
        os.makedirs(os.path.dirname(so), exist_ok=True); tmp = so + str(os.getpid())
        subprocess.check_call(['clang', '-O3', '-ffast-math', '-march=native', '-shared', '-fPIC', '-o', tmp, src]); os.replace(tmp, so)
    return ctypes.CDLL(so)
_C = _load(); _f = lambda a: a.ctypes.data_as(ctypes.c_void_p); _l, _i, _r = ctypes.c_long, ctypes.c_int, ctypes.c_float
F32 = lambda a: np.ascontiguousarray(a, np.float32)
def fbm(P, oct=4, gain=.5, ridged=False):
    P = F32(P); o = np.empty(len(P), np.float32); _C.fbm(_f(P), _l(len(P)), _i(oct), _r(gain), _i(ridged), _f(o)); return o
def voronoi(P, jitter=.9):
    P = F32(P); a, b, c = (np.empty(len(P), np.float32) for _ in range(3)); _C.voronoi(_f(P), _l(len(P)), _r(jitter), _f(a), _f(b), _f(c)); return a, b, c

def pchip(t, y, x):
    """Monotone cubic through (t, y rows) at x: no overshoot between stations."""
    h = np.diff(t)[:, None]; d = np.diff(y, axis=0) / h; m = np.zeros_like(y)
    if len(t) > 2:
        w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]; same = d[1:] * d[:-1] > 0
        with np.errstate(divide='ignore', invalid='ignore'): m[1:-1] = np.where(same, (w1 + w2) / (w1 / d[:-1] + w2 / d[1:]), 0)
    m[0], m[-1] = d[0], d[-1]
    i = np.clip(np.searchsorted(t, x, side='right') - 1, 0, len(t) - 2); s = ((x - t[i]) / h[i, 0])[:, None]; H = h[i]
    return y[i] * (1 + 2 * s) * (1 - s) ** 2 + H * m[i] * s * (1 - s) ** 2 + y[i + 1] * s * s * (3 - 2 * s) + H * m[i + 1] * s * s * (s - 1)

# ---------------------------------------------------------------- sculpt
class Sculpt:
    def __init__(s):
        s.head, s.st, s.names, s.chains, s.extra, s.frames = [], [], [], [], [], [(np.eye(3), V3(0, 0, 0), 1.)]
    def _chain(s, c):
        if c not in s.chains: s.chains.append(c)
        return s.chains.index(c)
    class _At:
        def __init__(s, S, f): s.S, s.f = S, f
        def __enter__(s): s.S.frames.append(s.f)
        def __exit__(s, *a): s.S.frames.pop()
    def at(s, origin=(0, 0, 0), pitch=0, yaw=0, roll=0, scale=1):
        R, o, k = s.frames[-1]; return Sculpt._At(s, (R @ rot(pitch, yaw, roll), o + R @ np.array(origin, float) * k, k * scale))
    def pt(s, p):
        R, o, k = s.frames[-1]; return o + (np.asarray(p, float) @ R.T) * k
    def _add(s, name, type, op, k, amp, chain, st, lo, hi, cap=(0, 0), c=(0, 0, 0), ax=np.eye(3), rad=(0, 0, 0), e=1, bend=0):
        op = {'add': 0, 'sub': 1, 'line': 2, 'guide': 3}[op]
        s.head.append([type, op, k, amp, s._chain(chain) if op == 0 else -1, len(s.st), len(st), *lo, *hi, *cap, *c, *np.ravel(ax), *rad, e, bend]); s.st += list(st); s.names.append(name)
    def tube(s, name, rows, chain=None, k=.05, op='add', up=(0, 1, 0), cap=None, amp=0, seg=None):
        a = []
        for r in rows:
            r = list(r); q = r[3:]
            q = [q[0]] * 3 + [2, 0] if len(q) == 1 else [q[0], q[1], q[1], 2, 0] if len(q) == 2 else (q + [2, 0])[:5] if len(q) == 3 else (q + [0])[:5]
            a.append(r[:3] + q)
        a = np.array(a, float); R, o, sc = s.frames[-1]; a[:, :3] = s.pt(a[:, :3]); a[:, 3:6] = np.maximum(a[:, 3:6] * sc, 1e-4)
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a[:, :3], axis=0), axis=1) + 1e-9)]
        n = seg or max(4, min(110, (len(a) - 1) * 9)); x = np.interp(np.linspace(0, len(a) - 1, n + 1), range(len(a)), t) if len(a) > 2 else t
        b = pchip(t, a, x) if len(a) > 2 else a
        T = unit(np.gradient(b[:, :3], axis=0)); U = R @ np.array(up, float); d = np.abs(np.eye(3) @ T.T).max(1); U = np.eye(3)[d.argmin()] if np.abs(T @ U).max() > .97 else U; S = unit(np.cross(U, T)); U = np.cross(T, S)
        st = np.c_[b[:, :3], U, S, b[:, 3:], T]; r = b[:, 3:6].max(1)[:, None] * (1 + np.abs(b[:, 7:8]))
        cap = [c * sc for c in cap] if cap else [b[0, 3:6].min(), b[-1, 3:6].min()]
        r = np.maximum(r, max(cap)); s._add(name, 0, op, k * sc, amp * sc, chain, st, (b[:, :3] - r).min(0), (b[:, :3] + r).max(0), cap)
    def muscle(s, name, pts, r, chain, k=.04, flat=1., tendon=.35, belly=.45, up=(0, 0, 1), op='add'):
        """Spindle along pts; r = peak half thickness, flat = side/front ratio, belly = where the bulge peaks (0..1)."""
        p = np.array(pts, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; t /= t[-1]; x = np.linspace(0, 1, 9)
        q = pchip(t, p, x) if len(p) > 2 else p[0] + (p[1] - p[0]) * x[:, None]
        w = np.where(x < belly, x / belly, (1 - x) / (1 - belly)); w = r * (tendon + (1 - tendon) * np.sin(w * math.pi / 2) ** 1.3)
        s.tube(name, np.c_[q, w * flat, w], chain, k, op, up)
    def blob(s, name, c, r, chain=None, k=.05, op='add', pitch=0, yaw=0, roll=0):
        R, o, sc = s.frames[-1]; c = s.pt(c); ax = (R @ rot(pitch, yaw, roll)).T; r = np.array([r] * 3 if np.isscalar(r) else r, float) * sc
        e = np.sqrt(((ax * r[:, None]) ** 2).sum(0)); s._add(name, 1, op, k * sc, 0, chain, [], c - e, c + e, c=c, ax=ax, rad=r)
    def plate(s, name, poly, c, chain=None, rim=.01, mid=.03, soft=.1, k=.03, op='add', pitch=0, yaw=0, roll=0, bend=0):
        """poly: [(a, b)] in the plate's own plane; default plane is forward (a = +Z) / up (b = +Y), thickness along X."""
        R, o, sc = s.frames[-1]; c = s.pt(c); L = R @ rot(pitch, yaw, roll); ax = np.stack([L[:, 2], L[:, 1], L[:, 0]]); q = np.array(poly, float) * sc
        st = np.zeros((len(q), 17)); st[:, :2] = q; w = c + q @ ax[:2]; e = mid * sc + abs(bend) / sc * (q[:, 0] ** 2).max()
        s._add(name, 2, op, k * sc, 0, chain, st, w.min(0) - e, w.max(0) + e, c=c, ax=ax, rad=(rim * sc, mid * sc, 0), e=soft * sc, bend=bend / sc)
    def snap(s, pts, maxd):
        """Points (current frame) moved onto the surface sculpted so far."""
        R, o, k = s.frames[-1]; T = Sculpt(); T.__dict__.update({**s.__dict__}); T.done(); return (T.project(s.pt(pts), maxd * k, .004, 8)[0] - o) @ R / k
    def line(s, name, pts, amp, width, fade=True, snap=8):
        """Emboss along a curve: amp > 0 ridge / fold, amp < 0 groove. fade: strength runs out towards both ends.
        The points are first snapped onto the current surface (at most snap * width away), so rough positions are enough."""
        if snap: pts = s.snap(pts, snap * width)
        s.tube(name, [list(p) + [width * (max(.02, math.sin(math.pi * (i + .15) / (len(pts) - .7)) ** .6) if fade else 1)] for i, p in enumerate(pts)], None, width, 'line', amp=amp)
    def guide(s, name, pts, r=.05): s.tube(name, [list(p) + [r] for p in pts], None, 0, 'guide')
    # queries
    def done(s):
        s.h = F32(s.head); s.h[:, 7:10] -= 1e-4; s.h[:, 10:13] += 1e-4; s.s = F32(s.st if len(s.st) else np.zeros((1, 17))); return s
    def eval(s, P, chain=None):
        P = F32(P); o = np.empty(len(P), np.float32); _C.eval_field(_f(s.h), _i(len(s.h)), _f(s.s), _f(P), _l(len(P)), _i(-1 if chain is None else s.chains.index(chain)), _f(o)); return o
    def part(s, name, P):
        """(surface distance, axis distance) of the nearest part with this name."""
        P = F32(P); D = A = None
        for i, n in enumerate(s.names):
            if n != name: continue
            d, a = np.empty(len(P), np.float32), np.empty(len(P), np.float32); _C.eval_part(_f(s.h), _i(i), _f(s.s), _f(P), _l(len(P)), _f(d), _f(a))
            D, A = (d, a) if D is None else (np.minimum(D, d), np.minimum(A, a))
        if D is None: raise KeyError('no part named ' + name)
        return D, A
    def project(s, P, maxd, eps=.004, iters=3):
        P = F32(P).copy(); N = np.empty_like(P); _C.project(_f(s.h), _i(len(s.h)), _f(s.s), _f(P), _l(len(P)), _i(iters), _r(eps), _r(maxd), _f(N)); return P, N
    def ao(s, P, N, maxd):
        P, N = F32(P), F32(N); o = np.empty(len(P), np.float32); _C.ao(_f(s.h), _i(len(s.h)), _f(s.s), _f(P), _f(N), _l(len(P)), _r(maxd), _f(o)); return o
    def isosurface(s, h, box=None):
        """Quads of the x >= 0 half at voxel h (sparse blocks, OpenVDB mesher)."""
        import openvdb
        u = s.h[s.h[:, 1] == 0]; lo, hi = (u[:, 7:10].min(0), u[:, 10:13].max(0)) if box is None else map(np.array, box)
        B = 24; a = np.floor(lo / h / B - .5).astype(int); b = np.ceil(hi / h / B + .5).astype(int); a[0] = -1
        I = np.stack(np.meshgrid(*[np.arange(a[j], b[j]) for j in range(3)], indexing='ij'), -1).reshape(-1, 3) * B
        c = s.eval((I + B / 2) * h); r = B * h * .87; g = openvdb.FloatGrid(4 * h)
        for i in I[c < -2 * r]: g.fill(tuple(map(int, i)), tuple(map(int, i + B - 1)), -4 * h, False)
        near = I[np.abs(c) <= 2 * r + .02]; L = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
        for j in range(0, len(near), 100):
            f = np.clip(s.eval(((near[j:j + 100, None] + L) * h).reshape(-1, 3)), -4 * h, 4 * h).reshape(-1, B, B, B)
            for i, v in zip(near[j:j + 100], f): g.copyFromArray(v, ijk=tuple(map(int, i)))
        P, Q = g.convertToQuads(0.); return P * h, Q.astype(np.int64)
    # separate pieces -------------------------------------------------- (V, F, uv metres, aux, mat, bone, uv boost)
    def _piece(s, V, F, uv, aux, mat, bone, boost, N=None, mask=None, once=False): s.extra.append(dict(once=once, V=np.asarray(V, float), F=np.asarray(F), uv=np.asarray(uv, float), aux=np.asarray(aux, float), mat=mat, bone=bone, boost=boost, N=N, mask=mask))
    def horn(s, pts, mat, bone, seg=7, rings=5, up=(0, 1, 0), boost=1., once=False):
        """Curved cone (tooth, claw, horn): pts = rows as in tube(); the last row is the tip. bone name, or 'auto' for field weights. once: not mirrored (midline or one-sided pieces)."""
        T = Sculpt(); T.frames = [s.frames[-1]]; T.tube('x', pts, 'x', up=up, seg=rings); st = np.array(T.st); n = len(st); A = np.linspace(0, 2 * math.pi, seg + 1)
        V, uv, aux = [], [], []; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(st[:, :3], axis=0), axis=1))]; circ = 2 * math.pi * st[0, 9:12].mean()
        for i in range(n):
            for a in A:
                c, d = math.cos(a), math.sin(a); r = st[i, 10] if d > 0 else st[i, 11]; V.append(st[i, :3] + st[i, 6:9] * c * st[i, 9] + st[i, 3:6] * d * r)
                q = .25 + .75 * st[i, 9] / st[0, 9]; uv.append((L[i], (a / 2 / math.pi - .5) * circ * q)); aux.append((L[i] / L[-1], a / 2 / math.pi))
        F = [f for i in range(n - 1) for j in range(seg) for o in [i * (seg + 1) + j] for f in ((o, o + 1, o + seg + 2), (o, o + seg + 2, o + seg + 1))]
        s._piece(V, F, uv, aux, mat, bone, boost, once=once)
    def ball(s, c, r, look, bone, mat=EYE, rings=7, seg=16, bulge=.10, cover=105, boost=3.):
        """Eyeball dome facing `look`, with a corneal bulge. aux = (angle from the axis / 90 deg, azimuth)."""
        R, o, sc = s.frames[-1]; c = s.pt(c); d = unit(R @ np.array(look, float)); x = unit(np.cross((0, 1, 0), d)); y = np.cross(d, x); V, uv, aux = [c + d * r * sc * (1 + bulge)], [(0, 0)], [(0, 0)]
        for i in range(1, rings + 1):
            t = math.radians(cover) * i / rings
            for j in range(seg):
                a = 2 * math.pi * j / seg; e = x * math.cos(a) + y * math.sin(a); q = r * sc * (1 + bulge * math.exp(-(t / .55) ** 4)); V.append(c + (d * math.cos(t) + e * math.sin(t)) * q)
                uv.append((t * r * sc * math.cos(a), t * r * sc * math.sin(a))); aux.append((t / (math.pi / 2), j / seg))
        F = [(0, 1 + j, 1 + (j + 1) % seg) for j in range(seg)] + [f for i in range(rings - 1) for j in range(seg) for a, b in [(1 + i * seg + j, 1 + i * seg + (j + 1) % seg)] for f in ((a, a + seg, b + seg), (a, b + seg, b))]
        s._piece(V, F, uv, aux, mat, bone, boost)
    def sheet(s, G, weights, mat=MEMBRANE, thick=.004, boost=1., mask=None):
        """Thin two-sided membrane from a grid of points G[nu][nv][3]; weights(u01, v01) -> {bone: w}. Both sides share the UVs."""
        G = np.array(G, float); nu, nv = G.shape[:2]; G = s.pt(G.reshape(-1, 3)).reshape(nu, nv, 3); N = unit(np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1)))
        lu = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))]; lv = np.concatenate([np.zeros((nu, 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), axis=1)], 1)
        U, W = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); uv = np.stack([np.repeat(lu[:, None], nv, 1), lv], -1).reshape(-1, 2); aux = np.stack([U, W], -1).reshape(-1, 2)
        F = np.array([f for i in range(nu - 1) for j in range(nv - 1) for a in [i * nv + j] for f in ((a, a + nv, a + nv + 1), (a, a + nv + 1, a + 1))])
        w = [weights(*a) for a in aux]
        for sg in (1, -1): s._piece((G + N * sg * thick / 2).reshape(-1, 3), F if sg > 0 else F[:, ::-1], uv, aux, mat, w, boost, N=(N * sg).reshape(-1, 3), mask=mask)

def feathers(S, cards, lod=None, segs=2, sides=2, bone='auto'):
    """Alpha-cut feather cards. cards = [dict(p root, d direction, n facing, l length, w width, var art variant 0..7, c linear tint at root, c2 tint at tip, curve, N shading normal or None)].
    Variants 0..3 = flight feathers (rachis, barbs, bars; 3 plain), 4..6 = rounded body feathers with a fringed edge, 7 = loose down; cards of one variant share one texture island (UV_LEN x UV_W), so thousands cost no texels. Needs feather_paint(T, d) at the end of paint()."""
    V, N, F, uv, aux, col, at, bn = [], [], [], [], [], [], [], []
    for c in cards:
        p, d, n = np.array(c['p'], float), unit(np.array(c['d'], float)), np.array(c['n'], float); n = unit(n - d * (n @ d)); x = np.cross(n, d); v = c['var']; ul, uw = (1.5, .34) if v < 4 else (.62, .40)
        for sg in (1, -1)[:sides]:
            o = len(V)
            for i in range(segs + 1):
                t = i / segs; q = p + d * c['l'] * t + n * c.get('curve', 0) * c['l'] * t * t; tn = unit(n - d * 2 * c.get('curve', 0) * t)
                for k in (-1, 1):
                    V.append(q + x * k * c['w'] / 2 + n * sg * .002); N.append(unit((np.array(c['N']) if c.get('N') is not None else tn * sg) + x * k * (.12 if c.get('N') is not None else .25))); uv.append((v * 3 + (k + 1) / 2 * uw, t * ul)); aux.append((v + .005 + (k + 1) / 2 * .99, t)); col.append(mix(np.array(c['c'], float), np.array(c.get('c2', c['c']), float), t)); at.append(p); bn.append(c.get('bone'))
            for i in range(segs): a = o + i * 2; F += [(a, a + 2, a + 1), (a + 1, a + 2, a + 3)][::1] if sg > 0 else [(a, a + 1, a + 2), (a + 1, a + 3, a + 2)]
    V, F, N = np.array(V), np.array(F), np.array(N); g = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); assert (g[0] * np.array(cards[0]['n'])).sum() > 0, 'feather faces point the wrong way'
    s = S; s._piece(V, F, uv, aux, FEATHER, bone if bn[0] is None else [{b: 1.} for b in bn], 1., N=N); s.extra[-1].update(at=np.array(at), col=np.array(col), **({} if lod is None else dict(lod=lod)))
def tufts(S, spacing, card, keep, h=.05, seed=1, tries=9):
    """Coat of overlapping tufts: blue-noise points on the sculpt; spacing(P) metres (array); card(p, n, rnd) -> dict for feathers(); keep(P, N) -> bool array."""
    T = Sculpt(); T.__dict__.update({**S.__dict__}); T.done(); P, Q = T.isosurface(h); C = P[Q]; m = C[:, :, 0].min(1) > -h * .5; C = C[m]; A = np.linalg.norm(np.cross(C[:, 2] - C[:, 0], C[:, 3] - C[:, 1]), axis=1); r = np.random.default_rng(seed); n = int(A.sum() / 2 / np.min(spacing(C.mean(1))) ** 2 * tries); i = r.choice(len(C), n, p=A / A.sum()); w = r.dirichlet([1] * 4, n); X = (C[i] * w[:, :, None]).sum(1)
    X, N = T.project(X, h * 2, h * .2, 5); m = keep(X, N) & (X[:, 0] > -.001); X, N = X[m], N[m]; R = spacing(X); got = np.zeros((0, 3)); idx = []
    for j in range(len(X)):
        if len(idx) == 0 or ((got - X[j]) ** 2).sum(1).min() > R[j] ** 2: idx.append(j); got = X[idx]
    out = [card(X[j].astype(float), N[j].astype(float), r) for j in idx]; print(f'  {len(out)} tufts'); return out
def feather_paint(T, d):
    """Paints the shared feather art (grey, tinted per vertex) and the alpha of the cards into d."""
    m = T.mat == FEATHER; d['alpha'] = np.where(m, 0, 1).astype(np.float32); a, v = T.aux[m, 0], T.aux[m, 1]; var = np.clip(np.floor(a), 0, 7); u = (a - var) / .99 * 2 - 1; s = var * 17.3; q = lambda *c: F32(np.stack([np.broadcast_to(x, v.shape) for x in c], 1))
    # flight feather: rachis off centre, barbs sweep to the tip, a few splits in the vane
    rc = np.where(var == 3, 0, -.32) + .05 * np.sin(v * 3 + s); e = u - rc; side = np.where(e > 0, 1 - rc, 1 + rc); x = np.abs(e) / side; bc = v * 1.5 - np.abs(e) * .16; barb = fbm(q(bc * 95, s, x * 1.5), 3); prof = np.minimum(1, np.maximum(0, (v - .05) / .20)) ** .55 * np.sqrt(np.clip(1 - np.clip((v - .80) / .20, 0, 1) ** 2.4, 0, 1)); prof = prof * (.93 + .05 * np.sin(v * 9 + s))
    split = fbm(q(bc * 9, s + 5, 0), 2); al = step(.03, -.03, x - prof * (1 - .55 * np.clip(split - .30, 0, 1) * step(.3, 1, x)) + .05 * barb); al = np.maximum(al, step(.075, .045, np.abs(e)) * (v < .97)); lum = .80 + .22 * barb + .10 * fbm(q(bc * 22, s, x), 2) - .16 * step(.55, 1, x)
    bar = np.sin(v * 2 * math.pi * 3.7 + e * 2.2 + .8 * fbm(q(v * 6, e * 2, s), 2)); lum = lum * np.where(var < 3, 1 - .28 * step(-.3, .8, bar) * step(.12, .3, v), 1); lum = mix(lum, .95, step(.92, .985, v) * .8 * (var < 3)); lum = mix(lum, 1.0, step(.055, .02, np.abs(e)) * .55); hh = .010 * barb + .02 * step(.06, .0, np.abs(e))
    # body feather: ovate, fine barbs that fray at the margin, paler edge on one variant, dark tip on another
    x = np.abs(u); pr = np.clip(v / .34, 0, 1) ** .55 * np.sqrt(np.clip(1 - np.clip((v - .34) / .66, 0, 1) ** 2, 0, 1)); bc = v * 60 - x * 34 + s; k = np.floor(bc); fr = np.abs(bc - k - .5) * 2; h1 = np.modf(np.abs(np.sin(k * 12.9898 + np.sign(u) * 4.1 + s) * 43758.5453))[0]; hair = fbm(q(bc * 1.1, s + np.sign(u), x * 2), 3)
    ln = pr * (1 - (.12 + .55 * step(.25, .75, v)) * h1 ** 1.3); al2 = np.maximum(step(.10, -.02, x - ln * (1 - .30 * fr)), step(.05, -.05, x - pr * mix(.80, .42, step(.3, .8, v)))) * (v > .01); lum2 = .44 + .46 * step(.10, .72, v) + .20 * hair + .16 * (h1 - .5) - .10 * fr * step(.3, .8, x) + .10 * step(.06, .0, x) * (v < .8) + np.where(var == 5, .16 * step(.55, .95, np.maximum(x / np.maximum(pr, .05), v)), 0) - np.where(var == 6, .22 * step(.72, .92, v), 0)
    # down: tapering strands of different length that splay apart
    w = u + .22 * np.sin(v * 2.3 + s) * v; bend = w * (1 - .28 * v) * 11.5 + s + .8 * fbm(q(v * 1.6, w * 2, s), 2); k = np.floor(bend); fr = np.abs(bend - k - .5) * 2; h1 = np.modf(np.abs(np.sin(k * 12.9898 + s) * 43758.5453))[0]; h2 = np.modf(np.abs(np.sin(k * 78.233 + s) * 12345.678))[0]
    t = v / ((.62 + .38 * h1) * np.sqrt(np.clip(1 - .72 * (k + .5 - s) ** 2 / 132, .1, 1))); al3 = step(-.18, .10, 1.4 * np.sqrt(np.clip(1 - t, 0, 1)) - fr) * (t < 1) * step(1.0, .86, x); h3 = fbm(q(bend * 5, v * 2.2, s), 3); down = var == 7; al2 = np.where(down, al3, al2); lum2 = np.where(down, (.62 + .34 * v) * (.86 + .28 * h2) + .30 * h3 - .14 * fr * fr, lum2); hair = np.where(down, h3, hair)
    big = var < 4; al, lum, hh = np.where(big, al, al2), np.where(big, lum, lum2), np.where(big, hh * .5, np.where(down, .008 * hair + .006 * (1 - fr), .0025 * hair + .0012 * (1 - fr)))
    d['alpha'][m] = al; d['color'][m] = np.clip(lum, .05, 1)[:, None] * F32([1, .985, .96]); d['rough'][m] = np.where(big, .58, .78); d['height'][m] = hh; return d
def eyelids(S, E, e, L, brow=1., slit=.46, roll=-8, orbit=1.):
    """Eyeball of radius e at E looking along L, in lids cut by an almond opening, with a brow bulge. Same recipe as the T. rex eye, sized by e. Parts: orbit, lids, brow, almond."""
    E = V3(*E); L = unit(V3(*L)); yaw = math.degrees(math.atan2(L[0], L[2])); S.blob('orbit', E + L * e * .98, V3(1.5, 1.4, .9) * e * orbit, None, e * .9, 'sub', yaw=yaw); S.blob('lids', E, e * 1.13, 'head', e * .62)
    x = unit(np.cross((0, 1, 0), L)); y = np.cross(L, x); g = lambda a, u, v: E + unit(L + x * a * u + y * v) * e
    for q, n in ((.95, .21), (1.25, .25)): S.line('lid_fold', [g(a, q, -.55 * q * math.sqrt(max(0, 1 - a * a)) - .05) for a in np.linspace(-1, 1, 7)], -.10 * e, n * e)
    if brow: S.blob('brow', E + V3(-.21, 1.14, .21) * e, V3(.93, .43 * brow, 1.7) * e, 'head', e * .62, yaw=yaw - 90, roll=6)
    S.blob('almond', E + L * e * 1.15, (e * .84, e * slit, e * .75), None, e * .1, 'sub', yaw=yaw, roll=roll); S.blob('almond', E, e * 1.015, None, e * .05, 'sub'); S.ball(E, e, L, 'head', bulge=.06)
def theropod_leg(S, h, k, a, b, w, toes, tw=.085, claw=1., pad=.055):
    """Muscled bird-like hind leg, the T. rex one made relative: joints hip, knee, ankle, ball; w = thickness (T. rex 1); toes = {bone: [root, mid, tip]}, tw = toe half width (m)."""
    h, k, a, b = (np.array(q, float) for q in (h, k, a, b)); f = (0, 0, 1); F = lambda t, x=0, y=0, z=0: mix(h, k, t) + V3(x, y, z) * w; T = lambda t, x=0, y=0, z=0: mix(k, a, t) + V3(x, y, z) * w; M = lambda t, x=0, y=0, z=0: mix(a, b, t) + V3(x, y, z) * w
    row = lambda p, *r: (*p, *(np.array(r) * w))
    S.tube('thigh', [row(F(0, 0, .14, .03), .26, .54, .58), row(F(.23), .29, .51, .60), row(F(.6), .25, .38, .47), row(F(.9), .19, .25, .30), row(k, .155, .18, .20)], 'leg', .18 * w, up=f, cap=(.25 * w, .1 * w))
    S.muscle('quad', [F(0, .02, .12, .57), F(.34, .07, 0, .515), F(.86, .036, 0, .22)], .25 * w, 'leg', .10 * w, flat=.72, tendon=.45, belly=.4); S.muscle('iliotib', [F(0, .06, .17, 0), F(.27, .19, 0, .05), F(.84, .10, 0, .04)], .24 * w, 'leg', .10 * w, flat=.55, tendon=.4, belly=.45)
    S.muscle('hamstring', [F(0, 0, -.06, -.51), F(.5, .05, 0, -.52), T(0, -.01, -.07, -.36)], .26 * w, 'leg', .11 * w, flat=.65, tendon=.35, belly=.42); S.blob('patella', T(0, .005, .04, .13), V3(.085, .11, .06) * w, 'leg', .09 * w)
    S.tube('shin', [row(k, .15, .17, .20), row(T(.31), .165, .16, .23), row(T(.67), .125, .13, .16), row(a, .112, .12, .13)], 'leg', .08 * w, up=f)
    S.muscle('gastroc', [T(0, -.01, -.01, -.18), T(.366, .01, 0, -.24), T(.74, 0, 0, -.19), T(1, 0, .01, -.13)], .265 * w, 'leg', .08 * w, flat=.78, tendon=.22, belly=.33); S.muscle('tibialis', [T(0, .02, -.09, .06), T(.4, .04, 0, .15), T(.8, .02, 0, .11)], .15 * w, 'leg', .07 * w, flat=.85, tendon=.35, belly=.35)
    S.muscle('peroneal', [T(0, .10, -.13, -.12), T(.475, .13, 0, -.03), T(.9, .09, 0, 0)], .105 * w, 'leg', .06 * w, flat=.7, tendon=.3)
    S.tube('achilles', [row(T(.67, -.016, 0, -.25), .045), row(M(0, 0, .08, -.15), .042), row(M(0, 0, -.08, -.14), .055), row(M(.5, 0, 0, -.15), .045)], 'leg', .07 * w)
    for x in (.09, -.10): S.blob('malleolus', M(0, x, .01, .02), V3(.05, .08, .08) * w, 'leg', .06 * w)
    S.tube('metatarsus', [row(a, .118, .125, .135), row(M(.33), .118, .108, .11), row(M(.69), .135, .105, .115), row(b, .165, .115, .14)], 'leg', .07 * w, up=f)
    for x in (-.06, 0, .06): S.tube('ext_tendon', [row(M(.14, x * .5, 0, .12), .016), row(M(.6, x, 0, .115), .018), row(M(1, x * 2, .07, .125), .018)], 'leg', .045 * w)
    S.blob('heel', (b[0], b[1] * .55, b[2] - .05 * w), (.17 * w, b[1] * .55, .19 * w), 'leg', .08 * w)
    for n, p in toes.items():
        p = np.array(p, float); d = unit(p[2] - p[0]); q = tw * (1.06 if n == 'toe3' else .94); v = q / .085; toe = [(*p[0], q * 1.1, .085 * v, p[0][1] * .52), (*mix(p[0], p[1], .5), q * .95, .075 * v, mix(p[0], p[1], .5)[1] * .6), (*p[1], q * .95, .065 * v, p[1][1] * .66), (*mix(p[1], p[2], .6), q * .82, .055 * v, mix(p[1], p[2], .6)[1] * .6), (*p[2], q * .70, .055 * v, p[2][1] * .55)]; S.tube(n, toe, n, .035 * v)
        for t in (.30, .62, .95): c = mix(p[0], p[2], t); S.blob('pad', (c[0], pad * v, c[2]), (q * .92, pad * v * 1.02, .085 * v), n, .03 * v, yaw=math.degrees(math.atan2(d[0], d[2])))
        for t in (.42, .74): c = mix(p[0], p[2], t); g = np.cross(d, (0, 1, 0)); S.line('knuckle', [c + g * q * s + (0, (.075 - .03 * abs(s)) * v, 0) for s in (-.9, 0, .9)], -.010 * v, .014 * v)
        if not claw: continue
        c = p[2]; r = v * claw; S.horn([(*(c - d * .03 * r + (0, .004, 0)), .042 * r, .040 * r, .034 * r), (*(c + d * .07 * r + (0, .006 * r, 0)), .036 * r, .034 * r, .026 * r), (*(c + d * .14 * r + (0, -.025 * r, 0)), .022 * r, .022 * r, .014 * r), (*(c + d * .195 * r + (0, -min(.078 * r, c[1] - .012), 0)), .003, .003, .003)], CLAW, n + 'b_l', seg=10, rings=7)

# ---------------------------------------------------------------- rig
class Rig:
    def __init__(s): s.names, s.parent, s.pos, s.chains, s.softs = [], {}, {}, {}, []
    def bone(s, name, parent, head): s.names.append(name); s.parent[name] = parent; s.pos[name] = np.array(head, float)
    def chain(s, name, bones, end0, end1, soft=.06, blend=.35):
        """bones ordered from end0 to end1. soft: metres of cross-fade with neighbouring chains; blend: joint softness as a share of bone length."""
        s.chains[name] = (bones, np.array(end0, float), np.array(end1, float), soft, blend)
    def soft(s, bone, c, r, strength=.6, only=None): s.softs.append((bone, np.array(c, float), np.array([r] * 3 if np.isscalar(r) else r, float), strength, only))
    def finish(s):
        """Mirror `_l` bones to `_r`, parents before children."""
        for n in list(s.names):
            if n.endswith('_l'):
                p = s.parent[n]; s.bone(n[:-2] + '_r', p[:-2] + '_r' if p.endswith('_l') else p, s.pos[n] * (-1, 1, 1))
        out = []
        while len(out) < len(s.names): out += [n for n in s.names if n not in out and (s.parent[n] is None or s.parent[n] in out)]
        s.names = out; return s
    def weights(s, S, P):
        """(n, bones) weights for points of the left half: chains share by field distance, bones in a chain by joint planes."""
        n = len(P); W = np.zeros((n, len(s.names)), np.float32); D = {c: S.eval(P, c) for c in s.chains}; dm = np.min(list(D.values()), 0)
        for c, (bones, e0, e1, soft, blend) in s.chains.items():
            wc = np.exp(-np.minimum((D[c] - dm) / soft, 30)); wc[wc < .02] = 0
            J = [s.pos[b] if s.parent[b] == a else s.pos[a] for a, b in zip(bones, bones[1:])]; X = [e0, *J, e1]; g = np.ones(n, np.float32)
            for i, b in enumerate(bones):
                if i < len(J):
                    d0, d1 = J[i] - X[i], X[i + 2] - J[i]; l = min(np.linalg.norm(d0), np.linalg.norm(d1)); T = unit(unit(d0) + unit(d1)); nxt = np.minimum(g, step(-l * blend, l * blend, ((P - J[i]) @ T).astype(np.float32)))
                else: nxt = 0
                W[:, s.names.index(b)] += wc * (g - nxt); g = nxt
        W /= W.sum(1, keepdims=True) + 1e-9
        for b, c, r, k, only in s.softs:
            q = P * (1, 1, 1) - c; f = k * step(1, 0, np.sqrt(((q / r) ** 2).sum(1))).astype(np.float32)
            if only: f = f * W[:, [s.names.index(x) for x in only]].sum(1)
            W *= 1 - f[:, None]; W[:, s.names.index(b)] += f
        return W

# ---------------------------------------------------------------- low poly, UV
def weld(P, Q):
    keep = np.unique(Q); m = np.full(len(P), -1); m[keep] = np.arange(len(keep)); return P[keep], m[Q]
def _decimated(S, K, h, tris, dense, factor=1., base=.15, keep_dense=False):
    """Left half at voxel h -> planar cut at x = 0 -> weighted collapse to `tris`/2 -> vertices back on the exact surface."""
    import bpy, bmesh
    P, Q = S.isosurface(h)
    if getattr(S, 'hide', None): P, Q = weld(P, Q[~S.hide(P[Q].mean(1))])                 # faces nobody can see (tack against the skin)
    me = bpy.data.meshes.new('d'); me.from_pydata(P.tolist(), [], Q.tolist())
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=h * .2, plane_co=(0, 0, 0), plane_no=(-1, 0, 0), clear_outer=True)
    seen, best = set(), []                                                              # keep the biggest shell only
    for f in bm.faces:
        if f.index in seen: continue
        st, comp = [f], []; seen.add(f.index)
        while st:
            a = st.pop(); comp.append(a)
            for e in a.edges:
                for g in e.link_faces:
                    if g.index not in seen: seen.add(g.index); st.append(g)
        if getattr(S, 'shells', False): best = best + comp if len(comp) > 200 else best      # several separate bodies (tack and hands)
        elif len(comp) > len(best): best = comp
    keep = set(best); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keep], context='FACES'); bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(ob)
    X = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', X); X = X.reshape(-1, 3)
    w = np.full(len(X), base)
    for c, r, k in dense: w = np.maximum(w, k * step(1.25, .75, np.linalg.norm((X - c) / r, axis=1)))
    if keep_dense: w = 1 - w                                                            # Blender keeps low weights; without this the DENSE areas get FEWER triangles
    vg = ob.vertex_groups.new(name='w')
    for i, v in enumerate(np.round(w, 2)): vg.add([i], float(v), 'REPLACE')
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / 2 / len(me.polygons)); m.vertex_group = 'w'; m.vertex_group_factor = factor; m.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = np.empty(len(ev.vertices) * 3, np.float32); ev.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    F = np.empty(len(ev.loops), np.int32); ev.loops.foreach_get('vertex_index', F); F = F.reshape(-1, 3).astype(np.int64)
    E = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); u, c = np.unique(E, axis=0, return_counts=True); mid = np.unique(u[c == 1]); mid = mid[V[mid, 0] < h]
    V0 = V; V, N = S.project(V, h * 1.5, eps=h * .3)
    for it in range(40):                                                                # undo the snap where it folded a triangle (webs between toes, lips), then relax
        n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); bad = (n * N[F].sum(1)).sum(1) < 0
        if not bad.any(): break
        i = np.unique(F[bad])
        if it < 3: V[i] = V0[i]; continue
        s, c = np.zeros((len(V), 3)), np.zeros(len(V)); [(np.add.at(s, F[:, a], V[F[:, b]]), np.add.at(c, F[:, a], 1)) for a in range(3) for b in range(3) if a != b]; V[i] = V[i] * .4 + (s / np.maximum(c, 1)[:, None])[i] * .6; V[np.intersect1d(i, mid), 0] = 0
    print(f'  {bad.sum()} folded faces left', np.round(V[F[bad]].mean(1), 2).tolist()[:6]); V[mid, 0] = 0; N[mid, 0] = 0; V[:, 0] = np.maximum(V[:, 0], 0); N = unit(N); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); assert (fn * N[F[:, 0]]).sum() > 0, 'faces point inwards'
    bpy.data.objects.remove(ob); return V, F, N, mid
def _unwrap(V, F, lab, cut, tube):
    import bpy, bmesh
    me = bpy.data.meshes.new('u'); me.from_pydata(V.tolist(), [], F.tolist()); bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    for e in bm.edges:
        f = [x.index for x in e.link_faces]
        e.seam = bool(len(f) == 2 and (lab[f[0]] != lab[f[1]] or (lab[f[0]] < len(tube) and tube[lab[f[0]]]) and cut[f[0], 0] > 0 and cut[f[1], 0] > 0 and (cut[f[0], 1] > 0) != (cut[f[1], 1] > 0)))
    bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('u', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True); me.uv_layers.new(name='uv')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    try: bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', fill_holes=True, iterations=60, margin=0)
    except TypeError: bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0)
    bpy.ops.object.mode_set(mode='OBJECT'); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2).astype(float); bpy.data.objects.remove(ob); return uv
def _smooth_labels(F, nv, lab, it=6):
    """Majority vote over the face neighbourhood removes speckle in the UV regions."""
    k = lab.max() + 1
    for _ in range(it):
        c = np.zeros((nv, k)); [np.add.at(c, (F[:, j], lab), 1) for j in range(3)]; s = c[F].sum(1); s[np.arange(len(F)), lab] += 2; lab = s.argmax(1)
    return lab
def lowpoly(S, K, sp, lod):
    """Everything the bake and export need for one LOD of the left half."""
    import bpy, bmesh
    tris = getattr(sp, 'TRIS', (20000, 4500))[lod]; h = (getattr(sp, 'VOXEL', .016), getattr(sp, 'VOXEL1', .02))[lod]
    ex = [e for e in S.extra if e.get('lod', lod) == lod and (lod == 0 or e['mat'] != TOOTH or e.get('keep'))]; nx = sum(len(e['F']) * (1 if e.get('once') else 2) for e in ex)
    V, F, N, mid = _decimated(S, K, h, max(tris - nx, tris * getattr(sp, 'BODY_MIN', .6)), [(np.array(c), np.array(r), k) for c, r, k in getattr(sp, 'DENSE', [])], getattr(sp, 'DENSE_FACTOR', 1.), getattr(sp, 'DENSE_BASE', .15), getattr(sp, 'KEEP_DENSE', False))
    W = K.weights(S, V); C = V[F].mean(1); fw = K.weights(S, C); mouth = np.zeros(len(F), bool)
    if 'mouth' in S.names: d, _ = S.part('mouth', C); mouth = d < h * .4
    regs = getattr(sp, 'UV'); R = np.stack([fw[:, [K.names.index(b) for b in r[1]]].sum(1) for r in regs], 1); lab = R.argmax(1); lab[mouth] = len(regs); lab = _smooth_labels(F, len(V), lab)
    # seams: region borders + one cut line along each closed tube, on the side given by cut_dir
    cut = np.zeros((len(F), 2))
    for i, r in enumerate(regs):
        if r[2] is None: continue
        m = lab == i
        if not m.any(): continue
        b = [K.pos[x] for x in r[1]]; ends = [e for c in K.chains.values() if c[0][0] in r[1] or c[0][-1] in r[1] for e in (c[1], c[2])]; q = C[m] - C[m].mean(0)
        ax = unit(np.linalg.svd(q[:: max(1, len(q) // 2000)], full_matrices=False)[2][0]); line = np.array(r[4], float) if len(r) > 4 else None
        o = C[m].mean(0) + (q @ ax)[:, None] * ax if line is None else _nearest(line, C[m]); d = np.array(r[2], float); d = unit(d - ax * (d @ ax)); e = np.cross(ax, d); v = C[m] - o; cut[m] = np.c_[v @ d, v @ e]
    uv = _unwrap(V, F, lab, cut, [r[2] is not None for r in regs])
    nrm = unit(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])); side = np.abs(nrm).argmax(1); side = side * 2 + (nrm[np.arange(len(F)), side] > 0)
    for _ in range(3):                                                                  # patches that came out badly stretched are cut out and box-projected by facing
        e1, e2 = V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]; x = unit(e1); y = unit(e2 - x * (e2 * x).sum(1, keepdims=True)); A = np.stack([np.stack([(e1 * x).sum(1), (e2 * x).sum(1)], 1), np.stack([(e1 * y).sum(1), (e2 * y).sum(1)], 1)], 1) + np.eye(2) * 1e-9
        B = np.stack([uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]], 2); sv = np.linalg.svd(B @ np.linalg.inv(A), compute_uv=False); bad = (sv[:, 0] / (sv[:, 1] + 1e-9) > 2.4) | (sv[:, 0] < 1e-6); print(f'  uv: {bad.mean():.1%} of faces stretched over 2.4:1')
        if bad.mean() < .004 or _ == 2: break
        for _ in range(3): v = np.zeros(len(V), bool); v[F[bad]] = True; bad = v[F].any(1)
        lab = _smooth_labels(F, len(V), np.where(bad & (lab < 100), 100 + lab * 6 + side, lab), 2); uv = _unwrap(V, F, lab, cut, [r[2] is not None for r in regs])
    i = np.flatnonzero(bad); flat = np.stack([np.zeros((len(F), 2)), np.stack([(e1 * x).sum(1), 0 * x[:, 0]], 1), np.stack([(e2 * x).sum(1), (e2 * y).sum(1)], 1)], 1); uv[i] = flat[i] + np.c_[np.zeros(len(i)), 10 + 20 * np.arange(len(i))][:, None]   # the last few: one flat triangle each
    lab = np.where(lab < 100, lab, (lab - 100) // 6)
    # true-size islands, then the separate pieces, then one packing pass
    isl = _islands(F, uv); scale = np.array([r[3] if len(r) > 3 else 1. for r in regs] + [.7])
    a3 = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; a2 = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0])
    for i in range(isl.max() + 1): m = isl == i; uv[m] = uv[m] * math.sqrt(a3[m].sum() / (a2[m].sum() + 1e-12)) * scale[np.bincount(lab[m]).argmax()] + (0, i * 50)
    Co = [np.ones((len(V), 3))]; mat = np.where(lab == len(regs), MOUTH, SKIN).astype(np.int32); aux = np.zeros((len(V), 2)); eid = np.full(len(F), -1); base = isl.max() + 1; Vs, Fs, Ns, Ws, UV, Ms, Au, Ei, Mk = [V], [F], [N], [W], [uv], [mat], [aux], [eid], [np.ones(len(V))]; n = len(V); last = None
    for j, e in enumerate(ex):
        v = F32(e['V']); f = e['F']; t = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); nn = np.zeros_like(v); key = np.unique(np.round(v, 5), axis=0, return_inverse=True)[1].ravel(); acc = np.zeros((key.max() + 1, 3)); [np.add.at(acc, key[f[:, i]], t) for i in range(3)]
        nn = unit(acc[key]) if e['N'] is None else e['N']; w = np.zeros((len(v), len(K.names)), np.float32)
        if isinstance(e['bone'], str) and e['bone'] == 'auto': w = K.weights(S, v if 'at' not in e else e['at'])
        elif isinstance(e['bone'], str): w[:, K.names.index(e['bone'])] = 1
        else:
            for i, d in enumerate(e['bone']):
                for b, x in d.items(): w[i, K.names.index(b)] = x
        two = last is not None and e['mat'] == MEMBRANE and np.array_equal(e['uv'], last)       # back side of a sheet reuses the island
        base += not two; last = e['uv']; Vs.append(v); Fs.append(f + n); n += len(v); Ns.append(nn); Ws.append(w); UV.append(e['uv'][f] * e['boost'] + (0, base * 50)); Ms.append(np.full(len(f), e['mat'])); Au.append(e['aux']); Ei.append(np.full(len(f), j)); Mk.append(np.ones(len(v)) if e['mask'] is None else e['mask']); Co.append(e.get('col', np.ones((len(v), 3))))
    V, F, N, W, uv, mat, aux, eid = map(np.concatenate, (Vs, Fs, Ns, Ws, UV, Ms, Au, Ei)); uv = _pack(uv, F, 2048 if lod == 0 else 512)
    # split vertices by UV, tangents
    key = np.c_[F.reshape(-1), np.round(uv.reshape(-1, 2) * 65535)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); src = F.reshape(-1)[first]; F = inv.reshape(-1, 3)
    V, N, W, aux, tc = V[src], N[src], W[src], aux[src], uv.reshape(-1, 2)[first]; e1, e2 = V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]; u1, u2 = tc[F[:, 1]] - tc[F[:, 0]], tc[F[:, 2]] - tc[F[:, 0]]; det = u1[:, 0] * u2[:, 1] - u2[:, 0] * u1[:, 1]
    ok = np.abs(det) > 1e-14; dv = np.where(ok, det, 1)[:, None]; t = (e1 * u2[:, 1:] - e2 * u1[:, 1:]) / dv * ok[:, None]; b = (e2 * u1[:, :1] - e1 * u2[:, :1]) / dv * ok[:, None]; a = np.linalg.norm(np.cross(e1, e2), axis=1)[:, None]; T, Bt = np.zeros_like(V, dtype=float), np.zeros_like(V, dtype=float)
    for i in range(3): np.add.at(T, F[:, i], unit(t) * a); np.add.at(Bt, F[:, i], unit(b) * a)
    T = unit(T - N * (T * N).sum(1, keepdims=True) + 1e-9); sg = np.where((np.cross(N, T) * Bt).sum(1) < 0, -1., 1.)
    print(f'lod{lod}: {len(F) * 2} tris, {len(V) * 2} verts, {isl.max() + 1} body islands'); return dict(V=F32(V), F=F, N=F32(N), W=W, uv=F32(tc), T=F32(np.c_[T, sg]), mat=mat, aux=F32(aux), eid=eid, **(dict(col=F32(np.concatenate(Co)[src])) if any('col' in e for e in ex) else {}), once=np.array([i >= 0 and ex[i].get('once', False) for i in eid]))
def _nearest(L, P):
    best = np.full(len(P), 1e9); out = np.zeros_like(P, dtype=float)
    for a, b in zip(L, L[1:]):
        d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1)[:, None]; q = a + t * d; r = ((P - q) ** 2).sum(1); m = r < best; best[m] = r[m]; out[m] = q[m]
    return out
def _islands(F, uv):
    k = np.unique(np.c_[F.reshape(-1), np.round(uv.reshape(-1, 2) * 1e5)].astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1, 3); lab = np.arange(k.max() + 1)
    while True:
        m = lab[k].min(1); new = lab.copy(); np.minimum.at(new, k.reshape(-1), np.repeat(m, 3)); new = new[new]
        if (new == lab).all(): break
        lab = new
    return np.unique(lab[k[:, 0]], return_inverse=True)[1]
def _pack(uv, F, res):
    import bpy
    me = bpy.data.meshes.new('p'); n = len(uv); xyz = np.c_[uv.reshape(-1, 2), np.zeros(n * 3)]; _, first, inv = np.unique(np.c_[F.reshape(-1), np.round(uv.reshape(-1, 2) * 1e4)].astype(np.int64), axis=0, return_index=True, return_inverse=True)
    # shared-UV back sides: pack each distinct UV triangle set once, then copy
    k = np.round(np.sort(uv.reshape(n, 3, 2), 1) * 1e4).astype(np.int64).reshape(n, -1); _, uf, ui = np.unique(k, axis=0, return_index=True, return_inverse=True); ui = ui.ravel()
    if len(uf) == n: uf, ui = np.arange(n), np.arange(n)
    me.from_pydata(xyz[first].tolist(), [], inv.reshape(-1, 3)[uf].tolist()); ob = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True); L = me.uv_layers.new(name='uv')
    L.data.foreach_set('uv', F32(uv[uf]).ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=3.5 / res, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    o = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', o); o = o.reshape(-1, 3, 2).astype(float); bpy.data.objects.remove(ob); out = np.empty_like(uv)
    for c in range(3):                                                                  # match corners by their old uv
        d = np.abs(uv[uf][ui] - uv[:, c:c + 1]).sum(2).argmin(1); out[:, c] = o[ui, d]
    return out

# ---------------------------------------------------------------- texels and paint
class Texels:
    """All covered texels of one LOD's UV layout, with positions snapped onto the exact sculpt."""
    def __init__(T, S, K, M, res, push=.03, eps=.003):
        T.S, T.K, T.M, T.res = S, K, M, res; F = M['F']; uv = M['uv'][F]; nt = len(F); bary = np.tile(np.eye(3, dtype=np.float32), (nt, 1, 1)); img = np.zeros((res * res, 3), np.float32); tri = np.zeros(res * res, np.int32)
        _C.raster(_f(F32(uv)), _f(F32(bary)), _l(nt), _i(3), _i(res), _f(img), _f(tri)); T.idx = np.flatnonzero(tri >= 0); T.tri = tri[T.idx]; T.b = img[T.idx]; T.mat = M['mat'][T.tri]
        T.Pl = T.lerp(M['V']); T.N = unit(T.lerp(M['N'])); T.aux = T.lerp(M['aux']); T.P = T.Pl.copy(); T.skin = (T.mat == SKIN) | (T.mat == MOUTH); T.skin &= M['eid'][T.tri] < 0
        Nl = T.N.copy(); T.P[T.skin], T.N[T.skin] = S.project(T.Pl[T.skin], push, eps); T.W = M['W']; T.eps = eps
        w = step(.0, .4, (T.N * Nl).sum(1))[:, None]; T.N = unit(T.N * w + Nl * (1 - w) + Nl * 1e-4); bad = w[:, 0] < .5; T.P[bad] = T.Pl[bad]   # texel landed on the opposite wall of a narrow gap (toe webs, lips): keep the mesh there
    def lerp(T, A):
        A = F32(A); f = T.M['F'][T.tri]; b = T.b; return sum((A[f[:, k]] * (b[:, k:k + 1] if A.ndim > 1 else b[:, k]) for k in range(3)))
    @property
    def up(T): return T.N[:, 1]
    @property
    def joint(T):
        """0 inside a bone's region, towards 1 where two bones share the skin: where wrinkles belong."""
        return np.clip(2 * (1 - T.lerp((T.W ** 2).sum(1))), 0, 1)
    def region(T, *bones):
        n = T.K.names; return T.lerp(T.W[:, [i for i, x in enumerate(n) if any(x == b or x == b + '_l' or (b[-1] == '*' and x.startswith(b[:-1])) for b in bones)]].sum(1))
    def dist(T, name, axis=True): return T.S.part(name, T.P)[1 if axis else 0]
    def curv(T, r):
        """Mean curvature seen at radius r, about -1 (crease) .. 1 (ridge)."""
        o = np.zeros(len(T.P), np.float32); P = T.P[T.skin]
        for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)): o[T.skin] += T.S.eval(P + F32(d) * r)
        return np.clip(o / 6 / r * 4, -1, 1)
    def noise(T, freq, oct=4, gain=.5, ridged=False, seed=0, stretch=(1, 1, 1)): return fbm(T.P * F32(stretch) * freq + seed * 13.7, oct, gain, ridged)
    def cells(T, size, jitter=.85, warp=0.):
        """Scale pattern: (dome 0..1, edge distance / size, random id)."""
        q = T.P / size
        if warp: q = q + np.stack([fbm(T.P / size * .35 + s, 2) for s in (0, 31, 67)], 1) * warp
        f, e, i = voronoi(q, jitter); return np.clip(1 - f * f * 1.4, 0, 1), e, i
    def wrinkles(T, freq, aspect=5, oct=3, seed=0, around=True):
        """Ridged creases that run around the limb / neck / tail (each bone uses its own axis). 0 flat .. 1 deep crease."""
        K = T.K; out = np.zeros(len(T.P), np.float32)
        for i, b in enumerate(K.names):
            w = T.lerp(T.W[:, i]); m = w > .02
            if not m.any(): continue
            c = [x for x in K.names if K.parent[x] == b]; p = K.parent[b]; ax = np.mean([K.pos[x] for x in c], 0) - K.pos[b] if c else K.pos[b] - K.pos[p] if p else V3(0, 0, 1)
            if np.linalg.norm(ax) < 1e-4: ax = V3(0, 0, 1)
            ax = F32(unit(ax)); q = T.P[m] - F32(K.pos[b]); a = (q @ ax)[:, None] * ax; hi, lo = (a, q - a) if around else (q - a, a)
            out[m] += w[m] * np.clip(fbm((hi + lo / aspect) * freq + i * 3.1 + seed * 7.7, oct, .5, True), 0, 1)
        return out
    def bake_ao(T, near=.12, far=.9):
        """AO on a quarter of the texels, then smoothed back to full resolution."""
        r = T.res; pick = (T.idx % r % 2 == 0) & (T.idx // r % 2 == 0); g = np.zeros((r // 2) ** 2 * 1, np.float32); t = np.full((r // 2) ** 2, -1, np.int32); q = T.idx[pick]; q = q // r // 2 * (r // 2) + q % r // 2
        P, N = T.P[pick] + T.N[pick] * near * .04, T.N[pick]; a = T.S.ao(P, N, near) * .5 + .5; a = a * T.S.ao(P, N, far); g[q] = a; t[q] = 0; _C.dilate(_f(g), _f(t), _i(r // 2), _i(1), _i(3)); g = g.reshape(r // 2, -1)
        y, x = (T.idx // r) / 2, (T.idx % r) / 2; y0, x0 = y.astype(int), x.astype(int); y1, x1 = np.minimum(y0 + 1, r // 2 - 1), np.minimum(x0 + 1, r // 2 - 1); fy, fx = F32(y - y0), F32(x - x0)
        T.ao = (g[y0, x0] * (1 - fx) + g[y0, x1] * fx) * (1 - fy) + (g[y1, x0] * (1 - fx) + g[y1, x1] * fx) * fy; return T.ao
    def image(T, A, pad=10):
        A = F32(A); A = A.reshape(len(A), -1); c = A.shape[1]; g = np.zeros((T.res * T.res, c), np.float32); t = np.full(T.res * T.res, -1, np.int32); g[T.idx] = A; t[T.idx] = 0; _C.dilate(_f(g), _f(t), _i(T.res), _i(c), _i(pad)); return g.reshape(T.res, T.res, c)
    def normal(T, h):
        """Tangent-space normal of the sculpt plus a height field (metres), as stored colour 0..1."""
        H, P = T.image(h, 2)[..., 0], T.image(T.P, 2); r = T.res; y, x = T.idx // r, T.idx % r; o = []
        for dy, dx in ((0, 1), (1, 0)):
            a, b = (np.minimum(y + dy, r - 1), np.minimum(x + dx, r - 1)), (np.maximum(y - dy, 0), np.maximum(x - dx, 0)); o += [H[a] - H[b], P[a] - P[b]]
        hu, Pu, hv, Pv = o; n = T.N; g = np.cross(Pv, n) * hu[:, None] + np.cross(n, Pu) * hv[:, None]; d = (n * np.cross(Pu, Pv)).sum(1); g /= np.where(np.abs(d) < 1e-12, 1e9, d)[:, None]
        l = np.linalg.norm(g, axis=1, keepdims=True); g *= np.minimum(1, 1.6 / (l + 1e-9)); n = unit(n - g); N = unit(T.lerp(T.M['N'])); t4 = T.lerp(T.M['T']); t = unit(t4[:, :3]); s = np.sign(T.M['T'][T.M['F'][T.tri][:, 0], 3])[:, None]; B = np.cross(N, t) * s
        A = np.stack([t, B, N], 2); v = np.linalg.solve(A + np.eye(3, dtype=np.float32) * 1e-5, n[..., None])[..., 0]; v[:, 2] = np.maximum(v[:, 2], .05); return unit(v) * .5 + .5

def skin(T, back, flank, belly, pattern=None, pattern_color=None, scale=.03, amp=1., wrinkle=1., feature=.5, mud='#5a4836', mud_height=.5, crack=.3,
         mouth_color='#9c4f4a', claw=('#2a2320', '#7d6f5c'), tooth=('#e6dcc0', '#8a6a3c'), iris=('#b8781f', '#4a2408'), pupil=.22, slit=0., rough=.62, mouth_edge=.012, grain=.45, form=.30):
    """Reptile skin for every material id. pattern: (n,) 0..1. Colours '#rrggbb' or (n,3) arrays in sRGB. Edit the returned dict afterwards for species marks.
    grain: how much single scales, dirt and blotches change the colour (1 = heavy; relief comes from the normal map, too much grain reads as bark from ten metres away). form: muscles lighter, hollows between them darker."""
    C = lambda c: rgb(c) if isinstance(c, str) else c; n = len(T.P); up = T.up; warp = T.noise(1.3 / (scale * 30), 4); fine = T.noise(3 / scale, 3)
    # height ---------------------------------------------------------
    d1, e1, i1 = T.cells(scale, warp=.5); d2, e2, i2 = T.cells(scale * 1.8, warp=.4); d0, e0, i0 = T.cells(scale * .55, warp=.3); joint = T.joint
    big = step(.05, .35, up * .45 + T.noise(.9 / (scale * 25), 3, seed=2)); small = np.maximum(step(.3, .9, joint), step(-.35, -.8, up)); dome = lambda d, e: step(0, .16, e) * (.55 + .45 * d)
    s1, s2, s0 = dome(d1, e1), dome(d2, e2), dome(d0, e0); sc = mix(mix(s1, s2 * 1.5, big), s0 * .6, small); cid = mix(mix(i1, i2, big), i0, small)
    fd, fe, fi = T.cells(scale * 3.6, 1., .3); feat = step(.45, .8, fd) * (fi > 1 - .30 * feature) * step(-.3, .2, up); sc = np.maximum(sc, feat * 2.2)
    wr = T.wrinkles(.55 / scale / 6, 5) ** 2; wr2 = T.wrinkles(1.6 / scale / 6, 3, seed=3) ** 2; fold = wr * (.25 + 1.2 * joint) + wr2 * (.2 + .5 * joint)
    _, ce, _ = T.cells(scale * 4.2, 1., .8); net = 1 - step(0, .07, ce); rough_noise = T.noise(.5 / scale, 3)
    h = amp * scale * (.17 * sc + .02 * fine + .10 * rough_noise) - wrinkle * scale * .55 * fold - crack * scale * .10 * net
    # colour ---------------------------------------------------------
    shade = up + warp * .55; col = mix(mix(np.tile(C(belly), (n, 1)) if isinstance(belly, str) else belly, C(flank), step(-.65, .0, shade)), C(back), step(.15, .85, shade))
    if pattern is not None: col = mix(col, C(pattern_color) if pattern_color is not None else C(back) * .5, np.clip(pattern, 0, 1))
    patch = T.noise(.35 / (scale * 6), 4, seed=5); col = col * (1 + grain * (.34 * patch + .26 * (cid - .5) + .10 * fine))[:, None]; hue = T.noise(.12 / (scale * 6), 3, seed=9); col = col * (1 + hue[:, None] * F32([.10, .0, -.12]))
    cav = np.clip(1 - sc, 0, 1); c1, c2 = T.curv(scale * 1.2), T.curv(scale * 5); T.c1, T.c2 = c1, c2
    dirt = np.clip(.45 * cav + .75 * np.clip(fold, 0, 1) + .6 * crack * net + .6 * np.clip(-c1, 0, 1) + .35 * np.clip(-c2, 0, 1), 0, 1); col = col * (1 - (.20 + .42 * grain) * dirt)[:, None]; T.form = np.clip(1.2 * (2.6 * c2 - T.curv(scale * 13)), -1, 1); col = col * (1 + form * T.form)[:, None]; wear = np.clip(c1 * .5 + c2 * .4 + feat * .12, 0, 1); col = mix(col, col * 1.22 + .035, wear * .55)
    rg = rough + .16 * cav + .12 * fold - .10 * wear + .08 * rough_noise
    y = T.P[:, 1]; m = step(1, .1, y / mud_height + T.noise(2.5 / mud_height, 4, seed=4) * .9) * .85 if mud_height else np.zeros(n, np.float32); col = mix(col, C(mud) * (1 + .3 * rough_noise)[:, None], m); rg = mix(rg, .88, m); h = h + m * scale * .12 * T.noise(1.5 / scale, 3, seed=6)
    # mouth lining ---------------------------------------------------
    if 'mouth' in T.S.names:
        T.mouth = w = np.where(T.skin, step(mouth_edge, mouth_edge * .25, T.dist('mouth', False)), 0)   # the cavity's own volume: walls, gums, tongue
        wet = C(mouth_color) * (.8 + .35 * T.noise(9, 4) + .12 * T.noise(60, 2))[:, None]; deep = np.clip(T.ao, 0, 1)
        col = mix(col, wet * (.55 + .5 * deep)[:, None], w); rg = mix(rg, .40 + .15 * T.noise(30, 2), w); h = mix(h, .004 * T.noise(22, 3, ridged=True), w)
    m = T.mat == MOUTH; m &= T.M['eid'][T.tri] >= 0; col[m] = C(mouth_color) * (.95 + .4 * T.noise(12, 3)[m])[:, None]; rg[m] = .26; h[m] = .0015 * T.noise(120, 2)[m]
    # keratin, enamel, eye -------------------------------------------
    a, b = T.aux[:, 0], T.aux[:, 1]; ang = np.stack([np.cos(b * 2 * math.pi), np.sin(b * 2 * math.pi)], 1)
    m = T.mat == CLAW; g = fbm(np.c_[ang * 6, a * 1.2][m], 3); col[m] = mix(np.tile(C(claw[0]), (m.sum(), 1)), C(claw[1]), step(.25, 1, a[m] + g * .4)) * (1 + .5 * g)[:, None] * (.55 + .45 * step(0, .15, a[m]))[:, None]; rg[m] = .42 + .25 * g; h[m] = g * .003
    m = T.mat == TOOTH; g = fbm(np.c_[ang * 4, a * 2][m], 3); col[m] = mix(np.tile(C(tooth[1]), (m.sum(), 1)), C(tooth[0]), step(0, .6, a[m] + g * .35)) * (1 + .2 * g)[:, None]; rg[m] = .24 + .1 * np.abs(g); h[m] = g * .0006
    m = T.mat == EYE; lidded = step(.75, .1, T.N[m, 1]) * .75 + .25; r, th = a[m], b[m]; fib = fbm(np.c_[ang[m] * 7, r * 2.5], 4); x = np.sin(th * 2 * math.pi) ** 2; pr = pupil * (1 - slit * (1 - x)); irr = .56
    e = mix(np.tile(C(iris[0]), (m.sum(), 1)), C(iris[1]), np.clip(step(pr, irr, r) * .75 + fib * .9, 0, 1)); e = e * (1 - .85 * step(irr - .1, irr, r))[:, None]; e = mix(e, F32([.012, .01, .01]), step(pr + .025, pr - .01, r)); e = mix(e, F32([.16, .10, .08]), step(irr - .01, irr + .06, r)); col[m] = e * lidded[:, None]; rg[m] = .045; h[m] = 0
    return dict(color=np.clip(col, 0, 1), rough=np.clip(rg, .03, 1), height=h)

def bake(S, K, sp, M, res):
    T = Texels(S, K, M, res, getattr(sp, 'TEXEL_PUSH', .03)); T.bake_ao(*getattr(sp, 'AO', (.12, .9))); d = sp.paint(T); ao = np.where(T.skin, T.ao, 1); ex = T.mat == TOOTH; ao[ex] = .45 + .55 * step(0, .5, T.aux[ex, 0])
    orm = np.stack([ao, d['rough'], d.get('thin', np.zeros_like(ao))], 1); return dict(color=T.image(np.c_[d['color'], d['alpha']] if 'alpha' in d else d['color'], 12), normal=T.image(T.normal(d['height']), 12), orm=T.image(orm, 12).reshape(res // 2, 2, res // 2, 2, 3).mean((1, 3))), len(T.idx) / res ** 2   # ORM at half size: the detail tile adds the fine roughness
def save_image(path, img):
    import OpenImageIO as oi
    a = np.ascontiguousarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)); s = oi.ImageSpec(a.shape[1], a.shape[0], a.shape[2], 'uint8'); q = 89
    s.attribute('Compression', f'webp:{q}' if path.endswith('.webp') else f'jpeg:{q}'); s.attribute('jpeg:subsampling', '4:4:4' if 'normal' in path else '4:2:0'); o = oi.ImageOutput.create(path); o.open(path, s); o.write_image(a); o.close()

# ---------------------------------------------------------------- animation
wave = lambda t, ph=0., k=1: math.sin(2 * math.pi * (k * t - ph))
def pulse(t, a, b, c, d):
    """0 before a, ramps to 1 at b, holds to c, back to 0 at d."""
    return float(step(a, b, t) * (1 - step(c, d, t)))
class Pose:
    def __init__(s, K): s.K = K; s.R = {n: np.eye(3) for n in K.names}; s.off = {n: V3(0, 0, 0) for n in K.names}; s.sc = {n: V3(1, 1, 1) for n in K.names}
    def rot(s, b, x=0, y=0, z=0): s.R[b] = s.R[b] @ rot(x, y, z)
    def both(s, b, x=0, y=0, z=0): s.rot(b + '_l', x, y, z); s.rot(b + '_r', x, -y, -z)
    def move(s, b, x=0, y=0, z=0): s.off[b] = s.off[b] + (x, y, z)
    def scale(s, b, x, y=None, z=None): s.sc[b] = V3(x, y or x, z or x)
    def spread(s, bones, x=0, y=0, z=0):
        for b in bones: s.rot(b, x / len(bones), y / len(bones), z / len(bones))
    def world(s, b):
        """Global rotation and joint position of a bone (scale ignored: scaled bones must be leaves)."""
        p = s.K.parent[b]
        if p is None: return s.R[b], s.K.pos[b] + s.off[b]
        G, X = s.world(p); return G @ s.R[b], X + G @ (s.K.pos[b] - s.K.pos[p] + s.off[b])
    def aim(s, b, G): s.R[b] = s.world(s.K.parent[b])[0].T @ G                # set a global rotation
    def steady(s, bones, amount=1.):
        """Cancel the inherited sway so the last bone keeps its rest orientation (birds and theropods hold the head still)."""
        for i, b in enumerate(bones): H = s.world(b)[0]; v = _log(s.world(bones[-1])[0].T) * amount / (len(bones) - i); s.R[b] = s.R[b] @ _exp(H.T @ v)
class Leg:
    """bones = [upper, lower, foot], toes = toe root bones; ball = joint the foot rolls over, tip = front of the toes on the ground."""
    def __init__(s, K, bones, toes, ball, tip): s.K, s.b, s.toes, s.ball, s.tip = K, bones, toes, np.array(ball, float), np.array(tip, float); s.a, s.k, s.h = (K.pos[x] for x in bones); s.n = unit(np.cross(s.k - s.a, s.h - s.k)); s.reach = np.linalg.norm(s.k - s.a) + np.linalg.norm(s.h - s.k); s.err = 0; s.floor = s.ball[1]      # floor = height of the ball while the foot is down
def plant(pose, leg, dz=0., dy=0., pitch=0., toe=0., dx=0., yaw=0., curl=0., roll=0.):
    """IK: put the ball of the foot at its rest place + (dx, dy, dz) with the foot pitched (+ = heel up) and toes pitched (+ = tip down)."""
    ball = leg.ball + (dx, dy, dz); Rf = rot(pitch, yaw, roll); ank = ball + Rf @ (leg.h - leg.ball); up, lo, ft = leg.b; G, hip = pose.world(pose.K.parent[up]); hip = hip + G @ (leg.a - pose.K.pos[pose.K.parent[up]] + pose.off[up])
    l1, l2 = np.linalg.norm(leg.k - leg.a), np.linalg.norm(leg.h - leg.k); d = ank - hip; D = np.linalg.norm(d); lim = (l1 + l2) * .995
    if D > lim: leg.err = max(leg.err, D - lim); d *= lim / D; D = lim
    D = max(D, abs(l1 - l2) * 1.02 + .01); u = unit(d); n0 = G @ leg.n; n = unit(n0 - u * (n0 @ u)); a = math.acos(np.clip((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)); fwd = np.cross(u, n) * -1
    side = np.sign(np.dot(np.cross(leg.n, unit(leg.h - leg.a)), leg.k - leg.a)) or 1; w = np.cross(n, u) * side; knee = hip + u * l1 * math.cos(a) + w * l1 * math.sin(a); ankle = hip + u * D
    fr = lambda d, m: np.stack([unit(d), m, np.cross(unit(d), m)], 1)
    pose.aim(up, fr(knee - hip, n) @ fr(leg.k - leg.a, leg.n).T); pose.aim(lo, fr(ankle - knee, n) @ fr(leg.h - leg.k, leg.n).T); pose.aim(ft, Rf)
    for t in leg.toes:
        pose.aim(t, rot(toe, yaw, 0)); c = [b for b in pose.K.names if pose.K.parent[b] == t]
        for x in c: pose.rot(x, curl)
def footfall(p, L, duty, lift, leg, heel=(-14, 34), roll=32, fold=62, tuck=.10):
    """Phase 0..1 -> plant() arguments. Stance: ball moves back at constant speed, then the foot rolls over the toe tips; swing: folds, passes under, reaches."""
    q = p % 1; tz = leg.tip[2] - leg.ball[2]; ty = leg.tip[1] - leg.ball[1]
    def stance(q):
        z = L / 2 - L * q; r = roll * float(step(.72, 1.02, q)); v = rx(r) @ V3(0, -ty, -tz); return z + tz + v[2], ty + v[1], heel[0] + (heel[1] - heel[0]) * float(step(.05, 1, q)) + r * .6, r
    if q < duty: z, y, h, t = stance(q / duty); return dict(dz=z, dy=y, pitch=h, toe=t)
    u = (q - duty) / (1 - duty); a, b = stance(1.), stance(0.); m = -L * min((1 - duty) / duty, 1.7); e = u * u * (3 - 2 * u); z = (1 + 2 * u) * (1 - u) ** 2 * a[0] + u * (1 - u) ** 2 * m + e * b[0] + u * u * (u - 1) * m
    y = a[1] * (1 - u) ** 2 + lift * max(0, math.sin(math.pi * u ** .8)) ** 1.3; f = math.sin(math.pi * u ** .75); return dict(dz=z, dy=max(y, 0), pitch=a[2] + (b[2] - a[2]) * e + fold * f ** 1.4, toe=a[3] * (1 - u) ** 2 + 55 * f - 16 * float(pulse(u, .6, .85, .9, 1.)), curl=30 * f, dx=-tuck * math.sin(math.pi * u) * np.sign(leg.ball[0]))
def gait(A, T, duty, L, lift, phases, spine, neck, tail, base, bob=.03, sway=.05, roll=2., yaw=4., pitch=1., tail_yaw=14., tail_lag=.06, neck_nod=2., drop=.03, lean=0., jaw=1.5, head='head', hips='hips', per_leg={}, wag=0., narrow=0., **foot):
    """Locomotion for any number of legs -> (clip function, ground speed m/s). T cycle s, duty = stance share, L = stance length m, lift m.
    phases {'leg_l': 0, 'leg_r': .5, 'arm_l': ...}: touch-down phase of each leg; the first one drives the pelvis. per_leg {'arm': {...}} overrides footfall()/L-independent settings.
    bob > 0 vaults over the leg (walk), bob < 0 sinks into it (run). narrow: metres each foot moves towards the midline. tail_yaw in degrees over the whole tail, delayed by tail_lag per bone."""
    ph0 = next(iter(phases.values()))
    def fn(p, t):
        base(p); mid = t - ph0 - duty / 2; c, s2 = math.cos(2 * math.pi * mid), math.cos(4 * math.pi * mid); y = -yaw * math.cos(2 * math.pi * (t - ph0 - .02)); r = roll * c
        p.move(hips, sway * c, bob * s2 - drop, .02 * L * math.sin(4 * math.pi * mid)); p.rot(hips, lean + pitch * math.sin(4 * math.pi * (mid + .06)), y, r); p.spread(spine, -lean * .6, -y * 1.5, -r * .7)
        for b in ('ribs',):
            if b in p.K.names: q = math.sin(4 * math.pi * mid); p.scale(b, 1 + .018 * q, 1 + .012 * q, 1); p.move(b, 0, -.4 * min(bob, 0) * math.cos(4 * math.pi * (mid - .07)) if bob < 0 else 0)   # running: the belly arrives late
        if neck: p.steady([*neck, head], .85); p.spread(neck, neck_nod * math.sin(4 * math.pi * (mid - .08))); p.rot(head, -neck_nod * .8 * math.sin(4 * math.pi * (mid - .10)))
        if 'jaw' in p.K.names: p.rot('jaw', jaw + jaw * .4 * math.sin(4 * math.pi * mid))
        n = len(tail)
        for i, b in enumerate(tail): g = (.6 + .8 * i / n) / n; p.rot(b, pitch * .5 * math.sin(4 * math.pi * (mid - tail_lag * i)) * (1 + i / n) + wag, (-y if i == 0 else 0) + tail_yaw * g * math.cos(2 * math.pi * (t - ph0 - .16 - tail_lag * i)), -r / n)
        for k, a in phases.items(): o = {**foot, **per_leg.get(k[:-2], {})}; f = footfall(t - a, L, duty, o.pop('lift', lift), A.legs[k], **{x: v for x, v in o.items() if x != 'narrow'}); f['dx'] = f.get('dx', 0) - o.get('narrow', narrow) * np.sign(A.legs[k].ball[0]); plant(p, A.legs[k], **f)
    return fn, round(L / duty / T, 3)
def slip_check(K, A, name, clip, v):
    """Foot contact as the player sees it: while the ball is down it must move back at exactly the ground speed, and nothing may sink into the ground."""
    T, n, fn = clip; worst = 0; low = 9
    for l in A.legs.values():
        a = None
        for i in range(97):
            p = Pose(K); fn(p, i / 96 % 1); G, X = p.world(l.b[2]); b = X + G @ (l.ball - l.h); low = min(low, b[1] - l.floor)
            if abs(b[1] - l.floor) < .002: z = b[2] + v * T * i / 96; worst = max(worst, abs(z - a)) if a is not None else worst; a = z if a is None else a
            else: a = None
    print(f'  {name}: {v} m/s, foot slip {worst * 100:.2f} cm, deepest ball {low * 100:.2f} cm'); assert worst < .05, name + ': feet slide'
def _log(R):
    c = np.clip((np.trace(R) - 1) / 2, -1, 1); a = math.acos(c); return V3(0, 0, 0) if a < 1e-6 else a / 2 / math.sin(a) * V3(R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1])
def _exp(v):
    a = np.linalg.norm(v)
    if a < 1e-9: return np.eye(3)
    k = v / a; X = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + math.sin(a) * X + (1 - math.cos(a)) * X @ X
def _quat(R):
    q = np.empty(4); t = np.trace(R)
    if t > 0: s = math.sqrt(t + 1) * 2; q[:] = [(R[2, 1] - R[1, 2]) / s, (R[0, 2] - R[2, 0]) / s, (R[1, 0] - R[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(R))); j, k = (i + 1) % 3, (i + 2) % 3; s = math.sqrt(max(R[i, i] - R[j, j] - R[k, k] + 1, 1e-12)) * 2; q[i] = s / 4; q[j] = (R[j, i] + R[i, j]) / s; q[k] = (R[k, i] + R[i, k]) / s; q[3] = (R[k, j] - R[j, k]) / s
    return q / np.linalg.norm(q)
class Anim:
    """Passed to clips(A). A.K rig, A.leg(...) registers legs, A.meta receives walkSpeed etc."""
    def __init__(s, K): s.K, s.legs, s.meta = K, {}, {}
    def leg(s, name, bones, toes, ball, tip):
        for sd, k in (('_l', 1), ('_r', -1)): m = V3(k, 1, 1); s.legs[name + sd] = Leg(s.K, [b + sd for b in bones], [t + sd for t in toes], ball * m, tip * m)
    def stand(s, pose, **kw):
        for l in s.legs.values(): plant(pose, l, **kw)

# ---------------------------------------------------------------- GLB
def write_glb(path, K, M, tex, clips, meta, mask, scale=1.):
    K = type('K', (), dict(names=K.names, parent=K.parent, pos={n: p * scale for n, p in K.pos.items()}, src=K)); alpha = tex and tex['color'].endswith('.webp'); M = {**M, 'V': M['V'] * F32(scale)}
    V, N, T4, uv, W, F = (M[k] for k in ('V', 'N', 'T', 'uv', 'W', 'F')); flip = F32([-1, 1, 1]); L = [K.names.index(n[:-2] + ('_r' if n.endswith('_l') else '_l')) if n[-2:] in ('_l', '_r') else i for i, n in enumerate(K.names)]
    V, N, T4 = np.r_[V, V * flip], np.r_[N, N * flip], np.r_[T4, T4 * F32([-1, 1, 1, -1])]; uv = np.r_[uv, uv]; W = np.r_[W, W[:, L]]; F = np.r_[F, F[~M['once'] if 'once' in M else slice(None)][:, ::-1] + len(M['V'])]; mask = np.r_[mask, mask]
    J = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, J, 1); w /= w.sum(1, keepdims=True); w = np.round(w * 65535).astype(np.int64); w[:, 0] += 65535 - w.sum(1); J[w == 0] = 0
    buf, views, acc = bytearray(), [], []
    def view(b, target=None):
        while len(buf) % 4: buf.append(0)
        views.append(dict(buffer=0, byteOffset=len(buf), byteLength=len(b), **({'target': target} if target else {}))); buf.extend(b); return len(views) - 1
    def accessor(a, type, ct, target=None, norm=False, mm=False):
        a = np.ascontiguousarray(a); d = dict(bufferView=view(a.tobytes(), target), componentType=ct, count=len(a), type=type)
        if norm: d['normalized'] = True
        if mm: b = a.reshape(len(a), -1); d['min'], d['max'] = b.min(0).tolist(), b.max(0).tolist()
        acc.append(d); return len(acc) - 1
    at = dict(POSITION=accessor(F32(V), 'VEC3', 5126, 34962, mm=True), NORMAL=accessor(F32(unit(N)), 'VEC3', 5126, 34962), TANGENT=accessor(F32(T4), 'VEC4', 5126, 34962), TEXCOORD_0=accessor(F32(uv * (1, -1) + (0, 1)), 'VEC2', 5126, 34962),
              JOINTS_0=accessor(J.astype(np.uint8), 'VEC4', 5121, 34962), WEIGHTS_0=accessor(w.astype(np.uint16), 'VEC4', 5123, 34962, True), _MASK=accessor(np.round(mask * 255).astype(np.uint8), 'VEC4', 5121, 34962, True))
    if 'col' in M: at['COLOR_0'] = accessor(np.round(np.clip(np.r_[M['col'], M['col']], 0, 1) * 65535).astype(np.uint16) @ np.eye(3, 4).astype(np.uint16) + np.array([0, 0, 0, 65535], np.uint16), 'VEC4', 5123, 34962, True)
    idx = accessor(F.reshape(-1).astype(np.uint32), 'SCALAR', 5125, 34963); nb = len(K.names); nodes = []
    for n in K.names:
        p = K.parent[n]; d = dict(name=re.sub(r'^wing(\d)_([lr])$', r'wing_\2\1', n), translation=(K.pos[n] - (K.pos[p] if p else 0)).tolist()); c = [i for i, x in enumerate(K.names) if K.parent[x] == n]; nodes.append({**d, **({'children': c} if c else {})})
    ibm = np.tile(np.eye(4, dtype=np.float32), (nb, 1, 1)); ibm[:, 3, :3] = -np.array([K.pos[n] for n in K.names]); nodes.append(dict(name='body', mesh=0, skin=0)); anims = []; stats = {}
    for name, (dur, n, fn) in clips.items():
        loop = name != 'call'; P = []
        for i in range(n + 1):
            p = Pose(K.src); fn(p, (i % n if loop else i) / n); P.append(p)
        time_ = accessor(F32(np.linspace(0, dur, n + 1)), 'SCALAR', 5126, mm=True); sm, ch = [], []
        def track(j, path_, a, typ):
            sm.append(dict(input=time_, output=accessor(F32(a), typ, 5126), interpolation='LINEAR')); ch.append(dict(sampler=len(sm) - 1, target=dict(node=j, path=path_)))
        for j, b in enumerate(K.names):
            q = np.array([_quat(p.R[b]) for p in P])
            for i in range(1, len(q)): q[i] *= 1 if q[i] @ q[i - 1] >= 0 else -1
            track(j, 'rotation', q, 'VEC4'); o = np.array([p.off[b] for p in P]); s = np.array([p.sc[b] for p in P])
            if np.abs(o).max() > 1e-6: track(j, 'translation', o * scale + nodes[j]['translation'], 'VEC3')
            if np.abs(s - 1).max() > 1e-6: track(j, 'scale', s, 'VEC3')
        anims.append(dict(name=name, samplers=sm, channels=ch))
    im = [dict(bufferView=view(open(tex[k], 'rb').read()), mimeType='image/webp' if tex[k].endswith('.webp') else 'image/jpeg', name=k) for k in ('color', 'normal', 'orm')] if tex else []
    g = dict(asset=dict(version='2.0', generator='cuoikhunglong dino toolkit'), scene=0, scenes=[dict(nodes=[K.names.index(n) for n in K.names if K.parent[n] is None] + [nb], extras=meta)], nodes=nodes,
             meshes=[dict(name='body', primitives=[dict(attributes=at, indices=idx, material=0)])], skins=[dict(joints=list(range(nb)), inverseBindMatrices=accessor(ibm, 'MAT4', 5126))], animations=anims,
             materials=[dict(name='skin', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=2), metallicFactor=1.), normalTexture=dict(index=1), occlusionTexture=dict(index=2), **(dict(alphaMode='MASK', alphaCutoff=.45) if alpha else {}))], **(dict(extensionsUsed=['EXT_texture_webp'], extensionsRequired=['EXT_texture_webp']) if alpha else {}),
             textures=[dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=i))) if alpha and i == 0 else dict(source=i, sampler=0) for i in range(3)], samplers=[dict(magFilter=9729, minFilter=9987)], images=im, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(buf))])
    if not tex: g['materials'] = [dict(name='shadow')]; [g.pop(k) for k in ('textures', 'samplers', 'images')]
    if not anims: g.pop('animations')
    while len(buf) % 4: buf.append(0)
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); g = struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'wb').write(g); print(f'{os.path.relpath(path, ROOT)} {len(g) / 1e6:.2f} MB, {len(F)} tris, {len(V)} verts, {nb} bones')

# ---------------------------------------------------------------- clay preview
VIEWS = dict(side=(90, 5), front=(0, 5), top=(90, 89), rear=(180, 8), q34=(38, 14), face=(55, 8), under=(60, -35))
FACES = ('face', 'face_side', 'face_front', 'face_top')
VIEWS.update(face_side=(90, 2), face_front=(4, 4), face_top=(75, 65))
def clay(S, sp, out, views, h, size=(1100, 620)):
    """Workbench render with cavity shading; `face` frames sp.FACE = (centre, radius)."""
    import bpy, mathutils
    P, Q = S.isosurface(h); u = S.h[S.h[:, 1] == 0]; ob = []
    fc, fr = getattr(sp, 'FACE', ((0, 1, 1), 1.)); q = any(v in FACES for v in views) and (V3(0, fc[1] - fr, fc[2] - fr), V3(max(fr, fc[0] + fr), fc[1] + fr, fc[2] + fr))
    def add(P, Q, N=None, col=(.62, .56, .5, 1), hide=False, once=False):
        if not once: n = len(P); P = np.r_[P, P * (-1, 1, 1)]; Q = np.r_[Q, Q[:, ::-1] + n]
        me = bpy.data.meshes.new('v'); me.from_pydata((P[:, [0, 2, 1]] * (1, -1, 1)).tolist(), [], Q.tolist()); me.shade_smooth(); o = bpy.data.objects.new('v', me); o.color = col; bpy.context.collection.objects.link(o); return o
    keep = lambda P, Q: (P, Q[(P[Q, 0] > -h).all(1)])
    P, _ = S.project(P, h); body = add(*keep(P, Q)); face = None
    if q: p, k = S.isosurface(h * .3, q); p, _ = S.project(p, h * .3, .002); face = add(*keep(p, k))
    for e in S.extra: add(e['V'], np.array(e['F']), col={CLAW: (.12, .1, .09, 1), TOOTH: (.95, .9, .8, 1), EYE: (.8, .35, .05, 1), MOUTH: (.7, .3, .3, 1), MEMBRANE: (.7, .5, .45, 1)}.get(e['mat'], (.6, .5, .5, 1)), once=e.get('once', False))
    sc = bpy.context.scene; sc.display.shading.background_type = 'VIEWPORT'; sc.display.shading.background_color = (.42, .47, .52); sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'OBJECT'; sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.curvature_ridge_factor = 1.2; sh.curvature_valley_factor = 1.6; sh.show_shadows = True; sh.shadow_intensity = .55; sc.display.light_direction = (.45, .55, .7); sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x, sc.render.resolution_y = size; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; P = P[P[:, 0] > -h * 2]; lo, hi = P.min(0), P.max(0); lo[0] = -hi[0]; mid = (lo + hi) / 2; mid[0] = 0; ext = hi - lo; tiles = []
    for v in views:
        az, el = VIEWS[v]; c, r = (np.array(fc), fr) if v in FACES else (mid, max(ext[2] * .54, ext[1] * .95) if v in ('side', 'top', 'q34', 'under') else max(ext[1] * 1.05, ext[0] * 2.3))
        if face: face.hide_render = v not in FACES; body.hide_render = v in FACES
        cam.data.lens = 85; dist = r * 2 * 85 / 36 * 1.05; a, e = math.radians(az), math.radians(el); d = V3(math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)); p = c + d * dist; cam.data.clip_end = 500
        cam.location = (p[0], -p[2], p[1]); cam.rotation_euler = mathutils.Vector((-d[0], d[2], -d[1])).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'/tmp/dino_{os.getpid()}.png'; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(sc.render.filepath); a = np.empty(size[0] * size[1] * 4, np.float32); im.pixels.foreach_get(a); tiles.append(a.reshape(size[1], size[0], 4)[::-1, :, :3]); bpy.data.images.remove(im); os.remove(sc.render.filepath)
    if len(tiles) % 2 and len(tiles) > 1: tiles.append(np.zeros_like(tiles[0]))
    sheet = tiles[0] if len(tiles) == 1 else np.concatenate([np.concatenate(tiles[i:i + 2], 1) for i in range(0, len(tiles), 2)]); os.makedirs(os.path.dirname(out), exist_ok=True); save_image(out, sheet); print(out, 'extent', np.round(ext, 2))

def detail_tile(path, res=512, n=26):
    """Seamless micro-scale tile shared by all species: normal xy in RG, height in B. n scales across; at runtime it repeats every sp.DETAIL metres."""
    r = np.random.default_rng(1); J = r.uniform(-.42, .42, (n, n, 2)); y, x = np.mgrid[0:res, 0:res] / res * n; best = np.full((res, res), 9.); sec = best.copy()
    for dy in range(-2, 3):
        for dx in range(-2, 3): cy, cx = np.floor(y).astype(int) + dy, np.floor(x).astype(int) + dx; j = J[cy % n, cx % n]; d = np.hypot(cy + .5 + j[..., 0] - y, cx + .5 + j[..., 1] - x); sec = np.minimum(sec, np.maximum(d, best)); best = np.minimum(best, d)
    h = step(.02, .30, sec - best) * (1 - .45 * best ** 2); f = np.fft.fft2(r.normal(size=(res, res))); k = np.hypot(*np.meshgrid(np.fft.fftfreq(res) * res, np.fft.fftfreq(res) * res)); g = np.real(np.fft.ifft2(f * np.exp(-((k - 60) / 45) ** 2))); h = h + .09 * g / g.std()
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * res / n / 9, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * res / n / 9; save_image(path, np.stack([.5 - gx * .5, .5 + gy * .5, np.clip(h, 0, 1)], 2)); print(path)

# ---------------------------------------------------------------- command line
def main():
    a = sys.argv[sys.argv.index('--') + 1:]; name, stages = a[0], a[1].split(','); opt = dict(x.split('=') for x in a[2:]); stages = ['mesh', 'bake', 'export'] if stages == ['all'] else stages
    if name == 'detail': return detail_tile(ROOT + '/public/models/dino/skin_detail.png')
    import bpy, importlib
    bpy.ops.wm.read_factory_settings(use_empty=True); sys.path.insert(0, HERE + '/species'); sp = importlib.import_module(name); wd = f'{ROOT}/assets-src/work/dino/{name}'; os.makedirs(wd + '/tex', exist_ok=True); S = Sculpt(); sp.sculpt(S); S.done(); t0 = time.time()
    def lap(s): nonlocal t0; print(f'[{name}] {s} {time.time() - t0:.1f}s', flush=True); t0 = time.time()
    if 'view' in stages: clay(S, sp, f'{ROOT}/.shots/dino/{name}_clay.jpg', opt.get('views', 'side,q34,front,face').split(','), float(opt.get('h', getattr(sp, 'VOXEL', .016)))); lap('view')
    K = Rig(); sp.rig(K); K.finish()
    if 'mesh' in stages: np.savez(wd + '/mesh.npz', **{f'{k}{l}': v for l in (0, 1) for k, v in lowpoly(S, K, sp, l).items()}); lap('mesh')
    load = lambda l: (lambda z: {k[:-1]: z[k] for k in z.files if k.endswith(str(l))})(np.load(wd + '/mesh.npz'))
    if 'mesh' not in stages: assert load(0)['W'].shape[1] == len(K.names), name + ': the cached mesh was built for another set of bones, run the mesh stage first'
    if 'bake' in stages:
        for l, res in ((0, int(opt.get('res', 2048))), (1, 512)):
            im, fill = bake(S, K, sp, load(l), res); [save_image(f'{wd}/tex/{k}{l}.' + ('webp' if v.shape[2] == 4 else 'jpg'), v) for k, v in im.items()]; lap(f'bake lod{l} {res}px, {fill:.0%} filled')
    if 'export' in stages:
        A = Anim(K); clips = sp.clips(A); m0 = load(0); f0 = m0['F'][m0['mat'] == SKIN]; a3 = np.linalg.norm(np.cross(m0['V'][f0[:, 1]] - m0['V'][f0[:, 0]], m0['V'][f0[:, 2]] - m0['V'][f0[:, 0]]), axis=1).sum(); d = m0['uv'][f0[:, 1:]] - m0['uv'][f0[:, :1]]; a2 = np.abs(d[:, 0, 0] * d[:, 1, 1] - d[:, 0, 1] * d[:, 1, 0]).sum()
        meta = {**sp.META, 'detail': round(math.sqrt(a3 / a2) / getattr(sp, 'DETAIL', .3), 2), **{k: round(v * getattr(sp, 'SCALE', 1), 3) if k.endswith('Speed') else v for k, v in A.meta.items()}, 'species': name}
        for l in (0, 1):
            M = load(l); mm = np.zeros((len(M['V']), 4)); f = M['F'].reshape(-1); m = np.repeat(M['mat'], 3); mm[f, 0] = np.take(getattr(sp, 'MASK', [1, .25, 0, 0, .2, .35]), m, mode='clip'); mm[f[m == FEATHER], 0] = 0; mm[f, 1] = np.take(getattr(sp, 'GLOW', [0, 0, 0, 0, 0, 1, 0]), m, mode='clip'); mm[f, 2] = m == EYE; mm[f, 3] = m != MEMBRANE; mm[:, 0] *= sp.DETAIL_AT(M['V']) if hasattr(sp, 'DETAIL_AT') else 1
            bare = l and getattr(sp, 'SHADOW_LOD1', False)
            if bare: k = np.isin(M['mat'], (SKIN, MEMBRANE)); u, F = np.unique(M['F'][k], return_inverse=True); mm = mm[u]; M = {**{x: v[u] for x, v in M.items() if x in ('V', 'N', 'W', 'uv', 'T')}, 'F': F.reshape(-1, 3), 'once': M['once'][k]}
            write_glb(f'{ROOT}/public/models/dino/{name}{".lod1" if l else ""}.glb', K, M, None if bare else {k: next(f for f in (f'{wd}/tex/{k}{l}.webp', f'{wd}/tex/{k}{l}.jpg') if os.path.exists(f)) for k in ('color', 'normal', 'orm')}, {} if bare else clips, meta, mm, getattr(sp, 'SCALE', 1.))
        for c, v in (('walk', 'walkSpeed'), ('run', 'runSpeed')):
            if c in clips and v in A.meta and A.legs: slip_check(K, A, c, clips[c], A.meta[v])
        for n, l in A.legs.items():
            if l.err > .005: print(f'  note: {n} overstretched by {l.err:.3f} m in some key')
        lap('export')
if __name__ == '__main__':
    sys.path.insert(0, HERE); import lib; lib.main()
