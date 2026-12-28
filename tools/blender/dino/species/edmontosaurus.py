"""Edmontosaurus (Ugrunaaluk), the duck-billed grazer of arctic Alaska, 9 m. The Parasaurolophus without its tube: long low skull that ends in a broad flat bill,
a small fleshy comb on the crown, a heavier trunk and a deeper neck; plain slate and buff instead of stripes."""
from lib import *
from _quad import lids
import parasaurolophus as pp
from parasaurolophus import ANKLE, BALL, DENSE, DETAIL, HEAD, HIP, JAW, KEEP_DENSE, KNEE, PITCH, TRIS, UV, VOXEL, VOXEL1, back_y, base

SCALE = .90
META = dict(length=9.0, height=3.2, gait='quad', headSize=1.0)
FACE = ((0, 2.80, 3.95), .80)
def heavy(r):
    q = lambda *v: float(np.interp(r[2], [-5, -2.5, -.5, .8, 1.8, 2.9, 3.4], v)); return (*r[:3], r[3] * q(1.2, 1.18, 1.14, 1.15, 1.18, 1.26, 1.22), r[4] * q(.9, 1.0, 1.05, 1.10, 1.14, 1.18, 1.12), r[5] * q(1., 1.0, .94, .87, .88, 1.06, 1.12), *r[6:])
pp.BODY[:] = [heavy(r) for r in pp.BODY]
pp_head = pp.head; HK = 1.24                          # a big horse-like head
def rig(K): pp.JAW = tuple(HK * j for j in JAW); pp.rig(K); pp.JAW = JAW

def warp(r):
    """Skull frame of the Parasaurolophus -> longer snout, bill much wider."""
    r = list(r); z = r[2]; s = float(np.interp(z, [.42, .62, .80], [1., 1.14, 1.42])); r[0] *= s; r[2] = z + .15 * max(0., z - .30)
    if len(r) > 3: r[3] *= s
    if len(r) > 5: r[4] *= float(np.interp(z, [.3, .5, .7], [1, 1.16, 1.05]))
    return r
def head(S):
    tube, line, blob = S.tube, S.line, S.blob; skip = ('crest', 'crest_ridge', 'crest_groove', 'nuchal')
    S.tube = lambda n, rows, *a, **k: None if n in skip else tube(n, rows if 'line' in a else [warp(r) for r in rows], *a, **k)
    S.line = lambda n, pts, *a, **k: None if n in skip else line(n, [warp(p) for p in pts], *a, **k)
    S.blob = lambda n, c, *a, **k: blob(n, warp(c), *a, **k)
    at = S.at; S.at = lambda o, *a, **k: at(o, *a, **({'scale': HK} if o is HEAD else {}), **k)
    try: pp_head(S)
    finally: del S.tube, S.line, S.blob, S.at
    with S.at(HEAD, PITCH, scale=HK):
        S.plate('comb', [(.02 + .165 * math.cos(a), .05 + .195 * math.sin(a)) for a in np.linspace(-.2, math.pi + .3, 18)], (0, 0, 0), 'head', rim=.010, mid=.040, soft=.09, k=.05)
        for a in (.02, .09, .15): S.line('comb_fold', [(.05, .13, a), (.05, .17, a - .012), (.04, .21, a - .024)], -.006, .012)
        S.muscle('crown', [(.05, .02, -.22), (.07, .10, -.06), (.05, .11, .12)], .06, 'head', .07, tendon=.4); S.blob('nose_fold', (.070, -.040, .62), (.030, .045, .13), 'head', .05, pitch=22, yaw=6)      # loose skin over the long nose
pp.head = head
sculpt = pp.sculpt

