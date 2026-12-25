"""Tack for ground and sea species: <species>_gear.glb + <species>_gear.lod1.glb, skinned to the species' own bones and joined to it by src/dino/mount.js (`ride_<species>`).

    Blender -b --factory-startup -P tools/blender/dino/gear.py -- <species> [...]
Nothing is sculpted or baked here. Saddle, handles, gloves, sleeves, buckles and their UVs come from the cached mesh of mount_gear (run `mount_gear all` once), thinned to a budget; all gears share
its three maps, written once as gear_color.jpg, gear_normal.jpg, gear_orm.jpg. The saddle is wrapped onto the back of the species: (place along the ridge, distance from the ridge along the skin, height
over the skin) of every vertex are kept. Hands and handles move as one rigid piece. Straps are laid over the sculpt, reins hang free from the handles to the bridle.
Lengths are metres of the RIDDEN animal; `ride` scales the species under the saddle. The rest pose of the neck is changed by `pose` (degrees per bone, + x = nose down), which the game adds to every clip."""
import sys, os, shutil, importlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, HERE + '/species']
from lib import *
import mount as M, mount_gear as MG, finish
from mount import R0

WORK, OUT = ROOT + '/assets-src/work/dino/mount_gear', ROOT + '/public/models/dino'
ZP = -.31                                             # z of the pommel on the Pteranodon; its height there is what the rider's hands and eye refer to
TRIS = dict(saddle=1000, hands=1900, grip=150, metal=.45)      # triangles of the left half; metal: share kept
# at: z of the pommel. rise: handles and hands higher, eye: eye higher still and further back (y, z). wide: half width of the straps. depth: from the ridge to the axis the skin is measured from (body, head).
# skip: parts of the sculpt the saddle ignores. girth, breast, collar: straps as knots (z, degrees from the ridge). nose: ring round the snout (z, degrees). rein: where along `nose` (0..1) the rein is tied.
RIDES = dict(
    tyrannosaurus=dict(at=1.75, rise=.34, eye=(.08, -.05), wide=.034, depth=(.50, .30), girth=[(1.15, 34), (1.10, 90), (1.05, 180)], breast=[(1.75, 40), (2.05, 90), (2.15, 180)], collar=[(2.45, 0), (2.40, 90), (2.35, 180)], nose=[(4.22, 0), (4.18, 60), (4.12, 104)],
                       pose=dict(neck1=(11,), neck2=(10,), neck3=(6,), neck4=(3,), head=(-35,))),
    triceratops=dict(at=.20, tilt=0, rise=.30, eye=(.04, -.05), wide=.034, depth=(.50, .28), girth=[(-.2, 36), (-.22, 90), (-.2, 180)], breast=[(.35, 42), (.75, 90), (1.05, 180)], collar=None, nose=[(2.95, 0), (2.92, 60), (2.88, 100)], pose=dict(neck1=(14,), neck2=(10,), head=(-42,))),
    velociraptor=dict(ride=2.75, at=.62, rise=.03, eye=(.04, 0), wide=.017, depth=(.20, .10), girth=[(.18, 60), (.16, 120), (.15, 180)], breast=[(.58, 55), (.80, 100), (.88, 180)], collar=[(.93, 0), (.95, 90), (.98, 180)], nose=[(1.72, 0), (1.71, 60), (1.70, 105)], pose=dict(neck1=(14,), neck2=(12,), neck3=(10,), neck4=(8,), head=(-42,))),
    brachiosaurus=dict(ride=1.1, at=1.35, tilt=0, bone='spine3', rise=.66, eye=(.03, -.05), wide=.045, depth=(.80, .25), girth=[(.5, 28), (.4, 90), (.3, 180)], breast=[(1.3, 34), (2.6, 90), (2.9, 180)], collar=[(3.75, 0), (3.65, 90), (3.5, 180)], nose=None, pose=dict(neck1=(28, 16), neck2=(28, 17), neck3=(8, 9), neck4=(-4, 3), neck5=(-12,), neck6=(-14, -4), neck7=(-10, -12), head=(8, -12))),
    parasaurolophus=dict(at=1.45, tilt=0, rise=.32, eye=(.05, -.05), wide=.028, depth=(.45, .22), girth=[(.75, 38), (.70, 90), (.65, 180)], breast=[(1.4, 42), (1.8, 90), (1.95, 180)], collar=[(2.35, 0), (2.40, 90), (2.45, 180)], nose=[(3.93, 0), (3.92, 60), (3.90, 100)], pose=dict(neck1=(15,), neck2=(15,), neck3=(12,), neck4=(6,), head=(-22,))),
    nanuqsaurus=dict(at=1.02, lift=.085, rise=.10, eye=(.06, -.05), wide=.026, depth=(.36, .20), girth=[(.42, 42), (.40, 90), (.38, 180)], breast=[(.98, 46), (1.25, 90), (1.35, 180)], collar=[(1.55, 0), (1.52, 90), (1.50, 180)], nose=[(2.72, 0), (2.70, 60), (2.66, 104)], pose=dict(neck1=(14,), neck2=(12,), neck3=(9,), neck4=(6,), head=(-24,))),
    pachyrhinosaurus=dict(at=.16, tilt=0, rise=.12, eye=(.02, -.10), wide=.026, depth=(.42, .20), girth=[(-.14, 38), (-.15, 90), (-.14, 180)], breast=[(.22, 42), (.46, 90), (.64, 180)], collar=None, nose=[(2.03, 0), (2.02, 60), (2.00, 100)], pose=dict(neck1=(6,), neck2=(5,), head=(-14,))),
    ankylosaurus=dict(at=.72, tilt=0, rise=.10, eye=(.03, -.05), wide=.030, depth=(.60, .22), girth=[(.18, 36), (.16, 90), (.15, 180)], breast=[(.85, 40), (1.22, 90), (1.35, 180)], collar=None, nose=[(2.74, 0), (2.72, 60), (2.68, 100)], pose=dict(neck1=(-3,), neck2=(-3,), head=(-6,))),
    spinosaurus=dict(at=3.66, tilt=0, bone='spine3', skip=('sail', 'nspine'), rise=.08, eye=(-.04, -.02), wide=.034, depth=(.45, .24), girth=[(3.05, 44), (2.75, 90), (2.45, 180)], breast=[(3.62, 46), (3.55, 90), (3.35, 180)], collar=None, nose=[(5.10, 0), (5.08, 60), (5.04, 104)], pose=dict(neck3=(2,), neck4=(2,), head=(2,))),
    ophthalmosaurus=dict(ride=1.5, at=1.45, tilt=0, skip=('dorsal',), lift=.035, rise=.06, eye=(.03, -.03), wide=.026, depth=(.58, .12), girth=[(.80, 42), (.78, 90), (.76, 180)], breast=None, collar=[(1.98, 0), (1.98, 90), (1.96, 180)], nose=[(2.86, 0), (2.85, 60), (2.83, 100)], pose=dict(neck1=(-3,), head=(-8,))),
    archelon=dict(ride=1.35, at=1.02, tilt=0, rise=.04, eye=(.03, -.03), wide=.028, depth=(.55, .20), girth=[(.55, 26), (.50, 55), (.48, 92)], breast=None, collar=None, nose=[(2.42, 0), (2.42, 60), (2.40, 96)], pose=dict(neck1=(-14,), neck2=(-10,), head=(16,))),
    mosasaurus=dict(at=3.05, tilt=0, rise=.06, eye=(.02, -.05), wide=.034, depth=(.50, .28), girth=[(2.3, 38), (2.28, 80), (2.25, 112)], breast=[(2.9, 40), (3.2, 90), (3.3, 180)], collar=None, nose=[(5.05, 0), (5.03, 60), (5.0, 100)], pose=dict(neck2=(-3,), head=(-7,))),
)

