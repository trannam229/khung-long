"""Troodon of the arctic night, 2.5 m. The Velociraptor made leggier (slim trunk, shorter tail, long metatarsus), with a narrow snout under very large eyes that look
forward, and the plumage of a snowy owl: deep, soft, white, dark bars. Sculpted large and shrunk (SCALE)."""
from lib import *
import velociraptor as vr
from velociraptor import BALL, BODY_MIN, DETAIL, EL, FING, HEAD, HIP, JAW, KEEP_DENSE, PITCH, SH, TOE2, TOES, TRIS, VOXEL, VOXEL1, WR, base, clips as _clips, lin, rig

SCALE = .275
META = dict(length=2.5, height=1.1, gait='biped', headSize=.40)
FACE = ((0, 3.72, 2.95), .72)
def slim(r): q = lambda *v: float(np.interp(r[2], [-5, -1.2, 0, 1.2, 1.7], v)); z = r[2] * (.84 if r[2] < 0 else 1); return (r[0], r[1], z, r[3] * q(1, .9, .91, .93, 1.05), r[4] * q(1, .94, .95, .95, 1.05), r[5] * q(1, .92, .89, .90, 1.0), *r[6:])
BODY = vr.BODY; BODY[:] = [slim(r) for r in BODY]; TZ = vr.TZ; TZ[:] = [z * .84 for z in TZ]
KNEE, ANKLE = vr.KNEE, vr.ANKLE = (.38, 1.80, .52), (.31, .98, -.26)            # longer foot
UV = [(*r[:4], [HIP, KNEE, ANKLE, BALL]) if r[0] == 'leg' else r for r in vr.UV]
DENSE = [((0, 3.66, 3.0), (.22, .36, .62), .9), ((.11, 3.77, 2.70), (.13, .13, .15), 1), ((.36, .2, .2), (.25, .28, .45), .5), ((.46, 1.7, 1.95), (.14, .3, .3), .5)]
EYE_AT, EYE_R = (.102, .046, .222), .070
R0 = rot(PITCH); local = lambda P: (np.asarray(P) - np.array(HEAD)) @ R0
vr_head = vr.head

def head(S):
    """Velociraptor head with a narrower snout and a bigger braincase; eyes come from eyelids() below."""
    f = {k: getattr(S, k) for k in ('tube', 'line', 'blob', 'horn')}
    def warp(r):
        r = list(r); s = float(np.interp(r[2], [.30, .55], [1., .80])); r[0] *= s
        if len(r) > 3: r[3] *= s
        return r
    S.tube = lambda n, rows, *a, **k: f['tube'](n, rows if 'line' in a else [warp(r) for r in rows], *a, **k); S.line = lambda n, p, *a, **k: f['line'](n, [warp(q) for q in p], *a, **k); S.blob = lambda n, c, *a, **k: f['blob'](n, warp(c), *a, **k)
    S.horn = lambda p, *a, **k: f['horn']([[warp(q)[0], *q[1:]] for q in p], *a, **k)
    try: vr_head(S)
    finally: [delattr(S, k) for k in f]
vr.head = head
def big_eyes(S, E, e, L, **k):
    S.blob('brain', (0, .055, .06), (.125, .105, .17), 'head', .07); eyelids(S, EYE_AT, EYE_R, (.82, .08, .56), brow=.5, slit=.66, orbit=.72)
vr.eyelids = big_eyes

# ---------------------------------------------------------------- plumage
def coat(P, N):
    """Snowy owl: white, crossed by dark bars on back, wings and tail; plain white face, breast and legs."""
    P, N = F32(P), F32(N); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; C = lambda h: np.tile(rgb(h), (len(P), 1)); n = fbm(P * 1.6, 3); n2 = fbm(P * 5 + 9, 3); ax = np.interp(z, [b[2] for b in BODY], [b[1] for b in BODY])
    v = mix((y - ax) / np.interp(z, [-4.4, -1.2, 0, 1.6], [.06, .15, .34, .32]), N[:, 2] * -.75 + N[:, 1] * .4, step(1.45, 1.95, z)) + .25 * n                  # 1 back .. -1 belly
    c = mix(C('#d6cfc0'), C('#948d83'), step(-.45, .85, v)); s = np.where((y > 2.6) & (z > 1.5), y * 1.0 - z * .4, z)                                              # bars follow the neck upwards
    bars = np.sin(2 * math.pi * (s * 2.9 + .25 * n + .55 * np.abs(v))) + .45 * n2; k = step(-.1, 1., bars) * step(-.35, .55, v); c = mix(c, C('#57514b'), k * .60)
    leg = (y < 2.2) & (z < 1.0) & (x > .1); c = mix(c, C('#d9d4c9'), leg * step(2.3, 1.9, y))
    q = local(np.c_[x, y, z]); hd = step(-.14, .0, q[:, 2]) * step(3.3, 3.5, y); c = mix(c, C('#e3dfd5'), hd * step(.13, .06, q[:, 1])); cap = hd * step(.08, .14, q[:, 1] + .03 * n2); c = mix(c, C('#6a645e'), cap * step(-.5, .7, np.sin(q[:, 2] * 60 + 3 * n2)) * .6)
    e = np.linalg.norm(q - (.115, .052, .24), axis=1); return mix(c, C('#1d1a19'), step(.150, .105, e + .012 * n2) * hd * .92)                                      # dark rim makes the eyes larger still
