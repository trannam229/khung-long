"""python3 textures.py src   : leaf photos -> RGBA sources (alpha rebuilt from the UV outline / black key) in WORK
   python3 textures.py pack  : all layers -> public/models/flora/{c,n}_<i>.webp  (c = colour dilated, n = normal.xy + alpha|roughness)"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from lib import *
import sea

S = 1024
OUT = ROOT + '/public/models/flora/'
os.makedirs(WORK, exist_ok=True)


def img(p, size=S): return np.asarray(Image.open(p).convert('RGB').resize((size, size), Image.LANCZOS), float) / 255
def ph(n, kind, t=None): return img(f'{PH}{n}/textures/{t or n}_{kind}_1k.jpg')
def sat8(a): return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1'))


def uv_alpha(name, only=None):
    """Alpha mask = union of the scan's own UV triangles (the JPG release dropped the alpha channel)."""
    k = 4; im = Image.new('L', (S * k, S * k)); d = ImageDraw.Draw(im)
    for n, m in load_gltf(name).items():
        if only and only not in n: continue
        for t in m.uv[m.idx] * S * k: d.polygon([tuple(p) for p in t], fill=255)
    return np.asarray(im.resize((S, S), Image.BOX), float) / 255


def black_key(c): return np.clip((c.max(-1) - .06) * 9, 0, 1)


def dilate(rgb, a):
    """push-pull fill: transparent texels take the colour of the nearest opaque ones, so mips do not bleed"""
    lv = [(rgb * a[..., None], a)]
    while lv[-1][1].shape[0] > 1:
        c, w = lv[-1]; f = lambda x: (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4
        lv.append((f(c), f(w)))
    c = lv[-1][0] / max(lv[-1][1].max(), 1e-6)
    for pc, pw in lv[-2::-1]:
        up = np.asarray([np.asarray(Image.fromarray(c[..., i].astype('f4')).resize(pw.shape[::-1], Image.BILINEAR)) for i in range(c.shape[-1])]).transpose(1, 2, 0)
        w = np.clip(pw, 0, 1)[..., None]; c = np.where(w > 1e-4, pc / np.maximum(w, 1e-4), 0) * np.minimum(w * 4, 1) + up * (1 - np.minimum(w * 4, 1))
    return c


def noise(seed, fx, fy, octaves=5):
    """tileable value noise, S x S"""
    r = np.random.default_rng(seed); o = np.zeros((S, S)); amp = 1; tot = 0
    for _ in range(octaves):
        g = r.random((fy, fx)); g = np.pad(g, ((0, 1), (0, 1)), 'wrap')
        y, x = np.mgrid[0:S, 0:S] / S; x = x * fx; y = y * fy; i, j = x.astype(int), y.astype(int); f, h = x - i, y - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h)
        o += amp * ((g[j, i] * (1 - f) + g[j, i + 1] * f) * (1 - h) + (g[j + 1, i] * (1 - f) + g[j + 1, i + 1] * f) * h); tot += amp; amp *= .55
        fx = min(fx * 2, 512); fy = min(fy * 2, 512)
    return o / tot