# ---------------------------------------------------------------- sources
def joints(path): b = open(path, 'rb').read(); g = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]]); return [g['nodes'][j]['name'] for j in g['skins'][0]['joints']]       # bone order of the cached weights
def near(A, B, n=3000):
    """Index of the nearest row of B for every row of A."""
    return np.concatenate([((A[i:i + n, None] - B[None]) ** 2).sum(-1).argmin(1) for i in range(0, len(A), n)]) if len(A) else np.zeros(0, int)
def thin(V, F, uv, tris):
    """Collapse to `tris` triangles; UV borders survive. -> V, F, uv with vertices split along the borders again"""
    import bpy
    key = np.round(V, 5); P, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1); Q = inv[F]; ok = (Q[:, 0] != Q[:, 1]) & (Q[:, 1] != Q[:, 2]) & (Q[:, 2] != Q[:, 0]); Q, F = Q[ok], F[ok]
    me = bpy.data.meshes.new('t'); me.from_pydata(P.tolist(), [], Q.tolist()); l = me.uv_layers.new(name='uv'); co = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', co)
    pf = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_start', pf); assert len(pf) == len(F) and (co.reshape(-1, 3) == Q).all(); l.data.foreach_set('uv', uv[F.reshape(-1)].astype(np.float32).reshape(-1)); me.update()
    ob = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(ob); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / len(F)); m.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); X = np.empty(len(ev.vertices) * 3, np.float32); ev.vertices.foreach_get('co', X); G = np.empty(len(ev.loops), np.int32); ev.loops.foreach_get('vertex_index', G); u = np.empty(len(ev.loops) * 2, np.float32); ev.uv_layers[0].data.foreach_get('uv', u)
    k = np.c_[X.reshape(-1, 3)[G], u.reshape(-1, 2)]; w, i = np.unique(np.round(k, 5), axis=0, return_inverse=True); return w[:, :3].astype(float), i.reshape(-1, 3), w[:, 3:].astype(float)

