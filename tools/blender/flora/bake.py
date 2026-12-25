"""Blender -b --factory-startup -P bake.py -- leaf_broad ...
Builds branchlets / fronds from single-leaf geometry and renders each atlas layer (1024 px, orthographic, Cycles)
to WORK/<layer>_c.png (albedo x cluster AO, alpha) and WORK/<layer>_n.png (view-space normal)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from lib import *

R = np.random.default_rng(7)
SRC = ['island', 'shrub_04', 'pachira', 'shrub_03', 'grass', 'flat']
# leaf rects in the 1024 px sources: u0, v_base, u1, v_tip
px = lambda *a: tuple(v / 398 for v in a)
ISLAND = [px(6, 158, 59, 8), px(66, 157, 135, 8), px(143, 144, 193, 11), px(205, 145, 260, 16), px(275, 165, 326, 7), px(5, 390, 73, 249), px(85, 397, 143, 230), px(167, 396, 225, 240)]
SAGE = [px(50, 130, 92, 36), px(206, 132, 246, 27), px(90, 366, 134, 252), px(147, 368, 194, 276), px(217, 352, 256, 270)]
PALMATE = [px(195, 181, 356, 15), px(200, 357, 362, 181)]


def leafs(M, rects, src, base, d, up, size, asp=.36, **k):
    q = rects[R.integers(len(rects))]
    M.append(blade(np.asarray(base, float), d, up, size, size * asp, q, 3, 1, lay=SRC.index(src), fold=.25, **k))


def twig(M, P, r0, r1, col=(.24, .17, .1)):
    M.append(tube(P, np.linspace(r0, r1, len(P)), 5, SRC.index('flat'), col=(*col, 1)))


def rnd(k=1.): return R.normal(size=3) * k


def spray(n_side, leaf, rects, src, asp, bend=.12, droop=.5, density=1., tilt=.5):
    """A leafy branchlet growing along +Y in a unit cell (x -.5...5, y 0..1), leaves mostly facing +Z."""
    M = []; Z = np.array([0, 0, 1.])
    main = spline([(0, 0, 0), (bend * .6, .3, .03), (bend * .2, .6, .05), (-bend * .3, .86, 0)], 14); twig(M, main, .010, .003)
    shoots = [(main, .3)]
    for i in range(n_side):
        t = .08 + .8 * (i + .5) / n_side; k = int(t * 13); s = 1 if i % 2 else -1
        ln = (.42 * np.sin(np.pi * min(1, .28 + t * .8)) + .05) * R.uniform(.85, 1.1); a = np.radians(R.uniform(38, 66))
        d = np.array([s * np.sin(a), np.cos(a), R.uniform(-.25, .35)]); P = spline([main[k], main[k] + d * ln * .5 + [0, .015, 0], main[k] + d * ln + [0, -.02, 0]], 8)
        twig(M, P, .005, .002); shoots.append((P, 0.))
    for P, t0 in shoots:
        ln = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); n = max(3, int(ln / leaf * 3.4 * density))
        for j in range(n):
            t = t0 + (1 - t0) * (j + R.uniform(0, .6)) / n; x = t * (len(P) - 1); i = min(int(x), len(P) - 2); p = P[i] + (P[i + 1] - P[i]) * (x - i); T = unit(P[i + 1] - P[i])
            s = 1 if j % 2 else -1; side = np.cross(Z, T) * s; a = np.radians(R.uniform(35, 75)) * (1 - .6 * t ** 4)
            d = unit(T * np.cos(a) + side * np.sin(a) + Z * R.uniform(-.25, .45)); z = R.uniform(.72, 1.1) * leaf
            v = R.uniform(.72, 1.12); leafs(M, rects, src, p, d, unit(Z + rnd(tilt)), z, asp, droop=R.uniform(0, droop), col=(v, v * R.uniform(.94, 1.05), v * .92, 1))
        leafs(M, rects, src, P[-1], unit(P[-1] - P[-2]), Z, leaf, asp, col=(1.05, 1.08, .95, 1))
    return Mesh.join(M)


def rosettes(n, size, spread=.33):
    """palmate leaves on long petioles radiating from a few nodes"""
    M = []; Z = np.array([0, 0, 1.]); stem = spline([(0, 0, 0), (.03, .3, .02), (-.02, .62, .03)], 10); twig(M, stem, .012, .005, (.2, .26, .1))
    for i in range(n):
        t = .2 + .75 * i / n; p = stem[int(t * 9)]; a = i * 2.4; tip = np.array([np.cos(a) * spread * np.sqrt((i + .5) / n) * 1.1, .5 + np.sin(a) * .36 * np.sqrt((i + .5) / n), R.uniform(0, .25)])
        twig(M, spline([p, (p + tip) / 2 + [0, .05, .03], tip], 7), .004, .0025, (.24, .34, .12))
        q = PALMATE[i % 2]; d = unit([np.cos(a) * .8, np.sin(a) + .2, -.15]); v = R.uniform(.8, 1.2)
        M.append(blade(tip - d * size * .3, d, unit(Z + rnd(.3)), size, size * .95, q, 4, 4, lay=2, droop=R.uniform(.2, .7), col=(v, v, v * .95, 1)))
    return Mesh.join(M)


def bipinnate(npin, nl):
    """acacia: flat feathery compound leaves along thorny twigs; leaflets are real little blades"""
    M = []; Z = np.array([0, 0, 1.]); main = spline([(0, 0, 0), (.05, .35, .02), (-.03, .7, .02), (.02, .93, 0)], 14); twig(M, main, .009, .003, (.3, .22, .15))
    for i in range(40):
        t = .05 + .93 * i / 40; k = main[int(t * 13)]; s = 1 if i % 2 else -1; a = np.radians(R.uniform(35, 80)); d = np.array([s * np.sin(a), np.cos(a), R.uniform(-.2, .3)]); ln = R.uniform(.12, .3) * (1.15 - .4 * t)
        P = spline([k, k + d * ln * .5, k + d * ln + [0, -.03, 0]], npin + 2); twig(M, P, .003, .0015, (.35, .38, .16))
        for j in range(2, npin + 2):
            T = unit(P[j] - P[j - 1])
            for ss in (1, -1):
                sd = unit(np.cross(Z, T) * ss + T * .5 + rnd(.12)); pl = ln * .36 * np.sin(np.pi * (.2 + .7 * j / (npin + 2)))
                for q in range(nl // 2):
                    u = (q + 1) / (nl // 2); c = P[j] + sd * pl * u
                    for s3 in (1, -1):
                        dd = unit(np.cross(Z, sd) * s3 + sd * .35 + rnd(.1)); g = R.uniform(.75, 1.15); w = R.random() < .05
                        M.append(blade(c, dd, Z + rnd(.3), .017, .0062, (0, 0, 1, 1), 1, 1, lay=5, taper=[.8, .7], col=(.5, .42, .12, 1) if w else (.20 * g, .30 * g, .085 * g, 1)))
    return Mesh.join(M)


def araucaria():
    """rope-like branchlets clothed in stiff overlapping scale needles"""
    M = []; Z = np.array([0, 0, 1.]); main = spline([(0, 0, 0), (.03, .35, .02), (-.02, .68, .04), (0, .95, .06)], 26); ropes = [(main, .034)]
    for i in range(20):
        t = .06 + .78 * i / 20; k = main[int(t * 25)]; s = 1 if i % 2 else -1; a = np.radians(R.uniform(42, 62)); ln = .46 * (1.05 - t * .72) * R.uniform(.85, 1.08); d = np.array([s * np.sin(a), np.cos(a), R.uniform(-.12, .15)])
        ropes.append((spline([k, k + d * ln * .55, k + d * ln + [0, .09 * ln / .3, .03]], 16), .027))
    for P, ln in ropes:
        L_ = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); n = int(L_ / .0042); twig(M, P, .006, .003, (.22, .2, .08))
        for j in range(n):
            t = j / n; x = t * (len(P) - 1); i = min(int(x), len(P) - 2); T = unit(P[i + 1] - P[i]); p = P[i] + (P[i + 1] - P[i]) * (x - i)
            o = axis(T, j * 2.39996) @ unit(np.cross(T, Z)); d = unit(T * .95 + o * .8); g = R.uniform(.7, 1.15) * (.82 + .4 * t)
            M.append(blade(p, d, o, ln * (1.1 - .45 * t ** 3), .0125, (0, 0, 1, 1), 2, 1, lay=5, taper=[1, .8, .1], droop=-.35, fold=.3, col=(.10 * g, .19 * g, .062 * g, 1)))
    return Mesh.join(M)


def vine(rects, src, leaf, n=34):
    """hanging strand: grows along +Y (= downwards in the game), unit length 1, width .25"""
    M = []; Z = np.array([0, 0, 1.])
    for s in range(2):
        P = spline([(R.uniform(-.03, .03), 0, 0)] + [(R.uniform(-.035, .035), y, R.uniform(-.02, .02)) for y in (.25, .5, .75)] + [(R.uniform(-.03, .03), 1 - .12 * s, 0)], 40); twig(M, P, .0045, .002, (.26, .22, .1))
        for j in range(n):
            t = (j + R.random()) / n; p = P[int(t * 39)]; sd = 1 if j % 2 else -1; a = np.radians(R.uniform(20, 80)); d = unit([sd * np.sin(a), np.cos(a), R.uniform(0, .4)])
            v = R.uniform(.7, 1.2); leafs(M, rects, src, p, d, unit(Z + rnd(.35)), leaf * R.uniform(.6, 1.05), .6 if src == 'shrub_03' else .38, droop=.5, col=(v, v, v * .9, 1))
    return Mesh.join(M)


HEART = [(q[0] / 398, q[1] / 398, q[2] / 398, q[3] / 398) for q in [(126, 138, 204, 46), (10, 250, 126, 122), (183, 225, 236, 150), (188, 362, 300, 238)]]


def frond(kind):
    """fronds along +Y, length 1, max half width .125 (cell 256 x 1024)"""
    M = []; Z = np.array([0, 0, 1.]); W = .12
    rach = spline([(0, 0, 0), (.004, .3, .01), (-.004, .65, .01), (0, .985, 0)], 40); g0 = dict(palm=(.30, .34, .12), tfern=(.20, .13, .05), cycad=(.30, .33, .10), fern=(.17, .16, .05))[kind]
    twig(M, rach, dict(palm=.007, tfern=.005, cycad=.005, fern=.003)[kind], .001, g0)
    at = lambda t: rach[min(int(t * 39), 38)]
    def lb(p, d, up, ln, w, c, **k): M.append(blade(p, d, up, ln, w, (0, 0, 1, 1), k.pop('segs', 3), 1, lay=5, col=(*c, 1), **k))
    if kind == 'palm':
        n = 62
        for i in range(n):
            t = .1 + .895 * i / n; ln = W * 1.2 * np.sin(np.pi * np.clip(.2 + t * .72, 0, 1)) ** .7
            for s in (1, -1):
                a = np.radians(58 - 34 * t + R.normal() * 5); g = R.uniform(.8, 1.2); br = R.random() < .04
                lb(at(t), unit([s * np.sin(a), np.cos(a), R.uniform(-.1, .5)]), unit(Z + [s * -.5, 0, 0]), ln * R.uniform(.88, 1.05), .0105, (.40, .33, .12) if br else (.125 * g, .235 * g, .05 * g), taper=[.7, 1, .8, .05], droop=R.uniform(.1, .6), fold=.35, segs=3)
    if kind == 'cycad':
        n = 88
        for i in range(n):
            t = .1 + .89 * i / n; ln = W * 1.12 * np.clip(np.sin(np.pi * (.12 + t * .84)) * 1.5, .15, 1)
            for s in (1, -1):
                a = np.radians(72 - 30 * t + R.normal() * 2); g = R.uniform(.85, 1.15)
                lb(at(t), unit([s * np.sin(a), np.cos(a), .35]), unit(Z + [s * -.4, 0, 0]), ln, .0072, (.085 * g, .185 * g, .055 * g), taper=[.8, 1, .1], droop=.1, fold=.3, segs=2)
    if kind in ('tfern', 'fern'):
        # bipinnate: pinnae with toothed leaflets
        n = 38 if kind == 'tfern' else 42
        for i in range(n):
            t = .1 + .88 * i / n; prof = np.sin(np.pi * np.clip(.16 + t * .82, 0, 1)) ** .8; ln = W * 1.12 * prof * (1 if kind == 'tfern' else .95) + .004
            for s in (1, -1):
                a = np.radians((74 if kind == 'tfern' else 80) - 26 * t + R.normal() * 3); d = unit([s * np.sin(a), np.cos(a), R.uniform(0, .2)]); p = at(t); m = max(4, int(ln / .0068)); g1 = R.uniform(.82, 1.15); yel = R.random() * .25
                twig(M, spline([p, p + d * ln * .5, p + d * ln], 4), .0016, .0006, (.16, .19, .05))
                for j in range(m):
                    u = (j + .5) / m; c = p + d * ln * u; w = .019 * (1 - u ** 1.6 * .82) * (.5 + .5 * prof) * (1.05 if kind == 'tfern' else .92)
                    for s2 in (1, -1):
                        e = np.cross(Z, d) * s2; g = g1 * R.uniform(.85, 1.12); base = (.10 + .06 * yel, .215, .045) if kind == 'tfern' else (.125 + .07 * yel, .26, .05)
                        lb(c, unit(e * .9 + d * .42 + [0, 0, R.uniform(-.1, .2)]), Z + rnd(.12), w, .0078, tuple(b * g for b in base), taper=[1, .95, .25], segs=2, droop=.2)
    return Mesh.join(M)


def grass(names, n, tall, w=.22):
    G = {k: v for k, v in load_gltf('grass_medium_01').items() if any(q in k for q in names)}; ks = list(G); M = []
    for i in range(n):
        m = G[ks[R.integers(len(ks))]]; h = m.pos[:, 1].max(); k = tall * R.uniform(.7, 1.05) / h
        x = R.normal() * w * .45; x = np.clip(x, -w, w); q = m.tf(roty(R.uniform(0, 6.28)), k=k); q.pos[:, 0] = q.pos[:, 0] * .8 + x; q.pos[:, 2] += R.uniform(-.2, .2)
        v = R.uniform(1.3, 2.); q.col[:] = (v, v, v, 1); q.lay[:] = 4; M.append(q)
    return Mesh.join(M)


def fit(m, w, h):
    """scale into a cell of w x h (centre x), base at y=0"""
    lo, hi = m.pos.min(0), m.pos.max(0); k = min(w / (2 * max(abs(lo[0]), abs(hi[0]))), h / hi[1]) * .97
    o = m.tf(k=k); o.pos[:, 1] = np.maximum(o.pos[:, 1], 0.002); return o


ROT = np.array([[0, 1., 0], [-1, 0, 0], [0, 0, 1]])
CELLS = {
    # layer -> [(mesh builder, x centre, y base, w, h)] in the unit square, y up
    'leaf_broad': lambda: [(spray(12, .165, ISLAND, 'island', .40, density=1.35), .25, .5, .5, .5), (spray(15, .145, ISLAND, 'island', .40, bend=-.2, density=1.3), .75, .5, .5, .5),
                           (rosettes(14, .42), .25, 0, .5, .5), (rosettes(19, .36, .36), .75, 0, .5, .5)],
    'leaf_small': lambda: [(spray(16, .092, ISLAND, 'island', .45, density=1.35), .25, .5, .5, .5), (spray(18, .084, ISLAND, 'island', .45, bend=-.15, density=1.35), .75, .5, .5, .5),
                           (bipinnate(6, 14), .25, 0, .5, .5), (bipinnate(7, 14), .75, 0, .5, .5)],
    'leaf_needle': lambda: [(araucaria(), .25, .5, .5, .5), (spray(13, .12, SAGE, 'shrub_04', .42, density=1.1), .75, .5, .5, .5),
                            ('r', vine(HEART, 'shrub_03', .085), .25, .25), ('r', vine(ISLAND, 'island', .09, 40), 0, .25)],
    'leaf_frond': lambda: [(frond(k), .125 + .25 * i, 0, .25, 1) for i, k in enumerate(['palm', 'tfern', 'cycad', 'fern'])],
    'leaf_ground': lambda: [(grass(['tall', 'mid'], 60, 1.0), .25, .5, .5, .5), (grass(['tall_', 'large'], 46, 1.0), .75, .5, .5, .5),
                            (grass(['mid', 'large', 'small'], 60, .6), .25, 0, .5, .5), (spray(6, .1, SAGE, 'shrub_04', .42, density=.55, tilt=.8), .75, 0, .5, .5)],
}


def build(layer):
    ms = []
    for c in CELLS[layer]():
        if c[0] == 'r':  # horizontal strand: grows along +X
            m = fit(c[1], c[3], 1.); m = m.tf(ROT); m.pos += [0, c[2] + c[3] / 2, 0]
        else: m = fit(c[0], c[3], c[4]); m.pos += [c[1], c[2], 0]
        print(layer, 'cell', m.tris, flush=True); ms.append(m)
    return Mesh.join(ms)


def render(layer):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; m = build(layer)
    me = bpy.data.meshes.new('m'); me.from_pydata(m.pos.tolist(), [], m.idx.tolist())
    uv = me.uv_layers.new(name='uv'); f = m.uv[m.idx.ravel()].copy(); f[:, 1] = 1 - f[:, 1]; uv.data.foreach_set('uv', f.ravel())
    ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', m.col.ravel())
    ob = bpy.data.objects.new('m', me); sc.collection.objects.link(ob); me.polygons.foreach_set('material_index', m.lay[m.idx[:, 0]].astype('i4')); me.shade_smooth()
    mats = []
    for s in SRC:
        mt = bpy.data.materials.new(s); mt.use_nodes = True; N = mt.node_tree.nodes; K = mt.node_tree.links; N.clear(); out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); mix = N.new('ShaderNodeMixShader'); tr = N.new('ShaderNodeBsdfTransparent')
        at = N.new('ShaderNodeAttribute'); at.attribute_name = 'col'; ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .07; ao.samples = 8
        mul = N.new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'; rng = N.new('ShaderNodeMapRange'); rng.inputs['To Min'].default_value = .38; K.new(ao.outputs['AO'], rng.inputs['Value'])
        if s != 'flat':
            t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{WORK}src_{s}.png'); K.new(t.outputs['Color'], mul.inputs[0]); K.new(at.outputs['Color'], mul.inputs[1]); K.new(t.outputs['Alpha'], mix.inputs[0]); c = mul.outputs[0]
        else: c = at.outputs['Color']; mix.inputs[0].default_value = 1
        m2 = N.new('ShaderNodeVectorMath'); m2.operation = 'SCALE'; K.new(c, m2.inputs[0]); K.new(rng.outputs[0], m2.inputs['Scale'])
        ge = N.new('ShaderNodeNewGeometry'); ma = N.new('ShaderNodeVectorMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = (.5,) * 3; ma.inputs[2].default_value = (.5,) * 3; K.new(ge.outputs['Normal'], ma.inputs[0])
        K.new(em.outputs[0], mix.inputs[2]); K.new(tr.outputs[0], mix.inputs[1]); K.new(mix.outputs[0], out.inputs[0]); me.materials.append(mt); mats.append((K, em, m2.outputs[0], ma.outputs[0]))
    me.update()
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 1; co = bpy.data.objects.new('c', cam); co.location = (.5, .5, 5); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = False; sc.cycles.transparent_max_bounces = 48; sc.cycles.max_bounces = 0; sc.cycles.filter_width = 1.0
    sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.resolution_percentage = 100; sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '8'
    for k, vt in (('c', 'Standard'), ('n', 'Raw')):
        for K, em, a, b in mats: K.new(a if k == 'c' else b, em.inputs['Color'])
        sc.view_settings.view_transform = vt; sc.render.filepath = f'{WORK}{layer}_{k}.png'; bpy.ops.render.render(write_still=True)


for l in sys.argv[sys.argv.index('--') + 1:]: render(l)