def paint(T):
    P = T.P; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up = T.up; head = T.region('head'); jaw = T.region('jaw'); w0 = T.skin; body = 1 - T.region('head', 'jaw', 'foot', 'toe*', 'hand', 'finger'); n, n2 = T.noise(.8, 4), T.noise(3.0, 4, seed=2); g = T.noise(7, 4, seed=8)
    # slate-brown back, buff belly; a soft broken saddle and pale flecks along the flank
    blotch = step(.0, .45, T.noise(.9, 4, seed=2, stretch=(1, .6, 1.6)) + .35 * up) * step(-.25, .35, up + .35 * n) * body; fleck = step(.25, .42, T.noise(3.4, 3, seed=6)) * step(.55, .0, np.abs(up - .15)) * body * step(1.4, 1.9, y)
    d = skin(T, '#534a3d', '#80715a', '#c9b999', blotch * .50, '#3b342a', scale=.021, wrinkle=.8, feature=.35, grain=.35, mud='#948e82', mud_height=.18, claw=('#1d1a18', '#5a5148'), iris=('#a8702a', '#3a1c08'), pupil=.30, slit=.3, rough=.66); c = d['color']; w = 1 - T.mouth; c[:] = mix(c, rgb('#b8ac94') * (1 + .2 * g)[:, None], fleck * .30 * w0)
    q = (P - F32(HEAD)) @ F32(rot(PITCH)) / HK; q[:, 0] = np.abs(q[:, 0]); hz, hy = q[:, 2], q[:, 1]
    c[:] = mix(c, rgb('#544c41') * (1 + .3 * g)[:, None], step(-.02, .10, hy - np.interp(hz, [-.1, .2, .5, .8], [.02, .06, -.03, -.14])) * head * .65 * w0); ch = step(.0, -.14, hy - np.interp(hz, [0, .5], [.02, -.04])) * np.clip(head + jaw, 0, 1) * step(.70, .50, hz); c[:] = mix(c, rgb('#bfb092') * (1 + .3 * g)[:, None], ch * .75 * w0)
    # slate bill with a worn pale edge
    bill = step(.74, .84, hz + .02 * g) * np.clip(head + jaw * step(.1, .2, hz), 0, 1); f = T.noise(30, 3, stretch=(1, 1, .2)); c[:] = mix(c, mix(np.tile(rgb('#3f3930'), (len(z), 1)), rgb('#736852'), np.clip(step(-.2, .7, g) * .6 + .5 * step(1.02, 1.14, hz), 0, 1)) * (1 + .25 * f)[:, None], bill * .92 * w * w0); d['rough'] = mix(d['rough'], .38, bill * w * w0); d['height'] = mix(d['height'], .0015 * f, bill)
    comb = step(.030, -.004, T.dist('comb', False)) * step(.115, .15, hy + .04 * np.abs(hz - .02)) * w0; c[:] = mix(c, mix(rgb('#74392b')[None], rgb('#a35b43')[None], step(-.3, .5, g + 3 * (hy - .22))[:, None]) * (1 + .35 * T.noise(22, 4))[:, None], comb * .80); d['rough'] = mix(d['rough'], .50, comb); d['height'] = mix(d['height'], .004 * T.noise(30, 3), comb * .7)
    thr = T.region('throat', 'neck3', 'neck4') * step(.1, -.5, up); c[:] = mix(c, rgb('#d3c8b0') * (1 + .3 * g)[:, None], thr * .5 * w0); c[:] = mix(c, c * .15, step(.008, -.003, T.dist('nostril', False)) * w0); d['height'] *= (1 - .35 * head) * step(-.007, .025, T.dist('almond', False))
    fr = step(.02, .05, y - back_y(z)) * step(.05, .02, x) * step(2.6, 2.4, z); c[:] = mix(c, rgb('#453e34') * (1 + .4 * g)[:, None], fr * .6 * w0); frost = step(.62, .97, up + .45 * T.noise(3.5, 4, seed=12)) * step(1.9, 2.4, y) * body * w0; c[:] = mix(c, rgb('#d2d8dd'), frost * .08); d['rough'] = mix(d['rough'], .85, frost * .4)
    lids(T, d, .050 * HK); return d

def clips(A): o = pp.clips(A); q = math.sqrt(SCALE); r = lambda s: round(s * q, 3); A.meta['walkSpeed'] *= 1.45 / r(1.45); A.meta['runSpeed'] *= .56 / r(.56); return dict(o, walk=(r(1.45), *o['walk'][1:]), run=(r(.56), *o['run'][1:]))