vr.coat = coat

def plumage(S):
    r = np.random.default_rng(12); K = lambda h, k=1.: lin(h) * k * 1.25; out = []
    def quill(p, d, n, l, w, var, c, **k): out.append(dict(p=p, d=d, n=n, l=l * r.uniform(.95, 1.05), w=w, var=var, c=np.array(c) * r.uniform(.9, 1.1), c2=np.array(k.pop('c2', c)) * r.uniform(.9, 1.1), **k))
    e, w, f = np.array(EL), np.array(WR), np.array(FING['fing2'][-1])
    # wing in three rows; every row ends in a dark band, so the folded wing is barred
    for row, (L, W, x0, tone, tip) in enumerate(((1.0, .20, .030, '#c9c4ba', '#6b655f'), (.60, .18, .052, '#d6d1c7', '#67615b'), (.34, .15, .068, '#dcd7cd', '#9a948b'))):
        for i, t in enumerate(np.linspace(.06, 1, 11 - row)): p = mix(e, w, t) + V3(x0, .0, -.02); quill(p, V3(.10 + .08 * t, mix(-.10, -.34, t), -1), (1, .12, .10), L * mix(.80, 1.12, t), W, r.integers(0, 3), K(tone, .95), c2=K(tip, 1.), curve=-.05, bone='forearm_l')
        for i, t in enumerate(np.linspace(.08, 1, 10 - row)): p = mix(w, f, t * .92) + V3(x0 - .005, .01, -.01); quill(p, V3(.17 - .06 * t, mix(-.38, -.92, t), -1), (1, .15, .10), L * mix(1.18, .66, t ** 1.6), W * .92, r.integers(0, 3), K(tone, .9), c2=K(tip, 1.), curve=-.05, bone='hand_l')
    # broad tail fan over a row of coverts
    for row, (k, W, dy) in enumerate(((1., .24, .0), (.55, .20, .035))):
        for i, t in enumerate(np.linspace(0, 1, 21)): z = mix(-1.7, -4.36, t); y = float(np.interp(z, [b[2] for b in BODY], [b[1] for b in BODY])); a = math.radians(mix(46, 12, t ** 1.4) + r.uniform(-3, 3)); quill((.02, y + dy, z), (math.sin(a), .02, -math.cos(a)), (-.12, 1, 0), k * mix(.42, .98, t ** .8), W, r.integers(0, 3), K('#bdb6aa' if i % 3 else '#968f86', .95), c2=K('#6b655f' if row == 0 else '#b3aca1', 1.), curve=-.04, bone=f'tail{int(np.clip(np.searchsorted([-c for c in TZ], -z), 1, 8))}')
    feathers(S, out, lod=0, segs=4); feathers(S, [dict(c, w=c['w'] * 1.5) for i, c in enumerate(out) if i % 2 == 0], lod=1, segs=1)
    def flow(p):
        x, y, z = p
        if y < 2.3 and z < 1.0 and x > .12: k = float(step(2.3, 1.7, y)); return V3(.05, -.35 - .9 * k, -1 + .55 * k)
        if z > 1.62 and y > 2.35: return V3(0, -1, -.75) if y < 3.50 else V3(.15, -.30, -1)
        return V3(0, -.45, -1) if x > .36 and z > .95 else V3(0, -.16, -1)
    def size(P):
        P = np.atleast_2d(P); q = local(P); s = np.where(P[:, 2] < -1.3, .038, .041); s = np.where(P[:, 1] > 3.0, .036, s); s = np.where((P[:, 1] > 3.45) & (q[:, 2] > -.1), .032, s); return np.where((P[:, 1] < 1.6) & (P[:, 2] < 1.0), .038, s)
    J = Sculpt(); J.__dict__.update({**S.__dict__}); J.done()
    def keep(P, N):
        q = local(P); head = (P[:, 1] > 3.35) & (q[:, 2] > .0); ey = np.linalg.norm(q - (.115, .052, .245), axis=1) < .135; ok = np.where(head, (q[:, 2] < .43 - .25 * np.clip(-q[:, 1], 0, 1)) & ~ey & (q[:, 1] > -.17), True)
        hand = (P[:, 2] > 1.62) & (P[:, 1] < 2.12) & (P[:, 0] > .33); shank = (P[:, 1] < .80) & (P[:, 2] < .9); return ok & ~hand & ~shank & (P[:, 2] > -4.15) & (J.eval(P, 'jaw') > .03)
    def card(p, n, r):
        s = float(size(p)[0]) / .041; d = flow(p) + r.normal(0, .10, 3); d = unit(d - n * (d @ n)); hd = p[1] > 3.45 and p[2] > 2.3; neck = p[1] > 2.75 and not hd; l = s * r.uniform(.28, .38) * (.62 if hd else 1.15 if neck else 1.); lift = r.uniform(.05, .13) * (.8 if hd else 1.)      # deeper and softer than the raptor's coat
        c = lin(coat(p[None], n[None])[0]) * r.uniform(.96, 1.04) * 1.08; return dict(p=p - n * .004 * s, d=unit(d + n * lift), n=unit(n - d * lift), l=l, w=s * r.uniform(.11, .155), var=int(r.choice([4, 7, 7, 7])), c=c * .94, c2=c * 1.03, curve=-.14, N=n)
    feathers(S, tufts(S, size, card, keep, h=.045, tries=7), lod=0, segs=1, sides=1)
    feathers(S, [dict(c, w=c['w'] * 1.7, l=c['l'] * 1.1) for c in tufts(S, lambda P: size(P) * 2.3, card, lambda P, N: keep(P, N) & ((P[:, 1] < 3.45) | (local(P)[:, 2] < .05)), h=.045, tries=9)], lod=1, segs=1, sides=1)