class Source:
    """The tack of the Pteranodon in parts, thinned; every part = dict(V, F, uv, N, T, W (hand bones), mat)."""
    def __init__(s, lod):
        z = np.load(WORK + '/mesh.npz'); g = {k: z[k + '0'] for k in ('V', 'F', 'N', 'T', 'uv', 'W', 'mat', 'eid')}; s.g, s.names = g, joints(OUT + '/mount_gear.glb'); assert len(s.names) == g['W'].shape[1], 'mount_gear.glb and its cached mesh differ: export it again'; q = 1 / 3 if lod else 1.
        sad = g['W'][:, s.names.index('saddle')] > .5; f, e = g['F'], g['eid']; m0 = e == -1; on = sad[f].all(1)
        s.saddle = s.part(f[m0 & on], TRIS['saddle'] * q, SKIN); s.hands = s.part(f[m0 & ~on], TRIS['hands'] * q, SKIN); s.grip = s.part(f[e == 0], TRIS['grip'] * q, MG.WRAP); s.metal = []
        if not lod:
            lo = lambda i: g['V'][f[e == i]].reshape(-1, 3)
            for i in np.unique(e[g['mat'] == MG.METAL]):
                P = lo(i).mean(0)
                if P[2] < -.27 and P[1] > 1.8: s.metal.append(s.part(f[e == i], max(8, (e == i).sum() * TRIS['metal']), MG.METAL))
        # templates that are laid on new places: a strap (grid 22 x 8), a buckle and a ring with their frames
        i = np.unique(f[e == 10]); P, N, w = MG.strap_paths()['wither']; assert len(i) == 176; s.strap = {k: g[k][i].reshape(22, 8, -1) for k in ('V', 'uv', 'T')}; s.len = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = unit(np.gradient(P, axis=0)); n = unit(N - t * (N * t).sum(1, keepdims=True)); s.sf = np.stack([np.cross(n, t), n, t], 1)
        at = lambda name, t: (lambda P, N, w: (P[int(t * (len(P) - 1))], N[int(t * (len(P) - 1))], unit(P[min(len(P) - 1, int(t * (len(P) - 1)) + 1)] - P[int(t * (len(P) - 1))])))(*MG.strap_paths()[name])
        s.buckle = s.stamp(at('wither', .42), .036, .33); s.ring = s.stamp(at('wither', .985), .036, .5)
    def part(s, F, tris, mat):
        g = s.g; u = np.unique(F); V, Q, uv = thin(g['V'].astype(float), F, g['uv'].astype(float), int(tris)); i = u[near(np.c_[V, uv * .3], np.c_[g['V'][u], g['uv'][u] * .3])]; return dict(V=V, F=Q, uv=uv, N=g['N'][i].astype(float), T=g['T'][i].astype(float), W=g['W'][i], mat=mat)
    def stamp(s, frame_, r, keep):
        p, n, t = frame_; n = unit(n - t * (n @ t)); R = np.stack([np.cross(n, t), n, t]); g = s.g; f = g['F'][g['mat'] == MG.METAL]; f = f[(np.linalg.norm(g['V'][f] - p, axis=2) < r).all(1)]; q = s.part(f, len(f) * keep, MG.METAL); q['V'] = (q['V'] - p) @ R.T; q['N'] = q['N'] @ R.T; q['T'] = np.c_[q['T'][:, :3] @ R.T, q['T'][:, 3]]; return q

