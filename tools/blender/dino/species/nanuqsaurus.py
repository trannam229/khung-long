"""Nanuqsaurus hoglundi, the polar bear lizard of arctic Alaska, 8 m. The T. rex sculpt made lighter (slim trunk, smaller head), under a winter coat:
grey-white down with soot on the back, a ruff on the neck, a barred tail; bare scaly snout, feet and shins. Sculpted at T. rex size and shrunk (SCALE)."""
from lib import *
import tyrannosaurus as tx
from tyrannosaurus import BALL, DENSE_BASE, HEAD, JAW, KEEP_DENSE, PITCH, UV, VOXEL, VOXEL1, base

SCALE, DETAIL = .672, .3                              # export scale
META = dict(length=8.0, height=3.0, gait='biped', headSize=.95)
tx.SCALE = SK = .96                                   # size of the head, T. rex 1.05
FACE = ((0, 4.02, 3.85), .90)
def slim(r):
    k = float(np.interp(r[2], [-6, -1.5, .3, 1.8, 2.8], [1., .92, .80, .82, .94])); q = float(np.interp(r[2], [-6, -1.5, .3, 1.8, 2.8], [1., .92, .86, .84, .94])); return (*r[:3], r[3] * k, r[4] * q, r[5] * q, *r[6:])
tx.BODY = BODY = [slim(r) for r in tx.BODY]
AX, AY, AR = [b[2] for b in BODY], [b[1] for b in BODY], [max(b[4], .05) for b in BODY]
lin = lambda c: np.asarray(c) ** 2.2
R0 = rot(PITCH); local = lambda P: (np.asarray(P) - np.array(HEAD)) @ R0 / SK        # skull frame

def sculpt(S):
    tx.sculpt(S)
    with S.at(HEAD, PITCH, scale=SK): S.blob('hornlet', (.225, .285, .54), (.026, .040, .115), 'head', .07, pitch=6, yaw=-14)      # small horn in front of the eye
    plumage(S)

# ---------------------------------------------------------------- plumage
def coat(P, N):
    """Winter coat colour (sRGB) at points of the body, for the skin and for the tufts on it."""
    P, N = F32(P), F32(N); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; C = lambda h: np.tile(rgb(h), (len(P), 1)); n = fbm(P * .8, 3); n2 = fbm(P * 2.6 + 9, 3)
    v = mix((y - np.interp(z, AX, AY)) / np.interp(z, AX, AR), N[:, 2] * -.8 + N[:, 1] * .4, step(2.1, 2.9, z)) + .35 * n                       # 1 back .. -1 belly
    c = mix(mix(C('#ddd8cc'), C('#c2beb5'), step(-.8, .2, v)), C('#77767a'), step(-.05, .95, v))
    bars = np.sin(2 * math.pi * (z * 1.05 + .5 * n + .25 * np.abs(v))) + .8 * n2; k = step(-.1, 1., bars) * step(-.2, .7, v) * step(3.0, 2.2, z)
    c = mix(c, C('#58575a'), k * .62); ring = step(-1.6, -3.4, z); c = mix(c, C('#434246'), step(-.1, .8, bars) * ring * .7); c = mix(c, C('#1f1f23'), step(-5.6, -6.4, z))
    leg = (y < 2.7) & (z < 1.3) & (x > .2); c = mix(c, C('#b4b1aa'), leg * step(2.6, 2.1, y) * .7); c = mix(c, C('#5a5856'), step(1.95, 1.5, y) * (z < 1.3) * .8)
    q = local(np.c_[x, y, z]); hd = step(-.35, .05, q[:, 2]) * step(3.4, 3.8, y); c = mix(c, mix(C('#d9d5cb'), C('#4a4a4e'), step(-.05, .20, q[:, 1] + .08 * n2)), hd * .9)       # dark cap, pale cheek
    return c * (.86 + .10 * n2)[:, None] * F32([.97, 1., 1.02])       # a little cold: the skin shader adds red where light grazes