vr.plumage = plumage
sculpt = vr.sculpt

def paint(T):
    d = skin(T, '#57524d', '#7d766f', '#aea59a', scale=.020, wrinkle=1., feature=.3, mud='#c9ccd0', mud_height=.10, claw=('#121110', '#4a4540'), iris=('#f2c21c', '#b06a08'), pupil=.31, rough=.60); c = d['color']; P = T.P; q = F32(local(P)); q[:, 0] = np.abs(q[:, 0]); y = P[:, 1]; head = T.region('head', 'jaw')
    fz = coat(P, T.N); k = .5 * T.noise(11, 4, stretch=(1.6, 1.6, .22), seed=3) + .7 * T.noise(34, 3, stretch=(1.4, 1.4, .14)); bare = np.clip(step(.43, .55, q[:, 2] + .03 * k) * head + step(.84, .68, y + .05 * k) * (P[:, 2] < 1) + T.region('hand') * step(1.95, 1.78, y), 0, 1); f = (1 - bare) * T.skin * (1 - T.mouth)
    c[:] = mix(c, fz * F32([.97, 1., 1.02]) * (.86 + .20 * k)[:, None], f); d['height'] = mix(d['height'], .014 * k, f); d['rough'] = mix(d['rough'], .84, f)
    sn = step(.43, .55, q[:, 2]) * head * T.skin * (1 - T.mouth); c[:] = mix(c, mix(np.tile(rgb('#a39a8f'), (len(P), 1)), rgb('#4b4540'), step(-.03, .02, q[:, 1] - np.interp(q[:, 2], [.4, .7, 1.05], [.02, -.035, -.02]) + .02 * k)) * (1 + .3 * T.noise(16, 3))[:, None], sn * .85)
    c[:] = mix(c, c * .15, step(.006, -.002, T.dist('nostril', False)) * T.skin); d['height'] *= step(-.006, .022, T.dist('almond', False)); return feather_paint(T, d)

def clips(A): o = _clips(A); q = 1.3; r = lambda s: round(s * q, 3); A.meta['walkSpeed'] *= .74 / r(.74); A.meta['runSpeed'] *= .28 / r(.28); return dict(o, walk=(r(.74), *o['walk'][1:]), run=(r(.28), *o['run'][1:]))