# ---------------------------------------------------------------- the back as a map: (along the ridge, along the skin) -> point, normal
class Back:
    def __init__(s, field, k, z0, z1, depth, y1, n=70, m=64, smooth=3):
        """field(P) < 0 inside. Ridge between z0 and z1, found from above; sections square to the ridge, rays from `depth` below it."""
        s.f = lambda P: field(np.c_[np.abs(P[:, 0]), P[:, 1:]] / k) * k; s.depth = depth; z = np.linspace(z0, z1, 160); y = np.linspace(y1, -1.5, 1500); e = np.stack([s.f(np.c_[y * 0, y, y * 0 + q]) for q in z]); s.rz, s.ry = z, y[(e < 0).argmax(1)]
        for _ in range(smooth): s.ry[1:-1] = (s.ry[:-2] + s.ry[1:-1] * 2 + s.ry[2:]) / 4
        s.rs = np.r_[0, np.cumsum(np.hypot(np.diff(z), np.diff(s.ry)))]
    def frame(s, z): y = np.interp(z, s.rz, s.ry); d = .06; sl = (np.interp(z + d, s.rz, s.ry) - np.interp(z - d, s.rz, s.ry)) / (2 * d); f = unit(np.stack([0 * sl, sl, 0 * sl + 1], -1)); return np.stack([0 * y, y, z], -1), f, np.stack([0 * sl, f[..., 2], -f[..., 1]], -1)
    def cast(s, z, deg, depth=None, level=False):
        """Points on the skin at ridge place z, deg from the ridge towards the left. level: sections stay upright."""
        z, deg = np.broadcast_arrays(np.asarray(z, float), np.asarray(deg, float)); R, f, u = s.frame(z.ravel()); u = u * 0 + (0, 1, 0) if level else u; D = s.depth if depth is None else depth; c = R - u * D; a = np.radians(deg.ravel())[:, None]; d = u * np.cos(a) + V3(1, 0, 0) * np.sin(a); t = np.linspace(.02, 2.6 * max(D, .4), 140)
        e = np.stack([s.f(c + d * q) for q in t], 1); e[:, -1] = 1; i = np.maximum((e > 0).argmax(1), 1); r = np.arange(len(i)); e0, e1 = e[r, i - 1], e[r, i]; q = t[i - 1] + (t[i] - t[i - 1]) * np.clip(-e0 / (e1 - e0 + 1e-9), 0, 1); P = c + d * q[:, None]; h = .012; N = unit(np.stack([s.f(P + V3(*x) * h) - s.f(P - V3(*x) * h) for x in np.eye(3)], 1)); return P, N, c
    def table(s, z, amax=112, m=57):
        a = np.linspace(0, amax, m); P, N, c = s.cast(np.repeat(z, m), np.tile(a, len(z))); P, N = P.reshape(len(z), m, 3), N.reshape(len(z), m, 3)
        for _ in range(4):
            for A in (P, N): A[1:-1] = (A[:-2] + 2 * A[1:-1] + A[2:]) / 4; A[:, 1:-1] = (A[:, :-2] + 2 * A[:, 1:-1] + A[:, 2:]) / 4
        s.a = np.concatenate([np.zeros((len(z), 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), axis=1)], 1); s.z, s.P, s.N = z, P, unit(N); return s

