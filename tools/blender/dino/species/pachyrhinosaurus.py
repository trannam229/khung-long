"""Pachyrhinosaurus perotorum, the thick-nosed lizard of arctic Alaska, 6 m. Body, feet, rig and gaits of the Triceratops; no horns on the face:
one rough bony boss over nose and brows. Shorter frill, two horns on its corners that curve outward, small spikes between. Sculpted at Triceratops size."""
from _quad import *
import triceratops as tc
from triceratops import DENSE_BASE, DETAIL, F, H, HEAD, JAW, KEEP_DENSE, MASK, OPEN, PITCH, TIPS, UV, VOXEL, VOXEL1, DETAIL_AT, base, rig

SCALE = .715                                          # export scale; tc.SCALE is the size of the skull
META = dict(length=6.0, height=2.3, gait='quad', headSize=1.1)
FACE = ((0, 2.0, 2.35), 1.25)
def stout(r):
    q = lambda *v: float(np.interp(r[2], [-4, -1.6, .4, 1.2, 1.8], v)); return (*r[:3], r[3] * q(1.1, 1.06, 1.05, 1.06, 1.05), r[4] * q(1.1, 1.04, 1.16, 1.18, 1.10), r[5] * q(1.1, 1.06, 1.08, 1.05, 1.02), *r[6:])
tc.BODY[:] = [stout(r) for r in tc.BODY]
tc.RIM[:] = [(0, .74), (.18, .80), (.40, .82), (.60, .74), (.71, .58), (.74, .38), (.68, .16), (.55, .00), (.36, -.12), (0, -.14)]
frill = tc.frill; tc_head = tc.head

def head(S):
    """The Triceratops head without its horns, then boss, frill horns and spikes."""
    tube, horn0 = S.tube, tc.horn
    S.tube = lambda name, *a, **k: None if name in ('horn_core', 'nose_core') else tube(name, *a, **k); tc.horn = lambda S, pts, *a, **k: horn0(S, pts, *a, **k) if pts[0][0] > .4 else None      # cheek horns stay
    try: tc_head(S)
    finally: del S.tube; tc.horn = horn0
    r = np.random.default_rng(5)
    with S.at(HEAD, PITCH, scale=tc.SCALE):
        # nasal boss: a thick block with a flat, cratered top and an overhanging rim; brow bosses join it behind
        S.tube('boss', [(0, .23, .30, .17, .13, .12, 2.6), (0, .29, .46, .225, .165, .18, 2.9), (0, .30, .66, .250, .225, .24, 3.0), (0, .265, .86, .240, .230, .27, 3.0), (0, .19, 1.03, .200, .180, .25, 2.8), (0, .10, 1.15, .140, .135, .18, 2.5)], 'head', .05, cap=(.09, .09))
        S.blob('boss', (.215, .315, .36), (.135, .105, .20), 'head', .09, pitch=6, yaw=-10, roll=-14)
        n = 46; Z = r.uniform(.26, 1.12, n); A = r.uniform(.05, 1.25, n); Y = np.interp(Z, [.3, .66, .86, 1.03, 1.15], [.23, .28, .24, .17, .08]); Q = S.snap(np.c_[.29 * np.sin(A), Y + .24 * np.cos(A), Z], .4); C = np.c_[0 * Z, Y - .04, Z]      # rough: low knobs and shallow pits all over it
        for i, (p, c, a) in enumerate(zip(Q, C, A)):
            s = r.uniform(.026, .048); u = unit(p - c); S.blob('boss' if i % 3 else 'pit', p + u * s * (-.42 if i % 3 else .38), V3(s * 1.15, s * .8, s * r.uniform(1, 1.7)), 'head' if i % 3 else None, s * .9, 'add' if i % 3 else 'sub', yaw=r.uniform(-50, 50), roll=-math.degrees(a))
        for q in (.10, .02): S.line('boss_rim', [(.20, .22 - q, .40), (.25, .20 - q, .60), (.25, .15 - q, .82), (.22, .08 - q, 1.0), (.15, .02 - q, 1.13)], .010, .022)
        # corner horns of the frill: up and back out of the rim, curving outward and a little forward
        P = lambda a, b, o=0.: frill(a, b, o); S.tube('horn_root', [(*P(.42, .66, .0), .100, .060), (*P(.47, .80, .0), .082, .068), (*P(.51, .90, .01), .070, .064)], 'head', .08)
        horn(S, [(*P(.48, .82, .0), .094, .082), (*P(.56, 1.00, .02), .084, .074), (*P(.70, 1.17, .07), .069, .062), (*P(.89, 1.27, .16), .050, .046), (*P(1.08, 1.27, .27), .027, .025), (*P(1.17, 1.23, .33), .002, .002)], HORN, 'head', 14, 16, boost=1.4)
        horn(S, [(*P(.13, .73, .0), .045, .040), (*P(.10, .85, .02), .036, .032), (*P(.05, .94, .05), .018, .016), (*P(.03, .97, .07), .002, .002)], HORN, 'head', 9, 7, boost=1.2)            # inner pair, hooked to the middle
        for a, b, l in ((.655, .665, .13), (.735, .47, .115), (.725, .28, .10)): o = unit(V3(a * .9, b - .30, 0)); q = [P(a - o[0] * .02 + o[0] * l * t, b - o[1] * .02 + o[1] * l * t, .03 * t) for t in (0, .55, 1)]; horn(S, [(*q[0], .046, .034), (*q[1], .030, .024), (*q[2], .002, .002)], HORN, 'head', 8, 5)
        horn(S, [(*P(0, .40, .035), .046, .046), (*P(0, .43, .125), .030, .030), (*P(0, .47, .185), .002, .002)], HORN, 'head', 9, 6, once=True)                                   # one small horn in the middle of the frill