def height_normal(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    return unit(np.stack([-gx, gy, np.ones_like(h)], -1)) * .5 + .5


def fiber():
    """tree-fern trunk: matted dark rootlets with frond scars"""
    f = noise(1, 64, 5) * .6 + noise(2, 28, 9) * .4; f = (f - f.min()) / np.ptp(f)
    y, x = np.mgrid[0:S, 0:S] / S; scar = np.zeros((S, S)); q = np.random.default_rng(5)
    for row in range(6):
        for k in range(4):
            jx, jy, js = q.uniform(-.03, .03), q.uniform(-.035, .035), q.uniform(.2, .8); cx = (k + (row % 2) * .5) / 4 + jx; cy = (row + .5) / 6 + jy; dx = (x - cx + .5) % 1 - .5; dy = (y - cy + .5) % 1 - .5
            r = np.hypot(dx / .055, dy / .05); scar = np.maximum(scar, js * (np.exp(-(r + f * .7 - 1.1) ** 2 * 9) * .7 - np.exp(-(r / .55) ** 4) * .5))
    h = np.clip(f + scar * .7, 0, 1.6); v = np.clip(h, .05, 1.3)[..., None]
    c = np.array([.40, .27, .17]) * v ** 1.2 * .95 + np.array([.05, .06, .02]) * noise(5, 6, 6)[..., None]
    return c, height_normal(h, 7), .92 - .12 * f


def src():
    c = ph('island_tree_02', 'diff', 'island_tree_02_leaves'); save_src('island', c, black_key(c))
    c = ph('grass_medium_01', 'diff'); save_src('grass', c, black_key(c))
    for n, only in [('shrub_04', None), ('shrub_03', None), ('anthurium_botany_01', None), ('calathea_orbifolia_01', None)]: save_src(n, ph(n, 'diff'), uv_alpha(n, only))
    save_src('pachira', ph('pachira_aquatica_01', 'diff', 'pachira_aquatica_01_leaves'), uv_alpha('pachira_aquatica_01', 'leaves'))


def save_src(n, c, a): sat8(np.dstack([dilate(c, a), a])).save(f'{WORK}src_{n}.png')


def rgba(p, s=None):
    im = Image.open(p).convert('RGBA'); a = np.asarray(im, float) / 255
    if s:
        k = im.width // s; a = a.reshape(s, k, s, k, 4).mean((1, 3))
    return a


def grade(n, c):
    """procedural greens were authored too bright: pull them to measured leaf albedo (gain is on sRGB values)"""
    g = np.ones((S, S, 3)); H = S // 2
    if n == 'leaf_frond': g[:] = [.80, .77, .84]; g[:, 768:] = [.70, .70, .84]
    if n == 'leaf_small': g[H:] = [.72, .68, .84]; g[:H] = [.88, 1, .9]
    if n == 'leaf_needle': g[:H, :H] = [.74, .76, .84]; g[H:] = [.62, .70, .72]
    if n == 'leaf_broad': g[:H] = [.9, 1.02, .9]
    return c * g


def put(name, c, n, b):
    """c rgb, n rgb-encoded normal, b = alpha or roughness"""
    i = L[name]; sat8(c).save(f'{OUT}c_{i}.webp', quality=88, method=6)
    sat8(np.dstack([n[..., 0], n[..., 1], b])).save(f'{OUT}n_{i}.webp', lossless=True, quality=60, method=4, exact=True)
    print(name, i, [os.path.getsize(f'{OUT}{k}_{i}.webp') // 1024 for k in 'cn'], 'KB', flush=True)


def pack(names):
    T = ROOT + '/public/tex/'
    def scan(n, t=None, gain=1., arm='arm', sat=1.):
        o = ph(n, arm, t); ao, ro = (o[..., 0], o[..., 1]) if arm == 'arm' else (np.ones((S, S)), o[..., 0])
        c = ph(n, 'diff', t) * gain * (.35 + .65 * ao[..., None]); g = c.mean(-1, keepdims=True); return np.clip(g + (c - g) * sat, 0, 1), ph(n, 'nor_gl', t), ro
    J = {
        'bark': lambda: scan('island_tree_02', 'island_tree_02_branches', gain=np.array([.86, .80, .73])),
        'bark_palm': lambda: (img(T + 'palm_bark/diff.jpg') * [1.15, 1.12, 1.05], img(T + 'palm_bark/nor.jpg'), img(T + 'palm_bark/arm.jpg')[..., 1]),
        'bark_fiber': fiber,
        'boulder': lambda: scan('boulder_01'), 'moss1': lambda: scan('rock_moss_set_01', arm='rough', sat=.55), 'moss2': lambda: scan('rock_moss_set_02', arm='rough', sat=.65),
        'log_a': lambda: scan('dead_tree_trunk_02'), 'log_b': lambda: scan('dead_tree_trunk'), 'stump': lambda: scan('tree_stump_01'),
        'root': lambda: scan('root_cluster_01'), 'dry': lambda: scan('namaqualand_cliff_01'), 'coral': sea.coral,
    }
    for n in names or LAYERS:
        if n == 'leaf_sea': sea.leaf_sea()
        if n in J: put(n, *J[n]()); continue
        if n == 'leaf_big':
            c = np.zeros((S, S, 3)); nn = c.copy(); a = np.zeros((S, S)); H = S // 2
            for k, (s, d) in enumerate([('anthurium_botany_01', 'anthurium_botany_01'), ('calathea_orbifolia_01', 'calathea_orbifolia_01'), ('pachira', 'pachira_aquatica_01'), ('shrub_03', 'shrub_03')]):
                q = rgba(f'{WORK}src_{s}.png', H); w = (slice(k // 2 * H, k // 2 * H + H), slice(k % 2 * H, k % 2 * H + H))
                c[w] = q[..., :3]; a[w] = q[..., 3]; nn[w] = img(f'{PH}{d}/textures/{d}{"_leaves" if s == "pachira" else ""}_nor_gl_1k.jpg', H)
        else:
            q = rgba(f'{WORK}{n}_c.png', S); g = rgba(f'{WORK}{n}_n.png', S); a = q[..., 3]; q[..., :3] = grade(n, q[..., :3])
            if n == 'leaf_ground':  # ragged tuft feet instead of a straight cut
                r = np.random.default_rng(3); col = np.repeat(r.random(S // 4), 4) ** 1.5 * 70 + np.repeat(r.random(S // 32), 32) * 22
                for (y, x) in ((0, 0), (0, S // 2), (S // 2, 0)):
                    yy = (y + S // 2 - np.arange(S))[:, None]; m = (yy > 0) & (yy < col[None]); m[:, :x] = False; m[:, x + S // 2:] = False; a[m] = 0
            c = dilate(q[..., :3], a); nn = dilate(g[..., :3], g[..., 3])
        put(n, c, nn, a)


if __name__ == '__main__':
    src() if sys.argv[1] == 'src' else pack(sys.argv[2:])
