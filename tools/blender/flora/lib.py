"""Shared mesh helpers for the flora build (plain numpy, runs in Blender's python and in system python3)."""
import json, os, subprocess, tempfile
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
PH = ROOT + '/assets-src/polyhaven/'
WORK = ROOT + '/assets-src/work/flora/'
UP = np.array([0., 1, 0])

# Texture array layers. Everything from leaf_broad on is alpha-tested leaf material, except coral.
LAYERS = ['bark', 'bark_palm', 'bark_fiber', 'boulder', 'moss1', 'moss2', 'log_a', 'log_b', 'stump', 'root', 'dry',
          'leaf_broad', 'leaf_small', 'leaf_needle', 'leaf_frond', 'leaf_big', 'leaf_ground',
          'coral', 'leaf_sea']  # sea floor life, see sea.py; coral is solid although it comes after leaf0
L = {n: i for i, n in enumerate(LAYERS)}
LEAF0 = L['leaf_broad']

_CT = {5121: 'u1', 5123: 'u2', 5125: 'u4', 5126: 'f4'}


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def load_gltf(name):
    """-> {node name: Mesh} with layer 0; Poly Haven files only (no node transforms but translation, ignored)."""
    d = PH + name + '/'
    g = json.load(open(d + name + '.gltf'))
    B = [open(d + b['uri'], 'rb').read() for b in g['buffers']]

    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(B[v['buffer']], _CT[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
    out = {}
    for n in g['nodes']:
        if 'mesh' not in n: continue
        for p in g['meshes'][n['mesh']]['primitives']:
            A = p['attributes']
            out[n['name'] if n['name'] not in out else n['name'] + '+'] = Mesh(acc(A['POSITION']), acc(A['NORMAL']), acc(A['TEXCOORD_0']), acc(p['indices']).reshape(-1, 3))
    return out


class Mesh:
    """col = (ao, tint, flutter, moss) in 0..1; lay = texture layer per vertex."""
    def __init__(s, pos=None, nor=None, uv=None, idx=None, col=None, lay=0):
        n = 0 if pos is None else len(pos)
        s.pos = np.zeros((0, 3)) if pos is None else np.asarray(pos, float)
        s.nor = np.zeros((n, 3)) if nor is None else np.asarray(nor, float)
        s.uv = np.zeros((n, 2)) if uv is None else np.asarray(uv, float)
        s.idx = np.zeros((0, 3), int) if idx is None else np.asarray(idx, int)
        s.col = np.tile([1., .5, 0, 0], (n, 1)) if col is None else np.broadcast_to(np.asarray(col, float), (n, 4)).copy()
        s.lay = np.full(n, lay, float) if np.isscalar(lay) else np.asarray(lay, float)

    @staticmethod
    def join(ms):
        ms = [m for m in ms if len(m.pos)]
        o = Mesh(); off = np.cumsum([0] + [len(m.pos) for m in ms])
        for k in ('pos', 'nor', 'uv', 'col', 'lay'): setattr(o, k, np.concatenate([getattr(m, k) for m in ms]))
        o.idx = np.concatenate([m.idx + b for m, b in zip(ms, off)])
        return o

    def tf(s, R=None, t=(0, 0, 0), k=1.):
        o = Mesh(s.pos * k, unit(s.nor / k), s.uv, s.idx, s.col, s.lay)
        if R is not None: o.pos = o.pos @ R.T; o.nor = o.nor @ R.T
        o.pos = o.pos + np.asarray(t); return o

    @property
    def tris(s): return len(s.idx)

    def simplify(s, target, err=.2):
        """meshoptimizer via node: keeps original vertices, respects uv/normal seams."""
        if s.tris <= target: return s
        # weld: some scans come with split vertices, which the simplifier treats as loose triangles
        _, first, inv = np.unique(np.round(np.concatenate([s.pos * 2e4, s.uv * 2e4], 1)).astype('i8'), axis=0, return_index=True, return_inverse=True)
        nor = np.zeros((len(first), 3)); np.add.at(nor, inv.ravel(), s.nor); s = Mesh(s.pos[first], unit(nor), s.uv[first], inv.ravel()[s.idx], s.col[first], s.lay[first])
        with tempfile.TemporaryDirectory() as d:
            np.concatenate([s.pos, s.nor, s.uv], 1).astype('<f4').tofile(d + '/v'); s.idx.astype('<u4').tofile(d + '/i')
            subprocess.run(['node', ROOT + '/tools/blender/flora/simplify.mjs', d + '/v', d + '/i', str(target), str(err), d + '/o'], check=True)
            idx = np.fromfile(d + '/o', '<u4').reshape(-1, 3).astype(int)
        return s.take(idx)

    def take(s, idx):
        u, inv = np.unique(idx, return_inverse=True)
        return Mesh(s.pos[u], s.nor[u], s.uv[u], inv.reshape(-1, 3), s.col[u], s.lay[u])


def roty(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def axis(v, a):
    v = unit(v); K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def grid(nu, nv, flip=False):
    """triangle indices of a (nv+1) x (nu+1) vertex grid, row-major along v"""
    a = np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)[None]; a = a.ravel(); b = a + 1; c = a + nu + 1; d = c + 1
    t = np.stack([a, b, d, a, d, c], 1).reshape(-1, 3)
    return t[:, ::-1] if flip else t


def tube(P, r, sides, lay, tile=1.2, col=(1, .5, 0, 0), wob=None):
    """Tapered tube along polyline P (n,3), radius r (n,), parallel-transport frames. wob(k, theta)->radius factor."""
    P = np.asarray(P, float); n = len(P); r = np.broadcast_to(r, n).astype(float)
    T = unit(np.gradient(P, axis=0)); u = unit(np.cross(T[0], [0.3, .1, 1.] if abs(T[0][1]) > .9 else UP)); U = []
    for t in T: u = unit(u - t * (u @ t)); U.append(u)
    U = np.array(U); W = np.cross(T, U)
    th = np.linspace(0, 2 * np.pi, sides + 1); c, s_ = np.cos(th), np.sin(th)
    N = U[:, None] * c[None, :, None] + W[:, None] * s_[None, :, None]
    R = r[:, None] * (np.ones((n, sides + 1)) if wob is None else wob(np.arange(n)[:, None], th[None]))
    pos = P[:, None] + N * R[..., None]
    # normals from the actual surface, so buttresses and flutes shade correctly
    dth = np.concatenate([pos[:, 1:2] - pos[:, -2:-1], pos[:, 2:] - pos[:, :-2], pos[:, 1:2] - pos[:, -2:-1]], 1)
    nn = unit(np.cross(dth, np.gradient(pos, axis=0))); nn *= np.sign((nn * N).sum(-1, keepdims=True) + 1e-6)
    L_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    rep = max(1, round(2 * np.pi * r.max() / tile))
    V = np.broadcast_to(L_[:, None], (n, sides + 1))
    if wob is not None: V = np.concatenate([np.zeros((1, sides + 1)), np.cumsum(np.linalg.norm(np.diff(pos, axis=0), axis=2), 0)]); V = V - V[-1:]; rep = round(rep * 1.6)  # flared base: follow the surface
    uv = np.stack([np.broadcast_to(th / (2 * np.pi) * rep, (n, sides + 1)), V / tile], -1)
    col = np.asarray(col, float)
    if col.ndim == 2: col = np.repeat(col[:, None], sides + 1, 1).reshape(-1, 4)
    return Mesh(pos.reshape(-1, 3), nn.reshape(-1, 3), uv.reshape(-1, 2), grid(sides, n - 1), col, lay)


def spline(P, n):
    """Catmull-Rom resample"""
    P = np.asarray(P, float); Q = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]])
    t = np.linspace(0, len(P) - 1 - 1e-6, n); i = t.astype(int); f = (t - i)[:, None]
    a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def blade(base, d, up, length, width, rect, segs=3, across=1, droop=0., fold=0., lay=0, col=(1, .5, .5, 0), taper=None, roll=0.):
    """Leaf/frond card: strip that starts at base, runs along d and bends toward -Y.
    rect = (u0, v0, u1, v1): texture rect, v runs base (v0) -> tip (v1), v measured from the image top."""
    d = unit(d); side = unit(np.cross(d, up))
    if roll: side = axis(d, roll) @ side
    n = unit(np.cross(side, d)); nv = across * (2 if fold else 1) if across == 1 else across
    t = np.linspace(0, 1, segs + 1); ang = droop * t
    # integrate a curve that bends in the (d, -UP) plane
    down = -UP - d * (-UP @ d); dl = np.linalg.norm(down); down = down / dl if dl > 1e-4 else -n
    D = d[None] * np.cos(ang)[:, None] + down[None] * np.sin(ang)[:, None]
    C = np.concatenate([[np.zeros(3)], np.cumsum((D[1:] + D[:-1]) / 2 * length / segs, 0)]) + base
    s = np.linspace(-1, 1, nv + 1); w = width / 2 * (np.ones(segs + 1) if taper is None else np.asarray(taper))
    Nn = unit(np.cross(side, D)); Nn *= np.sign((Nn @ n))[:, None] + 1e-9; Nn = unit(Nn)
    pos = C[:, None] + side[None, None] * (s[None] * w[:, None])[..., None] + Nn[:, None] * (np.abs(s)[None] * w[:, None] * fold)[..., None]
    nor = unit(Nn[:, None] - side[None, None] * (np.sign(s)[None, :, None] * fold)) * np.ones((segs + 1, nv + 1, 1))
    uv = np.stack(np.broadcast_arrays((rect[0] + (rect[2] - rect[0]) * (s * .5 + .5))[None], (rect[1] + (rect[3] - rect[1]) * t)[:, None]), -1)
    m = Mesh(pos.reshape(-1, 3), nor.reshape(-1, 3), uv.reshape(-1, 2), grid(nv, segs), col, lay)
    m.col[:, 2] *= np.repeat(t, nv + 1)
    return m