def lookup(B, zi, arc):
    """Bilinear point and normal at row position zi (float index) and distance arc along the skin."""
    zi = np.clip(zi, 0, len(B.z) - 1.001); i = zi.astype(int); f = (zi - i)[:, None]; m = B.a.shape[1]
    def row(j):
        o = np.empty(len(j)); 
        for q in np.unique(j): k = j == q; o[k] = np.interp(arc[k], B.a[q], np.arange(m))
        o = np.clip(o, 0, m - 1.001); a = o.astype(int); g = (o - a)[:, None]; return B.P[j, a] * (1 - g) + B.P[j, a + 1] * g, B.N[j, a] * (1 - g) + B.N[j, a + 1] * g, np.maximum(arc - B.a[j, -1], 0)
    P0, N0, x0 = row(i); P1, N1, x1 = row(i + 1); return P0 * (1 - f) + P1 * f, unit(N0 * (1 - f) + N1 * f)

_old = None
def old_back():
    """The Pteranodon's own map, on which the saddle was modelled."""
    global _old
    if _old is None: _old = Back(lambda P: MG.body().eval(P), 1., -1.40, .10, .24, 2.4).table(np.linspace(-1.36, .06, 60))
    return _old
def unwrap(V):
    """Vertex of the old saddle -> (z, distance along the skin, height over it)"""
    B = old_back(); zi = np.interp(V[:, 2], B.z, np.arange(len(B.z))); i = np.clip(np.round(zi).astype(int), 0, len(B.z) - 1); D = np.empty(len(V)); a = np.empty(len(V)); x = np.arange(B.a.shape[1])
    fine = np.linspace(0, x[-1], 400)
    for q in np.unique(i):
        k = np.flatnonzero(i == q); P = np.stack([np.interp(fine, x, B.P[q, :, c]) for c in range(2)], 1); A = np.interp(fine, x, B.a[q]); d = ((V[k][:, None, :2] - P[None]) ** 2).sum(-1); j = d.argmin(1); a[k] = A[j]; D[k] = np.sqrt(d[np.arange(len(k)), j]) * np.sign(MG.body().eval(V[k]))
    return V[:, 2], a, D

# ---------------------------------------------------------------- build
def euler(v): x, y, z = (list(v) + [0, 0, 0])[:3]; return rot(x, y, z)
def bare(sp, skip):
    """The sculpt without the parts in `skip`: a sail or fin behind the seat must not lift the saddle, it stands up through it."""
    S = Sculpt()
    for f in ('plate', 'tube'): setattr(S, f, (lambda g: lambda n, *a, **k: None if n in skip else g(n, *a, **k))(getattr(S, f)))
    sp.sculpt(S); S.done(); return S