tc.head = head
sculpt = tc.sculpt

TRIS = (28000, 5400)
DENSE = [((.10, 1.85, 2.4), (.45, .85, 1.0), .7), ((.29, 1.92, 2.35), (.13, .13, .13), 1), ((.0, 1.15, 3.05), (.25, .3, .35), 1), ((.0, 1.95, 2.75), (.3, .35, .5), .9), ((.4, 2.55, 1.6), (.7, .6, .6), .5), ((.6, .2, 1.05), (.34, .42, .4), .7), ((.55, .2, -.9), (.34, .42, .4), .7)]

def paint(T):
    z, y = T.P[:, 2], T.P[:, 1]; body = 1 - T.region('head', 'jaw'); up = T.up; n = T.noise(.9, 4)
    # grey-brown winter hide: dark back, pale mottled belly, coarse patches of rubbed skin; hoar frost on everything that faces up
    blotch = step(.0, .35, T.noise(1.2, 4, seed=2, stretch=(1, .7, 1.4)) + .25 * up) * step(-.45, .2, up + .3 * n) * body * step(.7, 1.5, y); pale = step(.10, .36, T.noise(2.6, 4, seed=6)) * body * .4
    d = skin(T, '#33291f', '#5c4c3d', '#93816b', blotch * .6, '#262423', scale=.030, wrinkle=1.35, feature=1.0, mud='#b4b8bd', mud_height=.20, crack=.30, claw=('#1f1c1a', '#5b5249'), iris=('#7a4a1c', '#241204'), pupil=.32, rough=.70); c = d['color']; c[:] = mix(c, c * F32([1.20, 1.16, 1.10]), pale)
    ros = step(.03, -.012, T.dist('rosette', False)); c[:] = mix(c, c * 1.25 + .02, ros * .5 * T.skin); d['height'] += .004 * ros * T.skin
    L = local(T, HEAD, PITCH, tc.SCALE); h = T.region('head') * T.skin; w = 1 - T.mouth; R = rot(0, 90, tc.FR['roll']); q = L - F32(tc.FR['c']); a, b = np.abs(q @ F32(R[:, 2])), q @ F32(R[:, 1])
    on = step(-.02, .18, b) * step(.10, .04, T.dist('frill', False)) * h * step(.2, -.2, T.N @ F32(rot(PITCH) @ R[:, 0])); g = T.noise(9, 4); win = step(.20, .11, np.hypot((a - .34) * 1.1, b - .36) + .05 * T.noise(7, 3))      # skin over the frill windows: dull rust with a pale ring
    c[:] = mix(c, rgb('#6f6151') * (1 + .4 * g)[:, None], on * .55); c[:] = mix(c, rgb('#6f3a28') * (1 + .5 * g)[:, None], on * win * .62); c[:] = mix(c, rgb('#292422'), on * step(.045, .01, np.abs(np.hypot((a - .34) * 1.1, b - .36) - .20) + .03 * T.noise(8, 3)) * .5)
    ep = step(.02, -.01, T.dist('epocc', False)) * h; c[:] = mix(c, rgb('#8a7f70') * (1 + .4 * T.noise(20, 3))[:, None], ep * .7); d['rough'] -= .12 * ep; d['height'] *= 1 - .6 * ep
    # boss: cracked, layered horn, darkest in the pits, worn pale on the knobs
    bo = step(.030, -.012, T.dist('boss', False) + .02 * T.noise(12, 3)) * h; f = T.noise(7, 5, ridged=True, stretch=(1, .5, 1)); g2 = T.noise(20, 4); top = step(-.02, .10, T.c1 + .4 * T.c2 + .10 * g2)
    c[:] = mix(c, mix(rgb('#1f1a16')[None], rgb('#6f6150')[None], np.clip(.15 + .75 * top + .35 * g2 - .5 * step(.45, .85, f), 0, 1)[:, None]) * (1 + .20 * T.noise(45, 3))[:, None], bo * .93); d['height'] = mix(d['height'], .014 * g2 - .020 * step(.40, .85, f) + .006 * T.noise(45, 3), bo); d['rough'] = mix(d['rough'], .62 - .12 * top, bo)
    beak = np.clip(step(1.10, 1.15, L[:, 2] + .02 * T.noise(8, 2)) * h + step(.80, .84, L[:, 2] - .10 * step(-.4, -.6, L[:, 1])) * T.region('jaw') * T.skin, 0, 1) * w
    f = T.noise(4, 4, stretch=(6, 1, 6)); c[:] = mix(c, mix(rgb('#1f1b18')[None], rgb('#6e6151')[None], step(-.05, .55, f + .5 * T.noise(3, 3) + .25 * step(1.1, 1.4, L[:, 2]))[:, None] * np.ones((1, 3), np.float32)), beak * .94); d['rough'] = mix(d['rough'], .42 + .2 * np.abs(f), beak); d['height'] = mix(d['height'], .004 * f, beak)
    c[:] = mix(c, c * .10, step(.012, -.010, T.dist('nostril', False)) * T.skin); r = np.linalg.norm((L - F32([.27, .115, .50])) / F32([.12, .10, .15]), axis=1) + .4 * T.noise(8, 3); c[:] = mix(c, c * .5, step(1.2, .5, r) * h * .8); d['height'] *= step(-.01, .03, T.dist('almond', False)) * .999 + .001
    c[:] = np.clip(c, 0, 1) ** .94; frost = step(.60, 1.1, up + .75 * T.noise(3.5, 4, seed=12)) * step(1.6, 2.2, y) * body * T.skin; c[:] = mix(c, rgb('#d5dbe0') * (1 + .10 * T.noise(30, 3))[:, None], frost * .55); d['rough'] = mix(d['rough'], .85, frost * .7)
    lipline(T, d, .02); lids(T, d, .054); m = T.mat == HORN; keratin(T, d, m, '#4d443b', '#a5957e', blend=(.10, .75)); tip = step(.72, .98, T.aux[:, 0] + .08 * T.noise(12, 2)) * m; c[:] = mix(c, rgb('#262019'), tip * .7)
    return d

def clips(A):
    """Triceratops gaits at the step rate of a smaller animal."""
    o = tc.clips(A); q = math.sqrt(SCALE); r = lambda s: round(s * q, 3); A.meta['walkSpeed'] *= 1.45 / r(1.45); A.meta['runSpeed'] *= .52 / r(.52); return dict(o, walk=(r(1.45), *o['walk'][1:]), run=(r(.52), *o['run'][1:]))