def plumage(S):
    def flow(p):
        x, y, z = p
        if y < 2.75 and z < 1.2 and x > .25: k = float(step(2.75, 1.9, y)); return V3(.05, -.35 - .9 * k, -1 + .45 * k)
        if z > 1.95 and y > 2.75: return V3(0, -.95, -.80) if y < 4.0 else V3(.05, -.30, -1)
        if x > .48 and z > 1.6: return V3(0, -.55, -1)
        return V3(0, -.20, -1)
    def size(P):
        P = np.atleast_2d(P); q = local(P); s = np.interp(P[:, 2], [-6.6, -3.2, -1.2, 1.4], [.042, .053, .064, .064]); s = np.where((P[:, 1] > 3.3) & (P[:, 2] > 2.0), .060, s); s = np.where((P[:, 1] > 3.6) & (q[:, 2] > -.25), np.interp(q[:, 2], [-.25, .10], [.050, .034]), s)
        s = np.where((P[:, 1] < 2.0) & (P[:, 2] < 1.2), .056, s); return np.where((P[:, 0] > .46) & (P[:, 1] < 2.6) & (P[:, 2] > 1.75), .050, s)
    J = Sculpt(); J.__dict__.update({**S.__dict__}); J.done()
    def keep(P, N):
        q = local(P); y, z = P[:, 1], P[:, 2]; edge = .07 * np.sin(P[:, 0] * 23 + y * 17); head = (y > 3.3) & (q[:, 2] > -.12); ok = np.where(head, (q[:, 2] < .20 + .45 * np.clip(q[:, 1] - .12, 0, .2) + edge) & (q[:, 1] > -.30 + edge), True)
        shin = (y < 1.62 + 1.2 * edge) & (z < 1.2); hand = (y < 2.12) & (z > 1.9); return ok & ~shin & ~hand & (z > -7.0) & (J.eval(P, 'jaw') > .05)
    def card(p, n, r):
        s = float(size(p)[0]) / .064; q = local(p); hd = p[1] > 3.6 and q[2] > -.25; ax = float(np.interp(p[2], AX, AY)); top = float(step(.35, 1., (p[1] - ax) / float(np.interp(p[2], AX, AR)))) if p[2] < 2.2 else float(step(.1, .8, -n[2])); ruff = float(step(1.9, 2.5, p[2])) * (not hd)
        d = flow(p) + r.normal(0, .09, 3); d = unit(d - n * (d @ n)); l = s * r.uniform(.40, .56) * (1 + .15 * top + .25 * ruff) * (.72 if hd else 1); lift = r.uniform(.03, .10) + .05 * top + .06 * ruff
        c = lin(coat(p[None], n[None])[0]) * r.uniform(.96, 1.04) * 1.06; return dict(p=p - n * .006 * s, d=unit(d + n * lift), n=unit(n - d * lift), l=l, w=s * r.uniform(.17, .24), var=7, c=c * .93, c2=c * 1.03, curve=-.12, N=n)
    feathers(S, tufts(S, size, card, keep, h=.075, tries=7), lod=0, segs=1, sides=1); far = tufts(S, lambda P: size(P) * 2.6, card, keep, h=.075, tries=9)
    feathers(S, [dict(c, w=c['w'] * 2.1, l=c['l'] * 1.2) for c in far], lod=1, segs=1, sides=1)      # the outline stays shaggy far away

rig = tx.rig
TRIS, BODY_MIN = (29500, 6400), .42
DENSE = [((0, 4.02, 3.9), (.55, .7, .85), .9), ((.27, 4.30, 3.74), (.14, .14, .14), 1), ((.15, 4.08, 4.52), (.13, .13, .15), 1), ((.56, .1, .45), (.45, .4, .65), .5), ((.58, 2.1, 2.2), (.25, .5, .4), .45)]

def paint(T):
    tx.skin = lambda T, b, f, v, stripes, c, **k: skin(T, '#403e3e', '#6b6763', '#a39a8e', stripes * .5, '#26272b', **{**k, 'mud': '#a7a9ad', 'mud_height': .22, 'iris': ('#e0b53c', '#7a4a10')})      # cold slate skin, snow on the feet
    d = tx.paint(T); c = d['color']; P = T.P; k = .4 * T.noise(6, 4, stretch=(1.6, 1.6, .22), seed=3) + .8 * T.noise(20, 3, stretch=(1.4, 1.4, .12)); q = F32(local(P)); y = P[:, 1]; head = T.region('head', 'jaw')
    b = np.minimum(T.dist('postorbital', False), T.dist('lacrimal', False)); c[:] = mix(c, rgb('#5c5a5c') * (1 + .5 * k)[:, None], step(.08, -.01, b) * .8 * T.skin)       # slate brow, not the red one of the T. rex
    bare = np.clip(step(.10, .24, q[:, 2] - .45 * np.clip(q[:, 1] - .12, 0, .2) + .05 * k) * head + step(-.18, -.32, q[:, 1]) * head + T.region('jaw') + step(1.62, 1.46, y + .08 * k) * (P[:, 2] < 1.2) + T.region('hand') * step(2.16, 2.0, y), 0, 1); f = (1 - bare) * T.skin * (1 - T.mouth)
    c[:] = mix(c, coat(P, T.N) * (.86 + .20 * k)[:, None], f); d['height'] = mix(d['height'], .016 * k, f); d['rough'] = mix(d['rough'], .84, f); return feather_paint(T, d)

def clips(A):
    """T. rex gaits; a smaller animal steps faster (Froude), the roar is a little shorter."""
    o = tx.clips(A); q = math.sqrt(SCALE); r = lambda s: round(s * q, 3); A.meta['walkSpeed'] *= 1.75 / r(1.75); A.meta['runSpeed'] *= .60 / r(.60)
    return dict(idle=(5.6, *o['idle'][1:]), walk=(r(1.75), *o['walk'][1:]), run=(r(.60), *o['run'][1:]), call=(2.7, *o['call'][1:]))