def build(name, lod, src):
    c = RIDES[name]; sp = importlib.import_module(name); S = Sculpt(); sp.sculpt(S); S.done(); ride = c.get('ride', 1.); k = getattr(sp, 'SCALE', 1.) * ride; K = Rig(); sp.rig(K); K.finish(); own = list(K.names); wide = c['wide']; at = c['at']
    skinw = lambda P: K0.weights(S, F32(np.c_[np.abs(P[:, 0]), P[:, 1:]] / k)); K0 = Rig(); sp.rig(K0); K0.finish()
    for n in K.names: K.pos[n] = K.pos[n] * k
    top = max(p[1] for p in K.pos.values()) + 1.2; zmax = K.pos['head'][2] + 1.9 * (k if k < 1 else 1.2); B = Back(bare(sp, c['skip']).eval if c.get('skip') else S.eval, k, K.pos['hips'][2] - .2, zmax, c['depth'][0], top)
    # rider frame: rigid, tilted with the ridge under the pommel
    O = old_back(); po = O.frame(np.array(ZP))[0]; pn, fw, up = B.frame(np.array(at)); tilt = np.stack([V3(1, 0, 0), up, fw], 1) if c.get('tilt', 1) else np.eye(3); LIFT = c.get('lift', .012); rigid = lambda P: pn + (np.asarray(P, float) - po) @ tilt.T + up * LIFT; rise = c['rise']
    seat = c.get('bone') or own[int(skinw(pn[None])[0].argmax())]; b = K.bone; raised = lambda P: rigid(P) + up * rise; b('POV', 'root', raised(R0) + (0, *c['eye'])); b('saddle', seat, pn); b('rider_hand_l', 'saddle', raised(M.WRIST)); b('rider_forearm_l', 'rider_hand_l', raised(M.WRIST))        # the species has hands of its own
    for i, (a, r, l) in enumerate(M.FINGER): b(f'rider_fg{i}_l', 'rider_hand_l', raised(M.hand(a, -.012, .045)))
    b('rider_thumb_l', 'rider_hand_l', raised(M.hand(-.026, -.070, .022)))
    for n in [n for n in K.names if n.endswith('_l') and n[:-2] + '_r' not in K.names]: p = K.parent[n]; b(n[:-2] + '_r', p[:-2] + '_r' if p.endswith('_l') else p, K.pos[n] * (-1, 1, 1))
    I = {n: i for i, n in enumerate(K.names)}; col = [own.index(n) for n in own]; pieces = []
    def full(W0):
        W = np.zeros((len(W0), len(K.names)), np.float32); W[:, [I[n] for n in own]] = W0; return W
    def solo(n, bone): W = np.zeros((n, len(K.names)), np.float32); W[:, I[bone]] = 1; return W
    def add(V, F, uv, N, T, W, mat, once=False): assert W.sum(1).min() > .5, (name, mat, int((W.sum(1) <= .5).sum()), len(W), V[W.sum(1) <= .5].mean(0)); pieces.append(dict(V=np.asarray(V, float), F=np.asarray(F), uv=uv, N=unit(N), T=np.c_[unit(T[:, :3]), T[:, 3]], W=W, mat=np.full(len(F), mat), once=np.full(len(F), once)))
    hand_w = lambda W: (lambda o: ([o.__setitem__((slice(None), I[n if n == 'saddle' else 'rider_' + n]), W[:, src.names.index(n)]) for n in ('saddle', 'hand_l', 'forearm_l', 'fg0_l', 'fg1_l', 'fg2_l', 'fg3_l', 'thumb_l')], o / (o.sum(1, keepdims=True) + 1e-9))[1])(np.zeros((len(W), len(K.names)), np.float32))
    # saddle: wrapped. Near the pommel it belongs to the saddle bone, the pad further out moves with the skin
    q = src.saddle; z, a, h = unwrap(q['V']); h = np.where(z < -.62, np.clip(h, -.006, np.interp(z, [-1.2, -.62], [.030, .055])), h); s0 = np.interp(at, B.rz, B.rs); row = np.interp(s0 + np.linspace(-1.1, .42, 64), B.rs, B.rz); B.table(row); zi = np.interp(s0 + (z - ZP), np.interp(row, B.rz, B.rs), np.arange(64)); P, N = lookup(B, zi, a * c.get('girdle', 1.)); V = P + N * (np.maximum(h, -.006) + LIFT)[:, None]; V[q['V'][:, 0] < .004, 0] = 0      # thinning pulls some vertices off the seam
    Oz = lookup(O, np.interp(z, O.z, np.arange(len(O.z))), a)[1]; fr = lambda n: np.stack([np.cross(n, np.broadcast_to(V3(0, 0, 1), n.shape)), n, np.broadcast_to(V3(0, 0, 1), n.shape)], 1); unitf = lambda n: (lambda x: np.stack([x, n, np.cross(x, n)], 1))(unit(np.cross(n, V3(0, 0, 1)))); G = np.einsum('nji,njk->nik', unitf(N), unitf(Oz)); G = np.einsum('nij->nij', G); turn = lambda X: np.einsum('nij,nj->ni', G, X)
    nn = turn(q['N']); nn[V[:, 0] == 0, 0] = 0; w = step(.115, .055, h)[:, None]; add(V, q['F'], q['uv'], nn, np.c_[turn(q['T'][:, :3]), q['T'][:, 3]], full(skinw(P)) * w + solo(len(V), 'saddle') * (1 - w), LEATHER)
    # hands, sleeves, handles: rigid; the foot of the handle stays on the pommel
    q = src.hands; add(raised(q['V']), q['F'], q['uv'], q['N'] @ tilt.T, np.c_[q['T'][:, :3] @ tilt.T, q['T'][:, 3]], hand_w(q['W']), LEATHER)
    H = MG.HANDLE; seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(H, axis=0), axis=1))]
    def foot(P): d = np.stack([np.linalg.norm(P - x, axis=1) for x in H], 1).argmin(1); return step(0, .16, seg[d] + ((P - H[d]) @ unit(H[1] - H[0])).clip(-.03, .03) * (d < 3))
    for q in (src.grip, *src.metal): e = foot(q['V'])[:, None]; add(rigid(q['V']) + up * rise * e, q['F'], q['uv'], q['N'] @ tilt.T, np.c_[q['T'][:, :3] @ tilt.T, q['T'][:, 3]], solo(len(q['V']), 'saddle'), q['mat'])
    grip_end = raised(MG.HANDLE[1] + (.03, .02, .02))
    # straps
    J = [0, 2, 5, 7]; prof = np.array([(-1, -.9, -.8, -.6), (-.90, 1, -.3, .95), (.90, 1, .3, .95), (1, -.9, .8, -.6)])
    def ribbon(P, N, half, th, W, once=False):
        T = unit(np.gradient(P, axis=0)); N = unit(N - T * (N * T).sum(1, keepdims=True)); X = np.cross(N, T); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; L = src.len[-1]; m = s / 1.6 % (2 * L); back = m > L; m = np.where(back, 2 * L - m, m); n = len(P); g = lambda A: np.stack([[np.interp(m, src.len, A[:, j, c]) for j in J] for c in range(A.shape[2])], -1).transpose(1, 0, 2)
        uv = g(src.strap['uv']).reshape(-1, 2); t = np.einsum('nij,ncj->nci', src.sf, np.stack([src.strap['T'][:, j, :3] for j in J], 1)); t = np.stack([[np.interp(m, src.len, t[:, j, c]) for j in range(4)] for c in range(3)], -1).transpose(1, 0, 2); t[back, :, 2] *= -1; wd = np.repeat(np.array([src.strap['T'][3, j, 3] for j in J])[None], n, 0) * np.where(back, -1, 1)[:, None]
        V = (P[:, None] + X[:, None] * (prof[:, 0] * half)[None, :, None] + N[:, None] * (prof[:, 1] * th)[None, :, None]).reshape(-1, 3); nn = (X[:, None] * prof[None, :, 2, None] + N[:, None] * prof[None, :, 3, None]).reshape(-1, 3); tt = np.einsum('nci,nij->ncj', t, np.stack([X, N, T], 1)).reshape(-1, 3)
        F = np.array([f for i in range(n - 1) for j in range(3) for o in [i * 4 + j] for f in ((o, o + 1, o + 5), (o, o + 5, o + 4))]); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); F = F if (fn * nn[F[:, 0]]).sum() > 0 else F[:, ::-1]; add(V, F, uv, nn, np.c_[tt, wd.reshape(-1)], np.repeat(W, 4, 0), LEATHER, once)
    def stamp(q, p, n, t, size, W): n = unit(n - t * (n @ t)); R = np.stack([np.cross(n, t), n, t]); add(p + q['V'] * size @ R, q['F'], q['uv'], q['N'] @ R, np.c_[q['T'][:, :3] @ R, q['T'][:, 3]], np.repeat(W[None], len(q['V']), 0), MG.METAL)
    def path(knots, n, depth, lift):
        t = np.linspace(0, 1, len(knots)); x = np.linspace(0, 1, n); z, a = pchip(t, np.array(knots, float), x).T; P, N, _ = B.cast(z, a, depth, level=True); P[a > 179.9, 0] = 0; N[a > 179.9, 0] = 0; P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; return P + unit(N) * lift, unit(N)
    th = wide * .17; lift = LIFT + th * .9; ends = {}
    for part, n, depth in (('girth', 20, c['depth'][0]), ('breast', 22, c['depth'][0]), ('collar', 20, c['depth'][0] * .7), ('nose', 14, c['depth'][1])):
        if not c.get(part): continue
        P, N = path(c[part], n if not lod else n // 2, depth, lift); W = full(skinw(P)); f = .75 if part == 'nose' else 1.; ribbon(P, N, wide * f, th, W); ends[part] = (P, N, W)
        if lod: continue
        T = unit(np.gradient(P, axis=0)); i = {'nose': len(P) - 1, 'collar': len(P) * 5 // 12, 'breast': len(P) * 4 // 10, 'girth': len(P) // 4}[part]; stamp(src.ring if part == 'nose' else src.buckle, P[i], N[i], T[i], wide * f / .017, W[i])
    # rein: straight in the posed animal with a little slack, so the rest position of each vertex is found backwards through its bones
    pose = {n: euler(v) for n, v in c['pose'].items()}; Mw = {}
    for n in K.names: p = K.parent[n]; G0, X0 = Mw[p] if p else (np.eye(3), V3(0, 0, 0)); Mw[n] = (G0 @ pose.get(n, np.eye(3)), X0 + G0 @ (K.pos[n] - (K.pos[p] if p else 0)))
    A3 = np.stack([Mw[n][0] for n in K.names]); t3 = np.stack([Mw[n][1] - Mw[n][0] @ K.pos[n] for n in K.names]); lbs = lambda W: (np.einsum('nb,bij->nij', W, A3), W @ t3)
    P, N, W = ends.get('nose') or ends['breast']; e = len(P) - 1 if 'nose' in ends else 3; m = 26 if not lod else 9; x = np.linspace(0, 1, m); G1, g1 = lbs(W[e:e + 1].astype(float)); G2, g2 = lbs(solo(1, 'saddle').astype(float)); p1 = G1[0] @ (P[e] + N[e] * .01) + g1[0]; p0 = G2[0] @ grip_end + g2[0]
    L = np.linalg.norm(p1 - p0); Q = p0 + (p1 - p0) * x[:, None] + V3(.025, -.025, 0) * min(L, 2.) * (4 * x * (1 - x))[:, None]; WR = (solo(1, 'saddle') * (1 - x[:, None]) + W[e:e + 1] * x[:, None]).astype(float); Gm, gm = lbs(WR); R = np.linalg.solve(Gm, (Q - gm)[..., None])[..., 0]; ribbon(R, np.tile(unit(V3(.6, 1, 0)), (m, 1)), .010 if k * ride < 2 else .011, .003, F32(WR))
    # one mesh, scaled back to the size of the species' file
    o = np.cumsum([0] + [len(q['V']) for q in pieces]); m = {x: np.concatenate([q[x] for q in pieces]) for x in ('V', 'uv', 'N', 'T', 'W', 'mat', 'once')}; m['F'] = np.concatenate([q['F'] + i for q, i in zip(pieces, o)]); mm = np.zeros((len(m['V']), 4)); mm[m['F'].reshape(-1), 0] = np.where(np.repeat(m['mat'], 3) == MG.METAL, .12, 1); mm[:, 3] = 1
    eye = K.pos['POV'].copy(); meta = dict(gait='tack', detailNormal=.75, detailColor=0., detail=7.38, species=name + '_gear', pov=[round(float(x), 3) for x in eye], ride=dict(scale=ride, pose={n: [float(x) for x in (list(v) + [0, 0, 0])[:3]] for n, v in c['pose'].items()})); f = f'{OUT}/{name}_gear{".lod1" if lod else ""}.glb'
    write_glb(f, K, m, None, {}, meta, mm, 1 / ride); share_maps(f, bool(lod)); print(f'  eye {eye.round(2).tolist()}, ridge under the pommel {pn.round(2).tolist()}, saddle bone on {seat}')

def share_maps(path, bare):
    """Material with the maps of mount_gear, kept outside the GLB."""
    if bare: return
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); t = lambda i: dict(index=i)
    g.update(images=[dict(uri=f'gear_{k}.jpg', name=k) for k in ('color', 'normal', 'orm')], samplers=[dict(magFilter=9729, minFilter=9987)], textures=[dict(source=i, sampler=0) for i in range(3)], materials=[dict(name='skin', pbrMetallicRoughness=dict(baseColorTexture=t(0), metallicRoughnessTexture=t(2), metallicFactor=1.), normalTexture=t(1), occlusionTexture=t(2))])
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); r = b[20 + n:]; open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 20 + len(js) + len(r)) + struct.pack('<II', len(js), 0x4E4F534A) + js + r)

if __name__ == '__main__':
    import bpy
    LEATHER = MG.LEATHER; bpy.ops.wm.read_factory_settings(use_empty=True)
    for k in ('color', 'normal', 'orm'): shutil.copyfile(f'{WORK}/tex/{k}0.jpg', f'{OUT}/gear_{k}.jpg')
    src = [Source(0), Source(1)]
    for name in sys.argv[sys.argv.index('--') + 1:]: [build(name, l, src[l]) for l in (0, 1)]; finish.mark(name)
